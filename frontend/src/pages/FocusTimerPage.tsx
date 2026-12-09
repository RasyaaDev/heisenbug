import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { BreakPromptOverlay } from '../components/timer/BreakPromptOverlay';
import {
  TimerSidePanels,
  type TimerPresetKey,
  type TimerSidePanelMode,
} from '../components/timer/TimerSidePanels';
import { useAuth } from '../context/AuthContext';
import {
  ApiClientError,
  createManualTask,
  getPlanByDate,
  updateTask,
} from '../lib/api';
import type { DailyPlan } from '../types/api';
import { AMBIENT_PRESETS, BotanicalAmbientEngine } from '../utils/ambientAudio';
import {
  formatShortDate,
  getFirstName,
  getTodayIsoDate,
} from '../utils/dashboardUtils';
import { getTimezoneShortLabel } from '../utils/onboardingUtils';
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

const uwindMark = '/brand/uwind-mark.png';
const pikoHeadphones = '/timer/mascots/piko-headphones.png';

const PRESET_SECONDS: Record<TimerPresetKey, { seconds: number; label: string; isBreak: boolean }> = {
  '25m': { seconds: 25 * 60, label: '25m Fokus', isBreak: false },
  '50m': { seconds: 50 * 60, label: '50m Deep', isBreak: false },
  '35m': { seconds: 35 * 60, label: 'Custom 35m', isBreak: false },
  '5m': { seconds: 5 * 60, label: '5m Rehat', isBreak: true },
};

function formatClockSpaced(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')} : ${String(secs).padStart(2, '0')}`;
}

function formatCurrentTimeLabel(timezone: string): string {
  const tz = getTimezoneShortLabel(timezone);
  try {
    const hhmm = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
    return `${hhmm} ${tz}`;
  } catch {
    return `13:00 ${tz}`;
  }
}

