import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AmbientAudioPill } from '../components/timer/AmbientAudioPill';
import { BreakPromptOverlay } from '../components/timer/BreakPromptOverlay';
import { FocusDial } from '../components/timer/FocusDial';
import { QuickNotesDrawer } from '../components/timer/QuickNotesDrawer';
import { useAuth } from '../context/AuthContext';
import {
  ApiClientError,
  createManualTask,
  getPlanByDate,
  updateTask,
} from '../lib/api';
import type { DailyPlan } from '../types/api';
import { AMBIENT_PRESETS, BotanicalAmbientEngine } from '../utils/ambientAudio';
import { formatCompactDuration, getTodayIsoDate } from '../utils/dashboardUtils';
import {
  loadBrainDumpNotes,
  loadStudioAudioPrefs,
  loadStudioTheme,
  saveBrainDumpNotes,
  saveStudioAudioPrefs,
  saveStudioTheme,
  type BrainDumpNote,
  type BrainDumpTag,
  type StudioAudioPrefs,
  type StudioTheme,
} from '../utils/timerStorage';

interface TimerLocationState {
  plan?: DailyPlan | null;
  taskId?: string;
}

const DURATION_PRESETS = [25, 45, 60] as const;
const DEFAULT_MINUTES = 45;

function clampSessionMinutes(estimatedMinutes: number | undefined): number {
  if (!estimatedMinutes || !Number.isFinite(estimatedMinutes)) return DEFAULT_MINUTES;
  if (estimatedMinutes > 60) return DEFAULT_MINUTES;
  return Math.max(5, Math.min(60, Math.round(estimatedMinutes)));
}

function formatCurrentTimeHHMM(timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return '13:00';
  }
}