export function FocusTimerPage() {
  const location = useLocation();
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
  const initialPanel: TimerSidePanelMode =
    searchParams.get('panel') === 'brain_dump'
      ? 'brain_dump'
      : searchParams.get('panel') === 'settings'
        ? 'settings'
        : 'overview';

  const [theme, setTheme] = useState<StudioTheme>(initialTheme);
  const [panelMode, setPanelMode] = useState<TimerSidePanelMode>(initialPanel);
  const [plan, setPlan] = useState<DailyPlan | null>(state?.plan ?? null);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(state?.taskId ?? null);
  const [presetKey, setPresetKey] = useState<TimerPresetKey>('25m');
  const [totalSeconds, setTotalSeconds] = useState<number>(PRESET_SECONDS['25m'].seconds);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(PRESET_SECONDS['25m'].seconds);
  const [running, setRunning] = useState<boolean>(true);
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

  useEffect(() => {
    audioEngineRef.current = new BotanicalAmbientEngine();
    return () => {
      audioEngineRef.current?.dispose();
      audioEngineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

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
    const exists = orderedTasks.some((t) => t.id === activeTaskId);
    if (!exists) {
      const nextTodo = orderedTasks.find((t) => t.status !== 'done') ?? orderedTasks[0];
      if (nextTodo) {
        setActiveTaskId(nextTodo.id);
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
          if (!PRESET_SECONDS[presetKey].isBreak) {
            setShowBreakPrompt(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, showBreakPrompt, audioPrefs.bellVolume, audioPrefs.autoPauseOnBreak, presetKey]);

  function handleThemeChange(next: StudioTheme) {
    setTheme(next);
    saveStudioTheme(next);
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

  function handleSelectPreset(nextKey: TimerPresetKey) {
    setPresetKey(nextKey);
    const dur = PRESET_SECONDS[nextKey].seconds;
    setTotalSeconds(dur);
    setRemainingSeconds(dur);
    setRunning(true);
  }

  function handleResetTimer() {
    setRemainingSeconds(totalSeconds);
    setRunning(false);
  }

  async function handleCompleteActiveTask() {
    const activeTask = orderedTasks.find((t) => t.id === activeTaskId);
    if (!activeTask) {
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

      const nextTodo = orderedTasks.find(
        (t) => t.id !== activeTask.id && t.status !== 'done',
      );
      if (nextTodo) {
        setActiveTaskId(nextTodo.id);
        setSessionNumber((s) => s + 1);
        setRemainingSeconds(totalSeconds);
        setToastMsg(`Tugas "${activeTask.title}" selesai! Lanjut ke tugas berikutnya.`);
      } else {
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
      timeLabel: formatCurrentTimeLabel(timezone),
    };
    setNotes((prev) => {
      const next = [created, ...prev];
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
      setToastMsg('Catatan Brain Dump berhasil ditambahkan ke Tugas Sampingan.');
    } catch (err) {
      setToastMsg(
        err instanceof ApiClientError ? err.message : 'Gagal menambahkan ke Tugas Sampingan.',
      );
    } finally {
      setPromotingNoteId(null);
    }
  }

  const dark = theme === 'dark';
  const activeTask = orderedTasks.find((t) => t.id === activeTaskId) ?? null;
  const activeIndex = activeTask ? orderedTasks.findIndex((t) => t.id === activeTask.id) : 0;
  const displayTaskNumber = orderedTasks.length > 0 ? Math.max(1, activeIndex + 1) : 1;
  const mainCount = Math.max(1, plan?.main_tasks.length ?? 3);
  const firstName = getFirstName(user?.nama);
  const currentPresetMeta =
    AMBIENT_PRESETS.find((p) => p.id === audioPrefs.preset) ?? AMBIENT_PRESETS[0]!;

  const elapsedRatio = totalSeconds > 0 ? (totalSeconds - remainingSeconds) / totalSeconds : 0;
  const ringRadius = 128;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const visualProgress = Math.max(0.04, Math.min(1, 1 - elapsedRatio));
  const strokeDashoffset = ringCircumference * (1 - visualProgress);
  const knobAngleRad = (visualProgress * 360 - 90) * (Math.PI / 180);
  const knobX = 152 + ringRadius * Math.cos(knobAngleRad);
  const knobY = 152 + ringRadius * Math.sin(knobAngleRad);

  const estimatedSessions = activeTask ? Math.max(1, Math.round(activeTask.estimated_minutes / 25)) : 2;
  const tzLabel = getTimezoneShortLabel(timezone);
  const workEndLabel = `${onboardingProfile?.work_end ?? '17:00'} ${tzLabel}`;

  return (
    <div
      className={`min-h-dvh w-full font-manrope transition-colors duration-300 ${
        dark
          ? 'bg-[radial-gradient(circle_at_15%_15%,#223C36_0%,#152623_55%,#12201D_100%)] text-[#EDF4F2]'
          : 'bg-[radial-gradient(circle_at_18%_12%,#DCF0E7_0%,#EEF7F3_54%,#F7FBF8_100%)] text-[#111817]'
      }`}
    >
      <div className="mx-auto flex min-h-dvh max-w-[1440px] flex-col px-4 py-5 sm:px-8 lg:px-11 lg:py-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/fokus"
              className={`inline-flex h-11 items-center gap-2 rounded-[14px] border px-4 text-[13px] font-semibold transition-colors ${
                dark
                  ? 'border-[#2E4B44] bg-[#213833] text-[#EDF4F2] hover:bg-[#294640]'
                  : 'border-[#D4E6DF] bg-white text-[#111817] hover:bg-[#F4FAF7]'
              }`}
            >
              <span>←</span>
              <span>Kembali ke Plan</span>
            </Link>

            <div className="inline-flex items-center gap-2 select-none px-1">
              <span className="relative inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#3F615C]">
                <img src={uwindMark} alt="Uwind" className="h-[18px] w-[18px] object-contain" />
              </span>
              <span className="text-[18px] font-bold tracking-[-0.015em]">wind</span>
            </div>

            <span
              className={`hidden h-9 items-center gap-2 rounded-full border px-3.5 text-[12px] font-medium sm:inline-flex ${
                dark
                  ? 'border-[#2C4741] bg-[#1D322E] text-[#B8D0C8]'
                  : 'border-[#D4E6DF] bg-white text-[#356059]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  running ? 'bg-[#84B597]' : 'bg-[#E5B35C]'
                }`}
              />
              Botanical Studio · {running ? 'Berjalan' : 'Dijeda'}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`hidden h-10 items-center gap-2.5 rounded-[14px] border px-3.5 text-[12.5px] font-semibold sm:inline-flex ${
                dark
                  ? 'border-[#2D4842] bg-[#1E332E] text-[#EDF4F2]'
                  : 'border-[#D4E6DF] bg-white text-[#111817]'
              }`}
            >
              <span>
                Tugas {displayTaskNumber} / {mainCount}
              </span>
              <span className="inline-flex items-center gap-1.5">
                {Array.from({ length: Math.min(3, mainCount) }, (_, idx) => (
                  <span
                    key={idx}
                    className={`h-2 w-2 rounded-full ${
                      idx === activeIndex
                        ? 'bg-[#E5B35C]'
                        : dark
                          ? 'bg-[#395952]'
                          : 'bg-[#D3E3DD]'
                    }`}
                  />
                ))}
              </span>
            </div>

            <div
              role="group"
              aria-label="Tema Ruang Fokus"
              className={`inline-flex h-10 items-center rounded-[14px] border p-1 ${
                dark
                  ? 'border-[#2E4A44] bg-[#1D322E]'
                  : 'border-[#D4E6DF] bg-white'
              }`}
            >
              <button
                type="button"
                onClick={() => handleThemeChange('dark')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-[12px] font-semibold transition-colors ${
                  dark ? 'bg-[#8EC29E] text-[#142622]' : 'text-[#566562] hover:text-[#111817]'
                }`}
              >
                Gelap
              </button>
              <button
                type="button"
                onClick={() => handleThemeChange('light')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-[12px] font-semibold transition-colors ${
                  !dark ? 'bg-[#356059] text-white' : 'text-[#A6C1B9] hover:text-white'
                }`}
              >
                Terang
              </button>
            </div>
          </div>
        </header>

        {toastMsg && (
          <div
            role="status"
            className={`mt-4 flex items-center justify-between rounded-[14px] border px-4 py-2.5 text-[13px] font-medium ${
              dark
                ? 'border-[#396259] bg-[#24413B] text-[#DCEBE6]'
                : 'border-[#CBE0D8] bg-white text-[#234A42]'
            }`}
          >
            <span>{toastMsg}</span>
            <button type="button" onClick={() => setToastMsg(null)} className="text-[12px] font-bold">
              Tutup
            </button>
          </div>
        )}

        <div className="mt-5 grid flex-1 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_432px]">
          <section
            className={`flex flex-col justify-between rounded-[24px] border p-5 sm:p-7 ${
              dark
                ? 'border-[#2B4640] bg-[linear-gradient(160deg,#1F3732_0%,#192C28_100%)] shadow-[0_18px_40px_rgba(0,0,0,0.22)]'
                : 'border-[#D4E6DF] bg-white/95 shadow-[0_12px_32px_rgba(25,57,51,0.07)]'
            }`}
          >
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-[18px] border px-4 py-3.5 ${
                dark
                  ? 'border-[#27403A] bg-[#162824]'
                  : 'border-[#E2EEE9] bg-[#F5FAF7]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#E5B35C] text-[14px] font-bold text-[#1E1608]">
                  #{displayTaskNumber}
                </span>
                <div className="min-w-0">
                  <p
                    className={`font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] ${
                      dark ? 'text-[#9BB8B0]' : 'text-[#4B5B58]'
                    }`}
                  >
                    SEDANG FOKUS ·{' '}
                    {activeTask
                      ? `${activeTask.mental_load_label.toUpperCase()} (${activeTask.mental_load}/5)`
                      : 'SESI FOKUS BEBAS'}
                  </p>
                  <h1 className="mt-0.5 truncate text-[16px] font-bold sm:text-[17.5px]">
                    {activeTask ? activeTask.title : 'Sesi Fokus Tenang Hari Ini'}
                  </h1>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setPanelMode((prev) => (prev === 'settings' ? 'overview' : 'settings'))
                }
                className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-[11px] border px-4 text-[12.5px] font-semibold transition-colors ${
                  dark
                    ? 'border-[#33544D] bg-[#223C36] text-[#E6F1ED] hover:bg-[#2B4B44]'
                    : 'border-[#D4E6DF] bg-white text-[#111817] hover:bg-[#EEF6F2]'
                }`}
              >
                <span className="text-[#E5B35C]">⇄</span>
                <span>{panelMode === 'settings' ? 'Panel Aktif' : 'Ganti Tugas'}</span>
              </button>
            </div>

            <div className="my-6 flex flex-col items-center">
              <div
                className={`inline-flex items-center rounded-[14px] border p-1 ${
                  dark
                    ? 'border-[#27403A] bg-[#162824]'
                    : 'border-[#DCE8E6] bg-[#EDF5F1]'
                }`}
              >
                {(['25m', '50m', '5m'] as const).map((key) => {
                  const active = presetKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSelectPreset(key)}
                      className={`relative inline-flex h-9 items-center justify-center rounded-[10px] px-4 text-[12.5px] font-semibold transition-colors ${
                        active
                          ? dark
                            ? 'bg-[#2C4B44] text-white'
                            : 'bg-white text-[#111817] shadow-xs'
                          : dark
                            ? 'text-[#9BB8B0] hover:text-white'
                            : 'text-[#4B5B58] hover:text-[#111817]'
                      }`}
                    >
                      <span>{PRESET_SECONDS[key].label}</span>
                      {active && (
                        <span className="absolute bottom-1 h-[2.5px] w-7 rounded-full bg-[#E5B35C]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-8 flex w-full flex-col items-center justify-center gap-8 md:flex-row md:gap-10">
                <div className="relative flex h-[304px] w-[304px] shrink-0 items-center justify-center">
                  <svg
                    width="304"
                    height="304"
                    viewBox="0 0 304 304"
                    className="absolute inset-0"
                    aria-hidden="true"
                  >
                    <circle
                      cx="152"
                      cy="152"
                      r={ringRadius}
                      fill="none"
                      stroke={dark ? '#28423C' : '#E3EFEA'}
                      strokeWidth="12"
                    />
                    <circle
                      cx="152"
                      cy="152"
                      r={ringRadius}
                      fill="none"
                      stroke={dark ? '#93C6A2' : '#356059'}
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={strokeDashoffset}
                      transform="rotate(-90 152 152)"
                      className="transition-all duration-700"
                    />
                    <circle
                      cx={knobX}
                      cy={knobY}
                      r="11"
                      fill={dark ? 'rgba(229,179,92,0.22)' : 'rgba(229,179,92,0.28)'}
                    />
                    <circle cx={knobX} cy={knobY} r="5.5" fill="#E5B35C" />
                  </svg>

                  <div className="relative z-10 flex flex-col items-center text-center">
                    <span className="font-uwind-mono text-[50px] font-bold leading-none tracking-[-0.02em] tabular">
                      {formatClockSpaced(remainingSeconds)}
                    </span>
                    <span
                      className={`mt-4 inline-flex h-6 items-center rounded-full px-3 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] ${
                        dark
                          ? 'bg-[#25403A] text-[#9AC0B4]'
                          : 'bg-[#E5F2EC] text-[#234A42]'
                      }`}
                    >
                      {PRESET_SECONDS[presetKey].isBreak
                        ? 'REHAT SEBENTAR'
                        : `FOKUS · SESI ${sessionNumber} / ${estimatedSessions}`}
                    </span>
                    <span
                      className={`mt-2 text-[12px] ${
                        dark ? 'text-[#9BB8B0]' : 'text-[#566562]'
                      }`}
                    >
                      {running ? 'Langsung berjalan' : 'Timer dijeda'} ·{' '}
                      {Math.round(totalSeconds / 60)}m
                    </span>
                  </div>
                </div>

                <div className="flex max-w-[235px] flex-col items-center">
                  <div
                    className={`rounded-[16px] border px-4 py-3 text-left ${
                      dark
                        ? 'border-[#2E4B44] bg-[#243E38]'
                        : 'border-[#D4E6DF] bg-[#F7FBF9]'
                    }`}
                  >
                    <p
                      className={`font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.05em] ${
                        dark ? 'text-[#E5B35C]' : 'text-[#356059]'
                      }`}
                    >
                      PIKO NEMENIN
                    </p>
                    <p className="mt-1 text-[13px] leading-[19px]">
                      Satu langkah dulu, {firstName}. Tugas lain aman menunggu.
                    </p>
                  </div>

                  <img
                    src={pikoHeadphones}
                    alt="Piko menemani sesi fokus"
                    className="mt-3 h-[168px] w-[168px] object-contain sm:h-[184px] sm:w-[184px]"
                  />
                </div>
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleResetTimer}
                  className={`inline-flex h-12 min-w-[122px] items-center justify-center gap-2 rounded-[14px] border px-5 text-[13.5px] font-semibold transition-colors ${
                    dark
                      ? 'border-[#304F48] bg-[#243E38] text-[#EDF4F2] hover:bg-[#2C4B44]'
                      : 'border-[#D4E6DF] bg-white text-[#111817] hover:bg-[#F4FAF7]'
                  }`}
                >
                  <span>↺</span>
                  <span>Reset</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRunning((prev) => !prev)}
                  className={`inline-flex h-[52px] min-w-[210px] items-center justify-center gap-2.5 rounded-[14px] px-7 text-[15px] font-bold transition-opacity hover:opacity-95 ${
                    dark
                      ? 'bg-[#8EC29E] text-[#142622] shadow-[0_3px_0_#5B8A6B]'
                      : 'bg-[#356059] text-white shadow-[0_3px_0_#203D38]'
                  }`}
                >
                  <span>{running ? '❚❚' : '▶'}</span>
                  <span>{running ? 'Jeda Timer' : 'Lanjut Timer'}</span>
                </button>

                <button
                  type="button"
                  disabled={completingTask}
                  onClick={() => void handleCompleteActiveTask()}
                  className={`inline-flex h-12 min-w-[152px] items-center justify-center gap-2 rounded-[14px] border px-5 text-[13.5px] font-semibold transition-colors disabled:opacity-50 ${
                    dark
                      ? 'border-[#304F48] bg-[#243E38] text-[#EDF4F2] hover:bg-[#2C4B44]'
                      : 'border-[#E9D7AC] bg-[#FBF2E0] text-[#6B4812] hover:bg-[#F5E6C5]'
                  }`}
                >
                  <span className={dark ? 'text-[#E5B35C]' : 'text-[#6B4812]'}>✓</span>
                  <span>{completingTask ? 'Menyimpan...' : 'Selesai Tugas'}</span>
                </button>
              </div>
            </div>

            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-[16px] border px-4 py-3.5 ${
                dark
                  ? 'border-[#27403A] bg-[#162824]'
                  : 'border-[#E2EEE9] bg-[#F5FAF7]'
              }`}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleToggleAudioPlay}
                  aria-label="Toggle suara ambient"
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] ${
                    dark ? 'bg-[#243E38] text-[#8EC29E]' : 'bg-white text-[#356059] border border-[#DCE8E6]'
                  }`}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M5 10V14M9 7V17M13 4V20M17 8V16M21 11V13"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
                <div>
                  <p className="text-[13px] font-bold">
                    Suara aktif: {currentPresetMeta.title} ({audioPrefs.ambientVolume}%)
                  </p>
                  <p className={`text-[12px] ${dark ? 'text-[#9BB8B0]' : 'text-[#566562]'}`}>
                    Otomatis berhenti lembut saat waktunya rehat 3 menit.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowBreakPrompt(true)}
                className={`inline-flex h-8 items-center rounded-full border px-3.5 font-uwind-mono text-[11.5px] font-semibold transition-colors ${
                  dark
                    ? 'border-[#2E4B44] bg-[#203732] text-[#B8D0C8] hover:text-white'
                    : 'border-[#DCE8E6] bg-white text-[#234A42] hover:bg-[#E5F2EC]'
                }`}
              >
                Rehat berikutnya: 03:00
              </button>
            </div>
          </section>

          <TimerSidePanels
            theme={theme}
            panelMode={panelMode}
            onPanelModeChange={setPanelMode}
            audioPrefs={audioPrefs}
            audioPlaying={audioPlaying}
            onToggleAudioPlay={handleToggleAudioPlay}
            onUpdateAudioPrefs={handleUpdateAudioPrefs}
            activePresetKey={presetKey}
            onSelectSessionPreset={handleSelectPreset}
            tasks={orderedTasks}
            activeTaskId={activeTaskId}
            onSelectTask={(id) => {
              setActiveTaskId(id);
              setRemainingSeconds(totalSeconds);
              setToastMsg('Tugas aktif diganti tanpa menghentikan Ruang Fokus.');
            }}
            notes={notes}
            shortDate={formatShortDate(todayIso)}
            workEndLabel={workEndLabel}
            onAddNote={handleAddBrainDumpNote}
            onPromoteNoteToSideTask={handlePromoteNote}
            promotingNoteId={promotingNoteId}
            canPromoteToPlan={Boolean(plan)}
          />
        </div>
      </div>

      {showBreakPrompt && (
        <BreakPromptOverlay
          sessionNumber={sessionNumber}
          sessionMinutes={Math.round(totalSeconds / 60)}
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