export function FocusTimerPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, onboardingProfile } = useAuth();

  const state = location.state as TimerLocationState | null;
  const timezone = onboardingProfile?.timezone || user?.timezone || 'Asia/Jakarta';
  const todayIso = useMemo(() => getTodayIsoDate(timezone), [timezone]);

  const initialTheme: StudioTheme =
    searchParams.get('theme') === 'light'
      ? 'light'
      : searchParams.get('theme') === 'dark'
        ? 'dark'
        : loadStudioTheme();
  const initialNotesOpen =
    searchParams.get('panel') === 'brain_dump' || searchParams.get('panel') === 'notes';

  const [theme, setTheme] = useState<StudioTheme>(initialTheme);
  const [notesOpen, setNotesOpen] = useState<boolean>(initialNotesOpen);
  const [taskMenuOpen, setTaskMenuOpen] = useState<boolean>(false);
  const [exitingToPlan, setExitingToPlan] = useState<boolean>(false);
  const [plan, setPlan] = useState<DailyPlan | null>(state?.plan ?? null);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(state?.taskId ?? null);

  const initialTaskFromState = useMemo(() => {
    const all = state?.plan ? [...state.plan.main_tasks, ...state.plan.side_tasks] : [];
    const requested = all.find((t) => t.id === state?.taskId);
    if (requested && requested.status !== 'done') {
      return requested;
    }
    return all.find((t) => t.status !== 'done') ?? null;
  }, [state]);

  const initialMinutes = clampSessionMinutes(initialTaskFromState?.estimated_minutes);
  const [totalSeconds, setTotalSeconds] = useState<number>(initialMinutes * 60);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(initialMinutes * 60);
  const [running, setRunning] = useState<boolean>(false);
  const [sessionNumber, setSessionNumber] = useState<number>(1);
  const [showBreakPrompt, setShowBreakPrompt] = useState<boolean>(
    searchParams.get('state') === 'break',
  );
  const [completingTask, setCompletingTask] = useState<boolean>(false);
  const [promotingNoteId, setPromotingNoteId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [audioPrefs, setAudioPrefs] = useState<StudioAudioPrefs>(() => loadStudioAudioPrefs());
  const [audioPlaying, setAudioPlaying] = useState<boolean>(false);
  const [notes, setNotes] = useState<BrainDumpNote[]>(() => loadBrainDumpNotes(todayIso));

  const audioEngineRef = useRef<BotanicalAmbientEngine | null>(null);
  const taskMenuRef = useRef<HTMLDivElement | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const hasUserEditedDurationRef = useRef<boolean>(false);
  const hasSyncedInitialTaskDurationRef = useRef<boolean>(Boolean(initialTaskFromState));

  useEffect(() => {
    audioEngineRef.current = new BotanicalAmbientEngine();
    return () => {
      audioEngineRef.current?.dispose();
      audioEngineRef.current = null;
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  function handleBackToPlan() {
    if (exitingToPlan) return;
    const reduced =
      document.documentElement.getAttribute('data-reduce-motion') === 'true' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    if (reduced) {
      navigate('/fokus');
      return;
    }
    setExitingToPlan(true);
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      navigate('/fokus');
    }, 170);
  }

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    if (!taskMenuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (taskMenuRef.current && !taskMenuRef.current.contains(e.target as Node)) {
        setTaskMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setTaskMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [taskMenuOpen]);

  useEffect(() => {
    if (plan) return;
    let active = true;
    async function hydratePlan() {
      try {
        const res = await getPlanByDate(todayIso);
        if (!active) return;
        setPlan(res.data.plan);
      } catch {
        return;
      }
    }
    void hydratePlan();
    return () => {
      active = false;
    };
  }, [plan, todayIso]);

  const orderedTasks = useMemo(
    () => (plan ? [...plan.main_tasks, ...plan.side_tasks] : []),
    [plan],
  );

  useEffect(() => {
    if (orderedTasks.length === 0) return;
    const current = orderedTasks.find((t) => t.id === activeTaskId);
    if (!current) {
      const nextTodo = orderedTasks.find((t) => t.status !== 'done') ?? null;
      if (nextTodo) {
        setActiveTaskId(nextTodo.id);
        if (!hasSyncedInitialTaskDurationRef.current && !hasUserEditedDurationRef.current) {
          hasSyncedInitialTaskDurationRef.current = true;
          const mins = clampSessionMinutes(nextTodo.estimated_minutes);
          setTotalSeconds(mins * 60);
          setRemainingSeconds(mins * 60);
        }
      } else {
        setActiveTaskId(null);
      }
    }
  }, [orderedTasks, activeTaskId]);

  useEffect(() => {
    if (!running || showBreakPrompt) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          audioEngineRef.current?.playChime(audioPrefs.bellVolume);
          if (audioPrefs.autoPauseOnBreak) {
            audioEngineRef.current?.stop();
            setAudioPlaying(false);
          }
          setRunning(false);
          setShowBreakPrompt(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, showBreakPrompt, audioPrefs.bellVolume, audioPrefs.autoPauseOnBreak]);

  useEffect(() => {
    function handleGlobalKeyDown(e: KeyboardEvent) {
      if (showBreakPrompt) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button') {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setRunning((prev) => !prev);
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [showBreakPrompt]);

  function handleThemeChange(next: StudioTheme) {
    setTheme(next);
    saveStudioTheme(next);
  }

  const handleSetDurationMinutes = useCallback((minutes: number) => {
    const safeMin = Math.max(5, Math.min(60, Math.round(minutes)));
    hasUserEditedDurationRef.current = true;
    setTotalSeconds(safeMin * 60);
    setRemainingSeconds(safeMin * 60);
    setRunning(false);
  }, []);

  function handleResetTimer() {
    setRemainingSeconds(totalSeconds);
    setRunning(false);
  }

  function handleUpdateAudioPrefs(patch: Partial<StudioAudioPrefs>) {
    setAudioPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveStudioAudioPrefs(next);
      if (next.preset === 'silent') {
        audioEngineRef.current?.stop();
        setAudioPlaying(false);
      } else if (patch.preset !== undefined) {
        audioEngineRef.current?.start(next.preset, next.ambientVolume);
        setAudioPlaying(true);
      } else if (audioPlaying) {
        audioEngineRef.current?.setVolume(next.ambientVolume);
      }
      return next;
    });
  }

  function handleToggleAudioPlay() {
    if (audioPrefs.preset === 'silent') {
      handleUpdateAudioPrefs({ preset: 'lofi_rain' });
      return;
    }
    if (audioPlaying) {
      audioEngineRef.current?.stop();
      setAudioPlaying(false);
    } else {
      audioEngineRef.current?.start(audioPrefs.preset, audioPrefs.ambientVolume);
      setAudioPlaying(true);
    }
  }

  function handleStepAudioPreset(direction: -1 | 1) {
    const idx = AMBIENT_PRESETS.findIndex((p) => p.id === audioPrefs.preset);
    const safeIdx = idx >= 0 ? idx : 0;
    const nextIdx = (safeIdx + direction + AMBIENT_PRESETS.length) % AMBIENT_PRESETS.length;
    const nextPreset = AMBIENT_PRESETS[nextIdx]!;
    handleUpdateAudioPrefs({ preset: nextPreset.id });
  }

  function handleSelectTask(taskId: string) {
    const chosen = orderedTasks.find((t) => t.id === taskId);
    setActiveTaskId(taskId);
    setTaskMenuOpen(false);
    if (!running && remainingSeconds === totalSeconds && chosen) {
      const mins = clampSessionMinutes(chosen.estimated_minutes);
      setTotalSeconds(mins * 60);
      setRemainingSeconds(mins * 60);
    }
    setToastMsg('Tugas fokus diperbarui.');
  }

  async function handleCompleteActiveTask() {
    const activeTask = orderedTasks.find((t) => t.id === activeTaskId);
    if (!activeTask) {
      setRunning(false);
      setShowBreakPrompt(true);
      return;
    }

    setCompletingTask(true);
    try {
      if (activeTask.status !== 'done') {
        const res = await updateTask(activeTask.id, { status: 'done' });
        setPlan((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            capacity: res.data.capacity,
            main_tasks: prev.main_tasks.map((t) => (t.id === activeTask.id ? res.data.task : t)),
            side_tasks: prev.side_tasks.map((t) => (t.id === activeTask.id ? res.data.task : t)),
          };
        });
      }

      const nextTodo = orderedTasks.find((t) => t.id !== activeTask.id && t.status !== 'done');
      if (nextTodo) {
        const nextMins = clampSessionMinutes(nextTodo.estimated_minutes);
        setActiveTaskId(nextTodo.id);
        setSessionNumber((s) => s + 1);
        setTotalSeconds(nextMins * 60);
        setRemainingSeconds(nextMins * 60);
        setRunning(false);
        setToastMsg(`"${activeTask.title}" selesai! Siap lanjut ke tugas berikutnya.`);
      } else {
        setRunning(false);
        setShowBreakPrompt(true);
      }
    } catch (err) {
      setToastMsg(
        err instanceof ApiClientError ? err.message : 'Gagal menandai tugas selesai.',
      );
    } finally {
      setCompletingTask(false);
    }
  }

  function handleAddBrainDumpNote(text: string, tag: BrainDumpTag) {
    const created: BrainDumpNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      tag,
      timeLabel: formatCurrentTimeHHMM(timezone),
    };
    setNotes((prev) => {
      const next = [created, ...prev];
      saveBrainDumpNotes(todayIso, next);
      return next;
    });
  }

  function handleDeleteBrainDumpNote(noteId: string) {
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== noteId);
      saveBrainDumpNotes(todayIso, next);
      return next;
    });
  }

  async function handlePromoteNote(note: BrainDumpNote) {
    if (!plan || note.promoted) return;
    setPromotingNoteId(note.id);
    try {
      const res = await createManualTask(plan.id, {
        title: note.text.slice(0, 190),
        task_type: 'side',
        mental_load: 2,
        estimated_minutes: 15,
      });
      setPlan((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          capacity: res.data.capacity,
          side_tasks: [...prev.side_tasks, res.data.task],
        };
      });
      setNotes((prev) => {
        const next = prev.map((n) => (n.id === note.id ? { ...n, promoted: true } : n));
        saveBrainDumpNotes(todayIso, next);
        return next;
      });
      setToastMsg('Catatan ditambahkan ke Tugas Sampingan.');
    } catch (err) {
      setToastMsg(
        err instanceof ApiClientError ? err.message : 'Gagal menambahkan ke Tugas Sampingan.',
      );
    } finally {
      setPromotingNoteId(null);
    }
  }

  const dark = theme === 'dark';
  const isIdle = !running && remainingSeconds === totalSeconds;
  const activeMinutes = Math.round(totalSeconds / 60);

  const activeTask = orderedTasks.find((t) => t.id === activeTaskId) ?? null;
  const activeIndex = activeTask ? orderedTasks.findIndex((t) => t.id === activeTask.id) : 0;
  const displayTaskNumber = orderedTasks.length > 0 ? Math.max(1, activeIndex + 1) : 1;
  const mainCount = Math.max(1, plan?.main_tasks.length ?? 3);

  return (
    <div
      data-timer-theme={theme}
      className={`relative flex min-h-dvh w-full overflow-x-hidden font-manrope transition-all duration-300 lg:h-dvh lg:overflow-hidden ${
        exitingToPlan ? 'scale-[0.985] opacity-0' : 'opacity-100'
      } ${
        dark
          ? 'bg-[radial-gradient(circle_at_46%_46%,#1D322E_0%,#152421_56%,#111E1B_100%)] text-[#EDF4F2]'
          : 'bg-[radial-gradient(circle_at_48%_46%,#F4FAF7_0%,#FFFFFF_58%)] text-[#111817]'
      }`}
    >
      <div className="relative flex min-h-dvh min-w-0 flex-1 flex-col justify-between px-4 py-5 sm:px-7 sm:py-6 lg:min-h-0">
        <header
          className="uwind-focus-fade relative z-20 flex items-center justify-between gap-3"
          style={{ animationDelay: '40ms' }}
        >
          <button
            type="button"
            onClick={handleBackToPlan}
            className={`group inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-[13px] font-medium transition-all active:scale-95 ${
              dark
                ? 'border-[#273E39] bg-[#1B2E2A]/90 text-[#C8DDD6] hover:bg-[#223934] hover:text-white'
                : 'border-[#E3EEEA] bg-white text-[#2F443F] shadow-[0_2px_10px_rgba(17,24,23,0.04)] hover:bg-[#F5FAF7]'
            }`}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="transition-transform duration-150 group-hover:-translate-x-0.5"
            >
              <path
                d="M10 3.5L5.5 8L10 12.5"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Plan</span>
          </button>

          <div
            role="group"
            aria-label="Tema Ruang Fokus"
            className={`inline-flex items-center gap-1 rounded-full border p-1 ${
              dark
                ? 'border-[#273E39] bg-[#1A2C28]/90'
                : 'border-[#E3EEEA] bg-white shadow-[0_2px_10px_rgba(17,24,23,0.04)]'
            }`}
          >
            <button
              type="button"
              aria-label="Mode Gelap"
              aria-pressed={dark}
              onClick={() => handleThemeChange('dark')}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                dark
                  ? 'bg-[#7AB399] text-[#132420]'
                  : 'text-[#6A817B] hover:bg-[#F1F7F4] hover:text-[#111817]'
              }`}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <button
              type="button"
              aria-label="Mode Terang"
              aria-pressed={!dark}
              onClick={() => handleThemeChange('light')}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                !dark
                  ? 'bg-[#356059] text-white'
                  : 'text-[#7F9C94] hover:bg-[#233934] hover:text-white'
              }`}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.9" />
                <path
                  d="M12 2.8V5M12 19V21.2M4.8 4.8L6.4 6.4M17.6 17.6L19.2 19.2M2.8 12H5M19 12H21.2M4.8 19.2L6.4 17.6M17.6 6.4L19.2 4.8"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </header>

        {toastMsg && (
          <div
            role="status"
            className={`pointer-events-auto fixed left-1/2 top-5 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full border px-4 py-2 text-[12.5px] font-medium shadow-lg ${
              dark
                ? 'border-[#315049] bg-[#1E3530] text-[#E6F2EE]'
                : 'border-[#D5E6DF] bg-white text-[#234A42]'
            }`}
          >
            <span>{toastMsg}</span>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="text-[11.5px] font-bold opacity-75 hover:opacity-100"
            >
              Tutup
            </button>
          </div>
        )}

        <main className="relative z-10 my-auto flex flex-col items-center justify-center py-4">
          <div
            className="uwind-focus-stage-in flex flex-col items-center"
            style={{ animationDelay: '90ms' }}
          >
            <h1
              className={`text-[26px] font-semibold leading-tight tracking-[-0.02em] sm:text-[30px] ${
                dark ? 'text-[#EDF4F2]' : 'text-[#111817]'
              }`}
            >
              Fokus
            </h1>

            <div ref={taskMenuRef} className="relative mt-2.5 flex justify-center">
              <button
                type="button"
                aria-expanded={taskMenuOpen}
                aria-haspopup="listbox"
                onClick={() => setTaskMenuOpen((prev) => !prev)}
                className={`inline-flex max-w-[min(360px,calc(100vw-40px))] items-center gap-2 rounded-full border px-4 py-1.5 text-[12.5px] font-medium transition-all active:scale-[0.98] ${
                  dark
                    ? 'border-[#273E39] bg-[#1B2E2A]/90 text-[#B8D0C8] hover:bg-[#223934] hover:text-[#EDF4F2]'
                    : 'border-[#E4EEEA] bg-[#F3F8F6] text-[#4C625C] hover:bg-[#EAF3EF] hover:text-[#111817]'
                }`}
              >
                <span className="truncate">
                  {activeTask
                    ? `${activeTask.title} · Tugas ${displayTaskNumber} / ${mainCount}`
                    : 'Sesi Fokus Bebas'}
                </span>
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                  className={`shrink-0 transition-transform duration-200 ${taskMenuOpen ? 'rotate-180' : ''}`}
                >
                  <path
                    d="M4 6L8 10L12 6"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              {taskMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Pilih tugas fokus"
                  className={`uwind-popover-down absolute top-[calc(100%+10px)] z-40 w-[min(350px,calc(100vw-32px))] rounded-[18px] border p-2 ${
                  dark
                    ? 'border-[#2A423D] bg-[#1A2D29] text-[#EDF4F2] shadow-[0_18px_40px_rgba(0,0,0,0.45)]'
                    : 'border-[#DCEAE4] bg-white text-[#111817] shadow-[0_14px_32px_rgba(17,24,23,0.12)]'
                }`}
              >
                {orderedTasks.length === 0 ? (
                  <p
                    className={`px-3 py-4 text-center text-[12.5px] ${
                      dark ? 'text-[#89A79F]' : 'text-[#5F756F]'
                    }`}
                  >
                    Belum ada daftar tugas hari ini. Kamu bisa tetap menjalankan sesi fokus bebas.
                  </p>
                ) : (
                  <div className="flex max-h-[260px] flex-col gap-1 overflow-y-auto">
                    {orderedTasks.map((task, idx) => {
                      const isSelected = task.id === activeTaskId;
                      return (
                        <button
                          key={task.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleSelectTask(task.id)}
                          className={`flex items-center justify-between gap-2.5 rounded-[12px] px-3 py-2.5 text-left transition-colors ${
                            isSelected
                              ? dark
                                ? 'bg-[#253F3A] text-white'
                                : 'bg-[#E9F4EF] text-[#14372F]'
                              : dark
                                ? 'text-[#C6DDD6] hover:bg-[#203632]'
                                : 'text-[#243934] hover:bg-[#F5FAF7]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-uwind-mono text-[11px] font-bold ${
                                task.status === 'done'
                                  ? dark
                                    ? 'bg-[#2B4A42] text-[#7AB399]'
                                    : 'bg-[#DCEEE6] text-[#2F6456]'
                                  : isSelected
                                    ? dark
                                      ? 'bg-[#7AB399] text-[#132420]'
                                      : 'bg-[#356059] text-white'
                                    : dark
                                      ? 'bg-[#233934] text-[#9BB8B0]'
                                      : 'bg-[#EEF5F2] text-[#536B65]'
                              }`}
                            >
                              {task.status === 'done' ? '✓' : idx + 1}
                            </span>
                            <span
                              className={`truncate text-[13px] font-medium ${
                                task.status === 'done' ? 'line-through opacity-60' : ''
                              }`}
                            >
                              {task.title}
                            </span>
                          </div>

                          <span
                            className={`shrink-0 font-uwind-mono text-[11px] font-semibold ${
                              dark ? 'text-[#87A59D]' : 'text-[#5E7670]'
                            }`}
                          >
                            {formatCompactDuration(task.estimated_minutes)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                </div>
              )}
            </div>
          </div>

          <div
            className="uwind-dial-bloom mt-5 sm:mt-6"
            style={{ animationDelay: '130ms' }}
          >
            <FocusDial
              dark={dark}
              totalSeconds={totalSeconds}
              remainingSeconds={remainingSeconds}
              running={running}
              onChangeDurationMinutes={handleSetDurationMinutes}
            />
          </div>

          <div
            className="uwind-focus-stage-in"
            style={{ animationDelay: '210ms' }}
          >
            {isIdle ? (
              <div key="controls-idle" className="uwind-timer-swap mt-6 flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setRunning(true)}
                  className={`inline-flex h-12 min-w-[144px] items-center justify-center gap-2.5 rounded-full border px-8 text-[14.5px] font-semibold transition-all duration-200 hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.97] ${
                    dark
                      ? 'border-[#2F4B44] bg-[#213834] text-[#EDF4F2] hover:bg-[#294540]'
                      : 'border-[#DBEAE3] bg-[#EAF3EF] text-[#172C27] hover:bg-[#DCEBE4]'
                  }`}
                >
                  <span>Mulai</span>
                  <svg width="11" height="12" viewBox="0 0 12 14" fill="none" aria-hidden="true">
                    <path d="M2 1.5L10.8 7L2 12.5V1.5Z" fill="currentColor" />
                  </svg>
                </button>

                <div className="mt-4 flex items-center gap-2">
                  {DURATION_PRESETS.map((mins) => {
                    const selected = activeMinutes === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => handleSetDurationMinutes(mins)}
                        className={`inline-flex h-8 items-center justify-center rounded-full px-3.5 text-[12px] font-medium transition-all active:scale-95 ${
                          selected
                            ? dark
                              ? 'bg-[#223934] text-[#EDF4F2]'
                              : 'bg-[#E5F1EC] text-[#193B33] font-semibold'
                            : dark
                              ? 'text-[#77968E] hover:text-[#CBE0D9]'
                              : 'text-[#6A827B] hover:text-[#111817]'
                        }`}
                      >
                        {mins} menit
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div
                key="controls-active"
                className="uwind-timer-swap mt-6 flex items-center justify-center gap-3.5"
              >
                <button
                  type="button"
                  aria-label="Reset timer"
                  onClick={handleResetTimer}
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-all active:scale-90 ${
                    dark
                      ? 'border-[#28403B] bg-[#1C2F2B] text-[#B5CEC6] hover:bg-[#243C37] hover:text-white'
                      : 'border-[#E0ECE7] bg-white text-[#48615B] shadow-[0_2px_8px_rgba(17,24,23,0.04)] hover:bg-[#F2F8F5]'
                  }`}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M4.5 12A7.5 7.5 0 1 0 6.7 6.7L4.5 9M4.5 4.5V9H9"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() => setRunning((prev) => !prev)}
                  className={`inline-flex h-12 min-w-[144px] items-center justify-center gap-2.5 rounded-full border px-8 text-[14.5px] font-semibold transition-all duration-200 hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.97] ${
                    dark
                      ? 'border-[#2F4B44] bg-[#213834] text-[#EDF4F2] hover:bg-[#294540]'
                      : 'border-[#DBEAE3] bg-[#EAF3EF] text-[#172C27] hover:bg-[#DCEBE4]'
                  }`}
                >
                  <span>{running ? 'Jeda' : 'Lanjut'}</span>
                  {running ? (
                    <svg width="11" height="12" viewBox="0 0 12 14" fill="none" aria-hidden="true">
                      <rect x="1.5" y="1.5" width="3" height="11" rx="1" fill="currentColor" />
                      <rect x="7.5" y="1.5" width="3" height="11" rx="1" fill="currentColor" />
                    </svg>
                  ) : (
                    <svg width="11" height="12" viewBox="0 0 12 14" fill="none" aria-hidden="true">
                      <path d="M2 1.5L10.8 7L2 12.5V1.5Z" fill="currentColor" />
                    </svg>
                  )}
                </button>

                <button
                  type="button"
                  disabled={completingTask}
                  aria-label="Selesaikan tugas aktif"
                  onClick={() => void handleCompleteActiveTask()}
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-all active:scale-90 disabled:opacity-50 ${
                    dark
                      ? 'border-[#28403B] bg-[#1C2F2B] text-[#7AB399] hover:bg-[#243C37] hover:text-[#A4D8BE]'
                      : 'border-[#E0ECE7] bg-white text-[#2F6456] shadow-[0_2px_8px_rgba(17,24,23,0.04)] hover:bg-[#EDF6F2]'
                  }`}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M5.5 12.5L10 17L18.5 7.5"
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </main>

        <footer
          style={{ animationDelay: '270ms' }}
          className={`uwind-focus-stage-in relative z-20 pt-3 ${
            notesOpen
              ? 'flex flex-wrap items-center justify-center gap-3 sm:gap-5'
              : 'flex flex-wrap items-center justify-center gap-3 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center'
          }`}
        >
          {!notesOpen && <div className="hidden md:block" />}

          <div className="flex justify-center">
            <button
              type="button"
              aria-expanded={notesOpen}
              onClick={() => setNotesOpen((prev) => !prev)}
              className={`inline-flex h-[46px] items-center gap-2.5 rounded-full border px-4 text-[13px] font-semibold transition-colors ${
                notesOpen
                  ? dark
                    ? 'border-[#7AB399] bg-[#1E342F] text-[#EDF4F2]'
                    : 'border-[#5D9B84] bg-[#EFF7F3] text-[#173A32]'
                  : dark
                    ? 'border-[#273E39] bg-[#1B2E2A]/95 text-[#C8DDD6] hover:bg-[#223934] hover:text-white'
                    : 'border-[#E2EDE8] bg-white text-[#2C423D] shadow-[0_4px_16px_rgba(17,24,23,0.05)] hover:bg-[#F5FAF7]'
              }`}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect
                  x="5"
                  y="3.5"
                  width="14"
                  height="17"
                  rx="2.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                <path
                  d="M9 8.5H15M9 12.5H15M9 16.5H12.5"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
              <span>Catatan</span>
              <span
                className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 font-uwind-mono text-[11px] font-bold ${
                  notesOpen
                    ? dark
                      ? 'bg-[#7AB399] text-[#132420]'
                      : 'bg-[#356059] text-white'
                    : dark
                      ? 'bg-[#263F3A] text-[#C8DDD6]'
                      : 'bg-[#E9F3EE] text-[#2B534B]'
                }`}
              >
                {notes.length}
              </span>
            </button>
          </div>

          <div className={notesOpen ? 'flex justify-center' : 'flex justify-center md:justify-end'}>
            <AmbientAudioPill
              dark={dark}
              audioPrefs={audioPrefs}
              audioPlaying={audioPlaying}
              onTogglePlay={handleToggleAudioPlay}
              onStepPreset={handleStepAudioPreset}
              onUpdateAudioPrefs={handleUpdateAudioPrefs}
            />
          </div>
        </footer>
      </div>

      <QuickNotesDrawer
        open={notesOpen}
        dark={dark}
        notes={notes}
        canPromoteToPlan={Boolean(plan)}
        promotingNoteId={promotingNoteId}
        onClose={() => setNotesOpen(false)}
        onAddNote={handleAddBrainDumpNote}
        onDeleteNote={handleDeleteBrainDumpNote}
        onPromoteNote={handlePromoteNote}
      />

      {showBreakPrompt && (
        <BreakPromptOverlay
          sessionNumber={sessionNumber}
          sessionMinutes={activeMinutes}
          taskIndex={displayTaskNumber}
          totalTasks={mainCount}
          onContinueNextSession={() => {
            setShowBreakPrompt(false);
            setSessionNumber((s) => s + 1);
            setRemainingSeconds(totalSeconds);
            setRunning(true);
            if (audioPrefs.preset !== 'silent' && audioPrefs.autoPauseOnBreak) {
              audioEngineRef.current?.start(audioPrefs.preset, audioPrefs.ambientVolume);
              setAudioPlaying(true);
            }
          }}
        />
      )}
    </div>
  );
}
