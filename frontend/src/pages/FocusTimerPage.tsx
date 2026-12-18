import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AmbientAudioPill } from '../components/timer/AmbientAudioPill';
import { BreakPromptOverlay } from '../components/timer/BreakPromptOverlay';
import { FocusDial } from '../components/timer/FocusDial';
import { QuickNotesDrawer } from '../components/timer/QuickNotesDrawer';
import { SessionCompleteOverlay } from '../components/timer/SessionCompleteOverlay';
import { useAuth } from '../context/AuthContext';
import { useDisplayConfig } from '../context/DisplayConfigContext';
import {
  ApiClientError,
  createManualTask,
  getPlanByDate,
  updateTask,
} from '../lib/api';
import type { DailyPlan } from '../types/api';
import { AMBIENT_PRESETS, BotanicalAmbientEngine } from '../utils/ambientAudio';
import { formatCompactDuration, useTodayIsoDate } from '../utils/dashboardUtils';
import { normalizeStretchFrequency } from '../utils/onboardingUtils';
import { recordRehatSession } from '../utils/rehatStorage';
import {
  buildPomodoroSchedule,
  clearFocusFlowStarted,
  loadBrainDumpNotes,
  loadFocusSessions,
  loadPomodoroConfig,
  loadStudioAudioPrefs,
  loadStudioTheme,
  loadTimerSession,
  markFocusFlowStarted,
  recordFocusSession,
  saveBrainDumpNotes,
  savePomodoroConfig,
  saveStudioAudioPrefs,
  saveStudioTheme,
  saveTimerSession,
  saveTodayIncompleteCount,
  type BrainDumpNote,
  type BrainDumpTag,
  type PomodoroConfig,
  type PomodoroSegment,
  type StudioAudioPrefs,
  type StudioTheme,
  type TimerPhase,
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

function formatTabCountdown(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getPhaseHeading(phase: TimerPhase): string {
  if (phase === 'short_break') return 'Break';
  if (phase === 'long_break') return 'Long Break';
  return 'Fokus';
}

export function FocusTimerPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, onboardingProfile } = useAuth();
  const { isSuperadmin } = useDisplayConfig();
  const canUseDevTimerTools = isSuperadmin || import.meta.env.DEV;

  const state = location.state as TimerLocationState | null;
  const timezone = onboardingProfile?.timezone || user?.timezone || 'Asia/Jakarta';
  const todayIso = useTodayIsoDate(timezone);
  const stretchIntervalMinutes = normalizeStretchFrequency(
    onboardingProfile?.stretch_interval_minutes,
  );

  const initialTheme: StudioTheme =
    searchParams.get('theme') === 'light'
      ? 'light'
      : searchParams.get('theme') === 'dark'
        ? 'dark'
        : loadStudioTheme();
  const initialNotesOpen =
    searchParams.get('panel') === 'brain_dump' || searchParams.get('panel') === 'notes';

  const [pomodoroConfig, setPomodoroConfig] = useState<PomodoroConfig>(() => loadPomodoroConfig());
  const savedSessionRef = useRef(loadTimerSession(todayIso));

  const initialTaskFromState = useMemo(() => {
    const all = state?.plan ? [...state.plan.main_tasks, ...state.plan.side_tasks] : [];
    const requested = all.find((t) => t.id === state?.taskId);
    if (requested && requested.status !== 'done') {
      return requested;
    }
    return all.find((t) => t.status !== 'done') ?? null;
  }, [state]);

  const initialTaskId = state?.taskId ?? savedSessionRef.current?.activeTaskId ?? null;
  const isSwitchingToExplicitTask =
    Boolean(state?.taskId) && state?.taskId !== savedSessionRef.current?.activeTaskId;

  const initialTargetMinutes = isSwitchingToExplicitTask
    ? clampSessionMinutes(initialTaskFromState?.estimated_minutes)
    : savedSessionRef.current
      ? savedSessionRef.current.targetDurationMinutes
      : clampSessionMinutes(initialTaskFromState?.estimated_minutes);

  const restoredState = (() => {
    const saved = savedSessionRef.current;
    if (isSwitchingToExplicitTask || !saved) {
      return {
        phase: 'focus' as TimerPhase,
        schedule: [] as PomodoroSegment[],
        segmentIndex: 0,
        totalSeconds: initialTargetMinutes * 60,
        remainingSeconds: initialTargetMinutes * 60,
        running: false,
        targetEndAt: null as number | null,
        expiredWhileAway: false,
        pendingOverlay: false,
      };
    }

    if (saved.running && saved.targetEndAt) {
      const left = Math.ceil((saved.targetEndAt - Date.now()) / 1000);
      if (left > 0) {
        return {
          phase: saved.phase,
          schedule: saved.schedule,
          segmentIndex: saved.segmentIndex,
          totalSeconds: saved.totalSeconds,
          remainingSeconds: left,
          running: true,
          targetEndAt: saved.targetEndAt,
          expiredWhileAway: false,
          pendingOverlay: false,
        };
      }
      return {
        phase: saved.phase,
        schedule: saved.schedule,
        segmentIndex: saved.segmentIndex,
        totalSeconds: saved.totalSeconds,
        remainingSeconds: 0,
        running: false,
        targetEndAt: null as number | null,
        expiredWhileAway: true,
        pendingOverlay: false,
      };
    }

    return {
      phase: saved.phase,
      schedule: saved.schedule,
      segmentIndex: saved.segmentIndex,
      totalSeconds: saved.totalSeconds,
      remainingSeconds: saved.remainingSeconds,
      running: false,
      targetEndAt: null as number | null,
      expiredWhileAway: false,
      pendingOverlay: saved.pendingOverlay,
    };
  })();

  const [theme, setTheme] = useState<StudioTheme>(initialTheme);
  const [notesOpen, setNotesOpen] = useState<boolean>(initialNotesOpen);
  const [taskMenuOpen, setTaskMenuOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [exitingToPlan, setExitingToPlan] = useState<boolean>(false);
  const [plan, setPlan] = useState<DailyPlan | null>(state?.plan ?? null);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(initialTaskId);

  const [targetDurationMinutes, setTargetDurationMinutes] = useState<number>(initialTargetMinutes);
  const [phase, setPhase] = useState<TimerPhase>(restoredState.phase);
  const [schedule, setSchedule] = useState<PomodoroSegment[]>(restoredState.schedule);
  const [segmentIndex, setSegmentIndex] = useState<number>(restoredState.segmentIndex);
  const [totalSeconds, setTotalSeconds] = useState<number>(restoredState.totalSeconds);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(restoredState.remainingSeconds);
  const [running, setRunning] = useState<boolean>(restoredState.running);
  const [targetEndAt, setTargetEndAt] = useState<number | null>(restoredState.targetEndAt);
  const [focusMinutesSinceStretch, setFocusMinutesSinceStretch] = useState<number>(
    () => savedSessionRef.current?.focusMinutesSinceStretch ?? 0,
  );
  const [showBreakPrompt, setShowBreakPrompt] = useState<boolean>(
    () => searchParams.get('state') === 'break' || restoredState.pendingOverlay,
  );
  const [showSessionComplete, setShowSessionComplete] = useState<boolean>(false);
  const [lastCompletedTitle, setLastCompletedTitle] = useState<string | null>(null);

  const [completingTask, setCompletingTask] = useState<boolean>(false);
  const [promotingNoteId, setPromotingNoteId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [audioPrefs, setAudioPrefs] = useState<StudioAudioPrefs>(() => loadStudioAudioPrefs());
  const [audioPlaying, setAudioPlaying] = useState<boolean>(false);
  const [audioPillFloating, setAudioPillFloating] = useState<boolean>(false);
  const [notes, setNotes] = useState<BrainDumpNote[]>(() => loadBrainDumpNotes(todayIso));
  const [showDrinkReminder, setShowDrinkReminder] = useState<boolean>(false);
  const [devLiveEdit, setDevLiveEdit] = useState<boolean>(true);
  const [devPanelOpen, setDevPanelOpen] = useState<boolean>(false);

  const audioEngineRef = useRef<BotanicalAmbientEngine | null>(null);
  const taskMenuRef = useRef<HTMLDivElement | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const settingsMenuRef = useRef<HTMLDivElement | null>(null);
  const devMenuRef = useRef<HTMLDivElement | null>(null);
  const devDrinkTimerRef = useRef<number | null>(null);
  const hasUserEditedDurationRef = useRef<boolean>(false);
  const hasSyncedInitialTaskDurationRef = useRef<boolean>(
    Boolean(initialTaskFromState) || Boolean(savedSessionRef.current),
  );
  const handledExpiredOnMountRef = useRef<boolean>(false);
  const drinkReminderSegmentRef = useRef<string | null>(null);
  const runningRef = useRef<boolean>(running);
  runningRef.current = running;
  const targetEndAtRef = useRef<number | null>(targetEndAt);
  targetEndAtRef.current = targetEndAt;
  const tickIntervalRef = useRef<number | null>(null);

  const haltTickRefs = useCallback(() => {
    runningRef.current = false;
    targetEndAtRef.current = null;
    if (tickIntervalRef.current !== null) {
      window.clearInterval(tickIntervalRef.current);
      tickIntervalRef.current = null;
    }
  }, []);

  const orderedTasks = useMemo(
    () => (plan ? [...plan.main_tasks, ...plan.side_tasks] : []),
    [plan],
  );
  const activeTask = orderedTasks.find((t) => t.id === activeTaskId) ?? null;
  const completedTaskCount = orderedTasks.filter((t) => t.status === 'done').length;
  const allTasksDone = orderedTasks.length > 0 && completedTaskCount === orderedTasks.length;

  const totalFocusMinutesToday = useMemo(() => {
    const sessions = loadFocusSessions();
    return sessions
      .filter((s) => s.date === todayIso && s.phase === 'focus')
      .reduce((sum, s) => sum + s.durationMinutes, 0);
  }, [todayIso, showSessionComplete, showBreakPrompt]);

  useEffect(() => {
    audioEngineRef.current = new BotanicalAmbientEngine();
    return () => {
      if (devDrinkTimerRef.current !== null) {
        window.clearTimeout(devDrinkTimerRef.current);
      }
      audioEngineRef.current?.dispose();
      audioEngineRef.current = null;
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  function navigateAfterSession(destination: '/fokus' | '/tutup-hari') {
    if (exitingToPlan) return;
    const reduced =
      document.documentElement.getAttribute('data-reduce-motion') === 'true' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    if (reduced) {
      navigate(destination);
      return;
    }
    setExitingToPlan(true);
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      navigate(destination);
    }, 170);
  }

  function handleBackToPlan() {
    navigateAfterSession('/fokus');
  }

  const resetTimerToFreeIdle = useCallback(
    (options?: { openSummary?: boolean; stopAudio?: boolean }) => {
      haltTickRefs();
      const freeMins = clampSessionMinutes(pomodoroConfig.focusMinutes);
      const freeSec = freeMins * 60;
      if (options?.stopAudio ?? true) {
        audioEngineRef.current?.stop();
        setAudioPlaying(false);
      }
      drinkReminderSegmentRef.current = null;
      setShowDrinkReminder(false);
      setActiveTaskId(null);
      setSchedule([]);
      setSegmentIndex(0);
      setPhase('focus');
      setTargetDurationMinutes(freeMins);
      setTotalSeconds(freeSec);
      setRemainingSeconds(freeSec);
      setTargetEndAt(null);
      setRunning(false);
      setShowBreakPrompt(false);
      clearFocusFlowStarted(todayIso);
      if (options?.openSummary) {
        setShowSessionComplete(true);
      }
    },
    [haltTickRefs, pomodoroConfig.focusMinutes, todayIso],
  );

  function handleEndFocusSession(destination: '/fokus' | '/tutup-hari' = '/fokus') {
    haltTickRefs();
    const resetSec = targetDurationMinutes * 60;
    drinkReminderSegmentRef.current = null;
    audioEngineRef.current?.stop();
    setAudioPlaying(false);
    setShowDrinkReminder(false);
    setShowBreakPrompt(false);
    setShowSessionComplete(false);
    setSchedule([]);
    setSegmentIndex(0);
    setPhase('focus');
    setTotalSeconds(resetSec);
    setRemainingSeconds(resetSec);
    setTargetEndAt(null);
    setRunning(false);
    setActiveTaskId(null);
    clearFocusFlowStarted(todayIso);
    saveTimerSession(todayIso, {
      phase: 'focus',
      targetDurationMinutes,
      pomodoroEnabled: pomodoroConfig.enabled,
      schedule: [],
      segmentIndex: 0,
      totalSeconds: resetSec,
      remainingSeconds: resetSec,
      running: false,
      targetEndAt: null,
      focusMinutesSinceStretch,
      activeTaskId: null,
      pendingOverlay: false,
    });
    navigateAfterSession(destination);
  }

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    if (!taskMenuOpen && !settingsOpen && !devPanelOpen) return;
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (taskMenuOpen && taskMenuRef.current && !taskMenuRef.current.contains(target)) {
        setTaskMenuOpen(false);
      }
      if (settingsOpen && settingsMenuRef.current && !settingsMenuRef.current.contains(target)) {
        setSettingsOpen(false);
      }
      if (devPanelOpen && devMenuRef.current && !devMenuRef.current.contains(target)) {
        setDevPanelOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setTaskMenuOpen(false);
        setSettingsOpen(false);
        setDevPanelOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [taskMenuOpen, settingsOpen, devPanelOpen]);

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

  useEffect(() => {
    if (orderedTasks.length === 0) return;
    const current = orderedTasks.find((t) => t.id === activeTaskId);
    if (!current || current.status === 'done') {
      const nextTodo = orderedTasks.find((t) => t.status !== 'done') ?? null;
      if (nextTodo) {
        setActiveTaskId(nextTodo.id);
        if (
          phase === 'focus' &&
          schedule.length === 0 &&
          !running &&
          !hasSyncedInitialTaskDurationRef.current &&
          !hasUserEditedDurationRef.current
        ) {
          hasSyncedInitialTaskDurationRef.current = true;
          const mins = clampSessionMinutes(nextTodo.estimated_minutes);
          setTargetDurationMinutes(mins);
          setTotalSeconds(mins * 60);
          setRemainingSeconds(mins * 60);
        }
      } else if (activeTaskId !== null) {
        setActiveTaskId(null);
      }
    }
  }, [orderedTasks, activeTaskId, phase, schedule.length, running]);

  useEffect(() => {
    if (!plan) return;
    const incomplete = orderedTasks.length - completedTaskCount;
    saveTodayIncompleteCount(todayIso, incomplete);
    if (allTasksDone) {
      clearFocusFlowStarted(todayIso);
    } else if (running || activeTaskId !== null) {
      markFocusFlowStarted(todayIso);
    }
  }, [plan, orderedTasks.length, completedTaskCount, allTasksDone, running, activeTaskId, todayIso]);

  useEffect(() => {
    saveTimerSession(todayIso, {
      phase,
      targetDurationMinutes,
      pomodoroEnabled: pomodoroConfig.enabled,
      schedule,
      segmentIndex,
      totalSeconds,
      remainingSeconds,
      running,
      targetEndAt,
      focusMinutesSinceStretch,
      activeTaskId,
      pendingOverlay: showBreakPrompt,
    });
  }, [
    todayIso,
    phase,
    targetDurationMinutes,
    pomodoroConfig.enabled,
    schedule,
    segmentIndex,
    totalSeconds,
    remainingSeconds,
    running,
    targetEndAt,
    focusMinutesSinceStretch,
    activeTaskId,
    showBreakPrompt,
  ]);

  useEffect(() => {
    const previousTitle = document.title;
    if (running || (remainingSeconds > 0 && remainingSeconds < totalSeconds)) {
      document.title = `${formatTabCountdown(remainingSeconds)} - ${getPhaseHeading(phase)} - Uwind`;
    } else {
      document.title = 'Fokus - Uwind';
    }
    return () => {
      document.title = previousTitle;
    };
  }, [running, remainingSeconds, totalSeconds, phase]);

  const handlePhaseCompleted = useCallback(
    (
      completedPhase: TimerPhase,
      completedTotalSeconds: number,
      currentSchedule: PomodoroSegment[],
      currentSegmentIdx: number,
    ) => {
      const completedMins = Math.max(1, Math.round(completedTotalSeconds / 60));
      audioEngineRef.current?.playChime(
        audioPrefs.bellVolume,
        completedPhase === 'focus' ? 'focus_done' : 'break_done',
      );

      recordFocusSession(todayIso, {
        phase: completedPhase,
        durationMinutes: completedMins,
        taskId: completedPhase === 'focus' ? (activeTask?.id ?? null) : null,
        taskTitle: completedPhase === 'focus' ? (activeTask?.title ?? null) : null,
      });

      // Mode Pomodoro Nonaktif: berjalan utuh sesuai durasi yang ditentukan
      if (!pomodoroConfig.enabled || currentSchedule.length === 0) {
        if (completedPhase === 'focus') {
          setFocusMinutesSinceStretch((m) => m + completedMins);
        }
        if (allTasksDone && completedPhase !== 'focus') {
          resetTimerToFreeIdle({ openSummary: true, stopAudio: true });
          return;
        }
        if (audioPrefs.autoPauseOnBreak) {
          audioEngineRef.current?.stop();
          setAudioPlaying(false);
        }
        setRunning(false);
        setTargetEndAt(null);
        setRemainingSeconds(0);
        setShowBreakPrompt(true);
        return;
      }

      // Mode Pomodoro Aktif: lanjut ke segmen berikutnya dalam antrean
      const nextIdx = currentSegmentIdx + 1;
      const nextSegment = currentSchedule[nextIdx];

      if (allTasksDone && completedPhase !== 'focus') {
        const resetSec = targetDurationMinutes * 60;
        setSchedule([]);
        setSegmentIndex(0);
        setPhase('focus');
        setTotalSeconds(resetSec);
        setRemainingSeconds(resetSec);
        setRunning(false);
        setTargetEndAt(null);
        setShowBreakPrompt(false);
        setShowSessionComplete(true);
        return;
      }

      if (completedPhase === 'focus') {
        setFocusMinutesSinceStretch((m) => m + completedMins);
        if (audioPrefs.autoPauseOnBreak) {
          audioEngineRef.current?.stop();
          setAudioPlaying(false);
        }

        if (allTasksDone) {
          const resetSec = targetDurationMinutes * 60;
          setSchedule([]);
          setSegmentIndex(0);
          setPhase('focus');
          setTotalSeconds(resetSec);
          setRemainingSeconds(resetSec);
          setRunning(false);
          setTargetEndAt(null);
          setShowBreakPrompt(false);
          setShowSessionComplete(true);
          return;
        }

        if (nextSegment) {
          const nextSec = nextSegment.minutes * 60;
          setSegmentIndex(nextIdx);
          setPhase(nextSegment.phase);
          setTotalSeconds(nextSec);
          setRemainingSeconds(nextSec);

          if (
            nextSegment.phase === 'short_break' ||
            nextSegment.phase === 'long_break' ||
            pomodoroConfig.autoStartBreak
          ) {
            setShowBreakPrompt(false);
            setRunning(true);
            setTargetEndAt(Date.now() + nextSec * 1000);
            setToastMsg(
              `${getPhaseHeading(nextSegment.phase)} ${nextSegment.minutes} menit dimulai.`,
            );
          } else {
            setRunning(false);
            setTargetEndAt(null);
            setShowBreakPrompt(true);
          }
          return;
        }
      }

      if (nextSegment) {
        const nextSec = nextSegment.minutes * 60;
        setSegmentIndex(nextIdx);
        setPhase(nextSegment.phase);
        setTotalSeconds(nextSec);
        setRemainingSeconds(nextSec);
        setShowBreakPrompt(false);

        if (audioPrefs.preset !== 'silent' && audioPrefs.autoPauseOnBreak) {
          void audioEngineRef.current
            ?.start(audioPrefs.preset, audioPrefs.ambientVolume)
            .then((ok) => setAudioPlaying(ok));
        }

        if (pomodoroConfig.autoStartNextFocus) {
          setRunning(true);
          setTargetEndAt(Date.now() + nextSec * 1000);
          setToastMsg(`${getPhaseHeading(completedPhase)} selesai. Fokus berikutnya dimulai.`);
        } else {
          setRunning(false);
          setTargetEndAt(null);
          setToastMsg(
            `${getPhaseHeading(completedPhase)} selesai. Siap lanjut sesi fokus berikutnya.`,
          );
        }
        return;
      }

      const resetSec = targetDurationMinutes * 60;
      setSchedule([]);
      setSegmentIndex(0);
      setPhase('focus');
      setTotalSeconds(resetSec);
      setRemainingSeconds(resetSec);
      setRunning(false);
      setTargetEndAt(null);
      setShowBreakPrompt(false);

      if (allTasksDone) {
        setShowSessionComplete(true);
        return;
      }

      if (audioPrefs.preset !== 'silent' && audioPrefs.autoPauseOnBreak) {
        void audioEngineRef.current
          ?.start(audioPrefs.preset, audioPrefs.ambientVolume)
          .then((ok) => setAudioPlaying(ok));
      }
      setToastMsg('Rangkaian Pomodoro selesai.');
    },
    [
      activeTask?.id,
      activeTask?.title,
      allTasksDone,
      audioPrefs.ambientVolume,
      audioPrefs.autoPauseOnBreak,
      audioPrefs.bellVolume,
      audioPrefs.preset,
      pomodoroConfig.autoStartBreak,
      pomodoroConfig.autoStartNextFocus,
      pomodoroConfig.enabled,
      resetTimerToFreeIdle,
      targetDurationMinutes,
      todayIso,
    ],
  );

  useEffect(() => {
    if (!restoredState.expiredWhileAway || handledExpiredOnMountRef.current) return;
    handledExpiredOnMountRef.current = true;
    handlePhaseCompleted(
      restoredState.phase,
      restoredState.totalSeconds,
      restoredState.schedule,
      restoredState.segmentIndex,
    );
  }, [
    restoredState.expiredWhileAway,
    restoredState.phase,
    restoredState.totalSeconds,
    restoredState.schedule,
    restoredState.segmentIndex,
    handlePhaseCompleted,
  ]);

  useEffect(() => {
    if (tickIntervalRef.current !== null) {
      window.clearInterval(tickIntervalRef.current);
      tickIntervalRef.current = null;
    }
    if (!running || !targetEndAt || showBreakPrompt) return;

    const tick = () => {
      if (!runningRef.current || targetEndAtRef.current !== targetEndAt) return;
      const nextLeft = Math.max(0, Math.ceil((targetEndAt - Date.now()) / 1000));
      setRemainingSeconds(nextLeft);
      if (nextLeft <= 0) {
        handlePhaseCompleted(phase, totalSeconds, schedule, segmentIndex);
      }
    };

    tick();
    tickIntervalRef.current = window.setInterval(tick, 250);
    return () => {
      if (tickIntervalRef.current !== null) {
        window.clearInterval(tickIntervalRef.current);
        tickIntervalRef.current = null;
      }
    };
  }, [
    running,
    targetEndAt,
    showBreakPrompt,
    phase,
    totalSeconds,
    schedule,
    segmentIndex,
    handlePhaseCompleted,
  ]);

  useEffect(() => {
    if (phase !== 'short_break' || !running || showBreakPrompt) {
      setShowDrinkReminder(false);
      if (phase !== 'short_break') {
        drinkReminderSegmentRef.current = null;
      }
      return;
    }

    const segmentKey = `${segmentIndex}-${totalSeconds}`;
    if (drinkReminderSegmentRef.current === segmentKey) {
      return;
    }
    drinkReminderSegmentRef.current = segmentKey;

    let hideTimer: number | null = null;
    const showTimer = window.setTimeout(() => {
      setShowDrinkReminder(true);
      hideTimer = window.setTimeout(() => {
        setShowDrinkReminder(false);
      }, 6500);
    }, 900);

    return () => {
      window.clearTimeout(showTimer);
      if (hideTimer !== null) {
        window.clearTimeout(hideTimer);
      }
      setShowDrinkReminder(false);
    };
  }, [phase, running, showBreakPrompt, segmentIndex, totalSeconds]);

  const isCleanIdle =
    !running &&
    remainingSeconds === totalSeconds &&
    phase === 'focus' &&
    schedule.length === 0;

  const startOrToggleTimer = useCallback(() => {
    if (running) {
      haltTickRefs();
      const nextLeft = targetEndAt
        ? Math.max(0, Math.ceil((targetEndAt - Date.now()) / 1000))
        : remainingSeconds;
      setRemainingSeconds(nextLeft);
      setTargetEndAt(null);
      setRunning(false);
      return;
    }

    // Memulai dari kondisi idle dengan Pomodoro aktif -> bangun antrean segmen otomatis
    if (isCleanIdle && pomodoroConfig.enabled) {
      const nextSchedule = buildPomodoroSchedule(targetDurationMinutes, pomodoroConfig);
      const firstSegment = nextSchedule[0] ?? { phase: 'focus', minutes: targetDurationMinutes };
      const firstSec = firstSegment.minutes * 60;
      const focusSegmentCount = nextSchedule.filter((s) => s.phase === 'focus').length;

      setSchedule(nextSchedule);
      setSegmentIndex(0);
      setPhase(firstSegment.phase);
      setTotalSeconds(firstSec);
      setRemainingSeconds(firstSec);
      setTargetEndAt(Date.now() + firstSec * 1000);
      setRunning(true);

      if (focusSegmentCount > 1) {
        setToastMsg(
          `Pomodoro aktif: ${targetDurationMinutes}m dibagi jadi ${focusSegmentCount} blok fokus + break.`,
        );
      }
      return;
    }

    const baseSeconds = remainingSeconds > 0 ? remainingSeconds : totalSeconds;
    setRemainingSeconds(baseSeconds);
    setTargetEndAt(Date.now() + baseSeconds * 1000);
    setRunning(true);
  }, [
    haltTickRefs,
    isCleanIdle,
    pomodoroConfig,
    remainingSeconds,
    running,
    targetDurationMinutes,
    targetEndAt,
    totalSeconds,
  ]);

  useEffect(() => {
    function handleGlobalKeyDown(e: KeyboardEvent) {
      if (showBreakPrompt || showSessionComplete) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button') {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        startOrToggleTimer();
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [showBreakPrompt, showSessionComplete, startOrToggleTimer]);

  function handleThemeChange(next: StudioTheme) {
    setTheme(next);
    saveStudioTheme(next);
  }

  const dialBounds = useMemo(() => {
    if (phase === 'short_break') return { min: 1, max: 15 };
    if (phase === 'long_break') return { min: 5, max: 30 };
    return { min: 5, max: 60 };
  }, [phase]);

  const handleSetDurationMinutes = useCallback(
    (minutes: number) => {
      if (running && canUseDevTimerTools && devLiveEdit) {
        const safeMin = Math.max(1, Math.min(dialBounds.max, Math.round(minutes)));
        const nextSec = safeMin * 60;
        hasUserEditedDurationRef.current = true;
        setTotalSeconds((prev) => Math.max(prev, nextSec));
        setRemainingSeconds(nextSec);
        setTargetEndAt(Date.now() + nextSec * 1000);
        return;
      }

      const safeMin = Math.max(dialBounds.min, Math.min(dialBounds.max, Math.round(minutes)));
      hasUserEditedDurationRef.current = true;
      if (phase === 'focus' && schedule.length === 0) {
        setTargetDurationMinutes(safeMin);
      }
      setTotalSeconds(safeMin * 60);
      setRemainingSeconds(safeMin * 60);
      setTargetEndAt(null);
      setRunning(false);
    },
    [
      canUseDevTimerTools,
      devLiveEdit,
      dialBounds.max,
      dialBounds.min,
      phase,
      running,
      schedule.length,
    ],
  );

  function handleDevAdjustSeconds(deltaSeconds: number) {
    if (!canUseDevTimerTools) return;
    const baseRemaining =
      running && targetEndAt
        ? Math.max(1, Math.ceil((targetEndAt - Date.now()) / 1000))
        : remainingSeconds;
    const nextSec = Math.max(1, Math.min(3600, baseRemaining + deltaSeconds));
    setTotalSeconds((prev) => Math.max(prev, nextSec));
    setRemainingSeconds(nextSec);
    if (running) {
      setTargetEndAt(Date.now() + nextSec * 1000);
    }
  }

  function handleDevSetSecondsLeft(seconds: number) {
    if (!canUseDevTimerTools) return;
    const safeSec = Math.max(1, Math.min(3600, Math.round(seconds)));
    if (isCleanIdle && pomodoroConfig.enabled) {
      const nextSchedule = buildPomodoroSchedule(targetDurationMinutes, pomodoroConfig);
      const firstSeg = nextSchedule[0] ?? { phase: 'focus', minutes: targetDurationMinutes };
      setSchedule(nextSchedule);
      setSegmentIndex(0);
      setPhase(firstSeg.phase);
      setTotalSeconds(Math.max(firstSeg.minutes * 60, safeSec));
    } else {
      setTotalSeconds((prev) => Math.max(prev, safeSec));
    }
    setShowBreakPrompt(false);
    setRemainingSeconds(safeSec);
    setTargetEndAt(Date.now() + safeSec * 1000);
    setRunning(true);
    setToastMsg(`[Dev] Sisa waktu diset ke ${safeSec} detik.`);
  }

  function handleDevSkipPhase() {
    if (!canUseDevTimerTools) return;
    if (isCleanIdle && pomodoroConfig.enabled) {
      const nextSchedule = buildPomodoroSchedule(targetDurationMinutes, pomodoroConfig);
      const firstSeg = nextSchedule[0] ?? { phase: 'focus', minutes: targetDurationMinutes };
      setSchedule(nextSchedule);
      setSegmentIndex(0);
      handlePhaseCompleted(firstSeg.phase, firstSeg.minutes * 60, nextSchedule, 0);
      return;
    }
    handlePhaseCompleted(phase, totalSeconds, schedule, segmentIndex);
  }

  function handleDevPreviewDrinkReminder() {
    if (!canUseDevTimerTools) return;
    if (devDrinkTimerRef.current !== null) {
      window.clearTimeout(devDrinkTimerRef.current);
    }
    setShowDrinkReminder(true);
    devDrinkTimerRef.current = window.setTimeout(() => {
      setShowDrinkReminder(false);
      devDrinkTimerRef.current = null;
    }, 6500);
  }

  function handleResetTimer() {
    haltTickRefs();
    const resetSec = targetDurationMinutes * 60;
    drinkReminderSegmentRef.current = null;
    setShowDrinkReminder(false);
    setSchedule([]);
    setSegmentIndex(0);
    setPhase('focus');
    setTotalSeconds(resetSec);
    setRemainingSeconds(resetSec);
    setTargetEndAt(null);
    setRunning(false);
    setShowBreakPrompt(false);
  }

  function handleTogglePomodoro() {
    setPomodoroConfig((prev) => {
      const next = { ...prev, enabled: !prev.enabled };
      savePomodoroConfig(next);
      if (!next.enabled) {
        // Jika dimatikan saat belum berjalan di tengah break, kembalikan tampilan ke durasi penuh
        if (isCleanIdle || (!running && phase === 'focus')) {
          const resetSec = targetDurationMinutes * 60;
          setSchedule([]);
          setSegmentIndex(0);
          setTotalSeconds(resetSec);
          setRemainingSeconds(resetSec);
        }
        setToastMsg('Mode Pomodoro nonaktif. Timer berjalan sesuai durasi penuh.');
      } else {
        setToastMsg(
          `Mode Pomodoro aktif (${next.focusMinutes}m fokus / ${next.shortBreakMinutes}m break).`,
        );
      }
      return next;
    });
  }

  function handleUpdatePomodoroConfig(patch: Partial<PomodoroConfig>) {
    setPomodoroConfig((prev) => {
      const next: PomodoroConfig = { ...prev, ...patch };
      savePomodoroConfig(next);
      return next;
    });
  }

  function handleUpdateAudioPrefs(patch: Partial<StudioAudioPrefs>) {
    setAudioPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveStudioAudioPrefs(next);
      if (next.preset === 'silent') {
        audioEngineRef.current?.stop();
        setAudioPlaying(false);
      } else if (patch.preset !== undefined) {
        void audioEngineRef.current
          ?.start(next.preset, next.ambientVolume)
          .then((ok) => setAudioPlaying(ok));
      } else if (audioPlaying) {
        audioEngineRef.current?.setVolume(next.ambientVolume);
      }
      return next;
    });
  }

  function handleToggleAudioPlay() {
    if (audioPrefs.preset === 'silent') {
      handleUpdateAudioPrefs({ preset: 'lofi_chill' });
      return;
    }
    if (audioPlaying) {
      audioEngineRef.current?.stop();
      setAudioPlaying(false);
    } else {
      void audioEngineRef.current
        ?.start(audioPrefs.preset, audioPrefs.ambientVolume)
        .then((ok) => setAudioPlaying(ok));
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
    if (!chosen || chosen.status === 'done') {
      setTaskMenuOpen(false);
      return;
    }
    setActiveTaskId(taskId);
    setTaskMenuOpen(false);
    if (isCleanIdle && chosen) {
      const mins = clampSessionMinutes(chosen.estimated_minutes);
      setTargetDurationMinutes(mins);
      setTotalSeconds(mins * 60);
      setRemainingSeconds(mins * 60);
    }
    setToastMsg('Tugas fokus diperbarui.');
  }

  async function handleCompleteActiveTask() {
    if (phase !== 'focus') {
      if (allTasksDone) {
        audioEngineRef.current?.playChime(audioPrefs.bellVolume, 'break_done');
        resetTimerToFreeIdle({ openSummary: true, stopAudio: true });
        return;
      }
      handlePhaseCompleted(phase, totalSeconds, schedule, segmentIndex);
      return;
    }

    if (!activeTask) {
      if (allTasksDone) {
        const elapsedSeconds = Math.max(0, totalSeconds - remainingSeconds);
        if (elapsedSeconds >= 30) {
          const elapsedMins = Math.max(1, Math.round(elapsedSeconds / 60));
          recordFocusSession(todayIso, {
            phase: 'focus',
            durationMinutes: elapsedMins,
            taskId: null,
            taskTitle: null,
          });
          setFocusMinutesSinceStretch((m) => m + elapsedMins);
        }
        audioEngineRef.current?.playChime(audioPrefs.bellVolume, 'focus_done');
        resetTimerToFreeIdle({ openSummary: true, stopAudio: true });
        return;
      }
      handlePhaseCompleted('focus', totalSeconds, schedule, segmentIndex);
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
        haltTickRefs();
        const nextMins = clampSessionMinutes(nextTodo.estimated_minutes);
        setActiveTaskId(nextTodo.id);
        setSchedule([]);
        setSegmentIndex(0);
        setPhase('focus');
        setTargetDurationMinutes(nextMins);
        setTotalSeconds(nextMins * 60);
        setRemainingSeconds(nextMins * 60);
        setTargetEndAt(null);
        setRunning(false);
        setShowBreakPrompt(false);
        setToastMsg(`"${activeTask.title}" selesai! Siap lanjut ke tugas berikutnya.`);
      } else {
        const elapsedSeconds = Math.max(0, totalSeconds - remainingSeconds);
        if (elapsedSeconds >= 30) {
          const elapsedMins = Math.max(1, Math.round(elapsedSeconds / 60));
          recordFocusSession(todayIso, {
            phase: 'focus',
            durationMinutes: elapsedMins,
            taskId: activeTask.id,
            taskTitle: activeTask.title,
          });
          setFocusMinutesSinceStretch((m) => m + elapsedMins);
        }
        saveTodayIncompleteCount(todayIso, 0);
        audioEngineRef.current?.playChime(audioPrefs.bellVolume, 'focus_done');
        setLastCompletedTitle(activeTask.title);
        resetTimerToFreeIdle({ openSummary: true, stopAudio: true });
        setToastMsg(`Semua tugas selesai! "${activeTask.title}" berhasil ditandai tuntas.`);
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

  function handleStartBreakFromOverlay() {
    setShowBreakPrompt(false);
    const baseSec = remainingSeconds > 0 ? remainingSeconds : totalSeconds;
    setRemainingSeconds(baseSec);
    setRunning(true);
    setTargetEndAt(Date.now() + baseSec * 1000);
  }

  function handleContinueNextFocusFromOverlay() {
    if (allTasksDone) {
      resetTimerToFreeIdle({ openSummary: false, stopAudio: false });
      return;
    }
    setShowBreakPrompt(false);

    if (pomodoroConfig.enabled && schedule.length > 0) {
      const nextIdx = segmentIndex + 1;
      const nextSeg = schedule[nextIdx];
      if (nextSeg) {
        const nextSec = nextSeg.minutes * 60;
        setSegmentIndex(nextIdx);
        setPhase(nextSeg.phase);
        setTotalSeconds(nextSec);
        setRemainingSeconds(nextSec);
        setRunning(true);
        setTargetEndAt(Date.now() + nextSec * 1000);
      } else {
        const resetSec = targetDurationMinutes * 60;
        setSchedule([]);
        setSegmentIndex(0);
        setPhase('focus');
        setTotalSeconds(resetSec);
        setRemainingSeconds(resetSec);
        setRunning(false);
        setTargetEndAt(null);
      }
    } else {
      const resetSec = targetDurationMinutes * 60;
      setPhase('focus');
      setTotalSeconds(resetSec);
      setRemainingSeconds(resetSec);
      setRunning(true);
      setTargetEndAt(Date.now() + resetSec * 1000);
    }

    if (audioPrefs.preset !== 'silent' && audioPrefs.autoPauseOnBreak) {
      void audioEngineRef.current
        ?.start(audioPrefs.preset, audioPrefs.ambientVolume)
        .then((ok) => setAudioPlaying(ok));
    }
  }

  function handleRecordRehatFromOverlay(type: 'stretch' | 'eye') {
    recordRehatSession(todayIso, type);
    if (type === 'stretch') {
      setFocusMinutesSinceStretch(0);
      setToastMsg('Stretch 3 menit tercatat ke Insight hari ini.');
    } else {
      setToastMsg('Rehat mata 20-20-20 tercatat ke Insight hari ini.');
    }
  }

  const dark = theme === 'dark';
  const activeMinutes = Math.round(totalSeconds / 60);
  const activeIndex = activeTask ? orderedTasks.findIndex((t) => t.id === activeTask.id) : 0;
  const displayTaskNumber = orderedTasks.length > 0 ? Math.max(1, activeIndex + 1) : 1;
  const mainCount = Math.max(1, plan?.main_tasks.length ?? 3);

  const overlayBreakType: 'short_break' | 'long_break' =
    phase === 'long_break' ? 'long_break' : 'short_break';
  const overlayBreakMinutes =
    phase === 'short_break' || phase === 'long_break'
      ? Math.max(1, Math.round(totalSeconds / 60))
      : pomodoroConfig.shortBreakMinutes;
  const stretchDue = focusMinutesSinceStretch >= stretchIntervalMinutes;

  return (
    <div
      data-timer-theme={theme}
      className={`relative flex min-h-[var(--uwind-viewport-h)] w-full overflow-x-hidden font-manrope transition-all duration-300 lg:h-[var(--uwind-viewport-h)] lg:overflow-hidden ${
        exitingToPlan ? 'scale-[0.985] opacity-0' : 'opacity-100'
      } ${
        dark
          ? 'bg-[radial-gradient(circle_at_46%_46%,#1D322E_0%,#152421_56%,#111E1B_100%)] text-[#EDF4F2]'
          : 'bg-[radial-gradient(circle_at_48%_46%,#F4FAF7_0%,#FFFFFF_58%)] text-[#111817]'
      }`}
    >
      <div className="relative flex min-h-[var(--uwind-viewport-h)] min-w-0 flex-1 flex-col justify-between px-4 py-[clamp(12px,calc(var(--uwind-viewport-h)*0.024),24px)] sm:px-7 lg:h-full lg:min-h-0 lg:overflow-y-auto">
        <header
          className="uwind-focus-fade relative z-20 flex shrink-0 items-center justify-between gap-2.5"
          style={{ animationDelay: '40ms' }}
        >
          <button
            type="button"
            onClick={handleBackToPlan}
            className={`group inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-[13px] font-medium transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 ${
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

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              aria-expanded={notesOpen}
              onClick={() => setNotesOpen((prev) => !prev)}
              className={`inline-flex h-11 items-center gap-2 rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 ${
                notesOpen
                  ? dark
                    ? 'border-[#7AB399] bg-[#1E342F] text-[#EDF4F2]'
                    : 'border-[#5D9B84] bg-[#EFF7F3] text-[#173A32]'
                  : dark
                    ? 'border-[#273E39] bg-[#1B2E2A]/95 text-[#C8DDD6] hover:bg-[#223934] hover:text-white'
                    : 'border-[#E2EDE8] bg-white text-[#2C423D] shadow-[0_2px_10px_rgba(17,24,23,0.04)] hover:bg-[#F5FAF7]'
              }`}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
              <span className="hidden min-[420px]:inline">Catatan</span>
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

            <div ref={settingsMenuRef} className="relative flex items-center">
              <div
                className={`inline-flex h-11 items-center rounded-full border p-1 ${
                  dark
                    ? 'border-[#273E39] bg-[#1A2C28]/90'
                    : 'border-[#E3EEEA] bg-white shadow-[0_2px_10px_rgba(17,24,23,0.04)]'
                }`}
              >
                <button
                  type="button"
                  role="switch"
                  aria-checked={pomodoroConfig.enabled}
                  aria-label="Aktifkan atau nonaktifkan mode Pomodoro"
                  onClick={handleTogglePomodoro}
                  className="inline-flex h-9 items-center gap-2 rounded-full px-2.5 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70"
                >
                  <span className={dark ? 'text-[#DCEBE6]' : 'text-[#243934]'}>Pomodoro</span>
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      pomodoroConfig.enabled
                        ? dark
                          ? 'bg-[#7AB399]'
                          : 'bg-[#356059]'
                        : dark
                          ? 'bg-[#29423D]'
                          : 'bg-[#D0E0DA]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                        pomodoroConfig.enabled ? 'translate-x-[18px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  aria-expanded={settingsOpen}
                  aria-label="Atur pembagian waktu Pomodoro"
                  onClick={() => setSettingsOpen((prev) => !prev)}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 ${
                    settingsOpen
                      ? dark
                        ? 'bg-[#27413B] text-white'
                        : 'bg-[#EAF4EF] text-[#173A32]'
                      : dark
                        ? 'text-[#89A8A0] hover:bg-[#233934] hover:text-white'
                        : 'text-[#5C746E] hover:bg-[#F1F7F4] hover:text-[#111817]'
                  }`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M4 7H14M18 7H20M14 5V9M4 12H8M12 12H20M8 10V14M4 17H15M19 17H20M15 15V19"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>

              {settingsOpen && (
                <div
                  role="dialog"
                  aria-label="Atur pembagian waktu Pomodoro"
                  className={`absolute right-0 top-[calc(100%+10px)] z-40 w-[min(320px,calc(100vw-32px))] rounded-[20px] border p-4 ${
                    dark
                      ? 'border-[#2A423D] bg-[#1A2D29] text-[#EDF4F2] shadow-[0_18px_40px_rgba(0,0,0,0.45)]'
                      : 'border-[#DCEAE4] bg-white text-[#111817] shadow-[0_14px_34px_rgba(17,24,23,0.12)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p
                      className={`font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] ${
                        dark ? 'text-[#87A69E]' : 'text-[#5C736D]'
                      }`}
                    >
                      ATURAN POMODORO
                    </p>
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(false)}
                      className={`text-[12px] font-semibold ${
                        dark ? 'text-[#87A69E] hover:text-white' : 'text-[#5C736D] hover:text-black'
                      }`}
                    >
                      Tutup
                    </button>
                  </div>

                  <p className={`mt-1.5 text-[12px] leading-[17px] ${dark ? 'text-[#89A8A0]' : 'text-[#5C736D]'}`}>
                    Saat aktif, durasi yang kamu pilih akan dibagi per blok fokus dan break.
                  </p>

                  <div className="mt-3 space-y-2.5 text-[12.5px]">
                    <div className="flex items-center justify-between">
                      <span>Blok Fokus</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label="Kurangi durasi blok fokus"
                          onClick={() =>
                            handleUpdatePomodoroConfig({
                              focusMinutes: Math.max(5, pomodoroConfig.focusMinutes - 5),
                            })
                          }
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border font-bold ${
                            dark
                              ? 'border-[#2B433E] bg-[#142320] hover:bg-[#223934]'
                              : 'border-[#DCEAE4] bg-[#F7FBF9] hover:bg-[#E9F3EE]'
                          }`}
                        >
                          -
                        </button>
                        <span className="w-12 text-center font-uwind-mono font-semibold">
                          {pomodoroConfig.focusMinutes}m
                        </span>
                        <button
                          type="button"
                          aria-label="Tambah durasi blok fokus"
                          onClick={() =>
                            handleUpdatePomodoroConfig({
                              focusMinutes: Math.min(60, pomodoroConfig.focusMinutes + 5),
                            })
                          }
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border font-bold ${
                            dark
                              ? 'border-[#2B433E] bg-[#142320] hover:bg-[#223934]'
                              : 'border-[#DCEAE4] bg-[#F7FBF9] hover:bg-[#E9F3EE]'
                          }`}
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span>Break</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label="Kurangi durasi break"
                          onClick={() =>
                            handleUpdatePomodoroConfig({
                              shortBreakMinutes: Math.max(1, pomodoroConfig.shortBreakMinutes - 1),
                            })
                          }
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border font-bold ${
                            dark
                              ? 'border-[#2B433E] bg-[#142320] hover:bg-[#223934]'
                              : 'border-[#DCEAE4] bg-[#F7FBF9] hover:bg-[#E9F3EE]'
                          }`}
                        >
                          -
                        </button>
                        <span className="w-12 text-center font-uwind-mono font-semibold">
                          {pomodoroConfig.shortBreakMinutes}m
                        </span>
                        <button
                          type="button"
                          aria-label="Tambah durasi break"
                          onClick={() =>
                            handleUpdatePomodoroConfig({
                              shortBreakMinutes: Math.min(15, pomodoroConfig.shortBreakMinutes + 1),
                            })
                          }
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border font-bold ${
                            dark
                              ? 'border-[#2B433E] bg-[#142320] hover:bg-[#223934]'
                              : 'border-[#DCEAE4] bg-[#F7FBF9] hover:bg-[#E9F3EE]'
                          }`}
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span>Long Break</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label="Kurangi durasi long break"
                          onClick={() =>
                            handleUpdatePomodoroConfig({
                              longBreakMinutes: Math.max(5, pomodoroConfig.longBreakMinutes - 5),
                            })
                          }
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border font-bold ${
                            dark
                              ? 'border-[#2B433E] bg-[#142320] hover:bg-[#223934]'
                              : 'border-[#DCEAE4] bg-[#F7FBF9] hover:bg-[#E9F3EE]'
                          }`}
                        >
                          -
                        </button>
                        <span className="w-12 text-center font-uwind-mono font-semibold">
                          {pomodoroConfig.longBreakMinutes}m
                        </span>
                        <button
                          type="button"
                          aria-label="Tambah durasi long break"
                          onClick={() =>
                            handleUpdatePomodoroConfig({
                              longBreakMinutes: Math.min(30, pomodoroConfig.longBreakMinutes + 5),
                            })
                          }
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border font-bold ${
                            dark
                              ? 'border-[#2B433E] bg-[#142320] hover:bg-[#223934]'
                              : 'border-[#DCEAE4] bg-[#F7FBF9] hover:bg-[#E9F3EE]'
                          }`}
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span>Long Break tiap</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label="Kurangi jumlah blok sebelum long break"
                          onClick={() =>
                            handleUpdatePomodoroConfig({
                              sessionsBeforeLongBreak: Math.max(
                                2,
                                pomodoroConfig.sessionsBeforeLongBreak - 1,
                              ),
                            })
                          }
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border font-bold ${
                            dark
                              ? 'border-[#2B433E] bg-[#142320] hover:bg-[#223934]'
                              : 'border-[#DCEAE4] bg-[#F7FBF9] hover:bg-[#E9F3EE]'
                          }`}
                        >
                          -
                        </button>
                        <span className="w-12 text-center font-uwind-mono font-semibold">
                          {pomodoroConfig.sessionsBeforeLongBreak}x
                        </span>
                        <button
                          type="button"
                          aria-label="Tambah jumlah blok sebelum long break"
                          onClick={() =>
                            handleUpdatePomodoroConfig({
                              sessionsBeforeLongBreak: Math.min(
                                6,
                                pomodoroConfig.sessionsBeforeLongBreak + 1,
                              ),
                            })
                          }
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border font-bold ${
                            dark
                              ? 'border-[#2B433E] bg-[#142320] hover:bg-[#223934]'
                              : 'border-[#DCEAE4] bg-[#F7FBF9] hover:bg-[#E9F3EE]'
                          }`}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  <div
                    className={`mt-3.5 space-y-2.5 border-t pt-3 text-[12px] ${
                      dark ? 'border-[#263C37]' : 'border-[#E6F0EC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>Auto-mulai long break</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={pomodoroConfig.autoStartBreak}
                        onClick={() =>
                          handleUpdatePomodoroConfig({
                            autoStartBreak: !pomodoroConfig.autoStartBreak,
                          })
                        }
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          pomodoroConfig.autoStartBreak
                            ? 'bg-[#7AB399]'
                            : dark
                              ? 'bg-[#29423D]'
                              : 'bg-[#D0E0DA]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                            pomodoroConfig.autoStartBreak ? 'translate-x-[18px]' : 'translate-x-[3px]'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span>Auto-mulai fokus setelah break</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={pomodoroConfig.autoStartNextFocus}
                        onClick={() =>
                          handleUpdatePomodoroConfig({
                            autoStartNextFocus: !pomodoroConfig.autoStartNextFocus,
                          })
                        }
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          pomodoroConfig.autoStartNextFocus
                            ? 'bg-[#7AB399]'
                            : dark
                              ? 'bg-[#29423D]'
                              : 'bg-[#D0E0DA]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                            pomodoroConfig.autoStartNextFocus
                              ? 'translate-x-[18px]'
                              : 'translate-x-[3px]'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div
              role="group"
              aria-label="Tema Ruang Fokus"
              className={`inline-flex h-11 items-center gap-1 rounded-full border p-1 ${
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
                className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 ${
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
                className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 ${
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

        <main className="relative z-10 my-auto flex w-full shrink-0 flex-col items-center justify-center py-[clamp(4px,calc(var(--uwind-viewport-h)*0.012),12px)]">
          <div
            className="uwind-focus-stage-in flex flex-col items-center"
            style={{ animationDelay: '90ms' }}
          >
            <h1
              className={`text-[24px] font-semibold leading-tight tracking-[-0.02em] sm:text-[30px] ${
                dark ? 'text-[#EDF4F2]' : 'text-[#111817]'
              }`}
            >
              {getPhaseHeading(phase)}
            </h1>

            <div
              ref={taskMenuRef}
              className="relative mt-[clamp(6px,calc(var(--uwind-viewport-h)*0.012),10px)] flex justify-center"
            >
              <button
                type="button"
                aria-expanded={taskMenuOpen}
                aria-haspopup="listbox"
                onClick={() => setTaskMenuOpen((prev) => !prev)}
                className={`inline-flex min-h-[36px] max-w-[min(360px,calc(100vw-40px))] items-center gap-2 rounded-full border px-4 py-1.5 text-[12.5px] font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 ${
                  dark
                    ? 'border-[#273E39] bg-[#1B2E2A]/90 text-[#B8D0C8] hover:bg-[#223934] hover:text-[#EDF4F2]'
                    : 'border-[#E4EEEA] bg-[#F3F8F6] text-[#4C625C] hover:bg-[#EAF3EF] hover:text-[#111817]'
                }`}
              >
                <span className="truncate">
                  {activeTask
                    ? `${activeTask.title} · Tugas ${displayTaskNumber} / ${orderedTasks.length}`
                    : allTasksDone
                      ? `Semua ${orderedTasks.length} tugas selesai`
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
                      const isDone = task.status === 'done';
                      return (
                        <button
                          key={task.id}
                          type="button"
                          role="option"
                          disabled={isDone}
                          aria-selected={isSelected}
                          aria-disabled={isDone}
                          onClick={() => handleSelectTask(task.id)}
                          className={`flex items-center justify-between gap-2.5 rounded-[12px] px-3 py-2.5 text-left transition-colors disabled:cursor-default disabled:opacity-65 ${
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
                                isDone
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
                              {isDone ? '✓' : idx + 1}
                            </span>
                            <span
                              className={`truncate text-[13px] font-medium ${
                                isDone ? 'line-through opacity-75' : ''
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
                            {isDone ? 'Selesai' : formatCompactDuration(task.estimated_minutes)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {allTasksDone && (
                  <div
                    className={`mt-1.5 border-t pt-1.5 ${
                      dark ? 'border-[#28403B]' : 'border-[#E6F0EC]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setTaskMenuOpen(false);
                        handleEndFocusSession('/fokus');
                      }}
                      className={`flex w-full items-center justify-between rounded-[12px] px-3 py-2 text-[12.5px] font-semibold transition-colors ${
                        dark
                          ? 'bg-[#243E38] text-[#93D1B6] hover:bg-[#2B4942]'
                          : 'bg-[#E9F4EF] text-[#1F4A40] hover:bg-[#DCECE5]'
                      }`}
                    >
                      <span>Semua tugas selesai · Akhiri Sesi</span>
                      <span aria-hidden="true">→</span>
                    </button>
                  </div>
                )}
                </div>
              )}
            </div>
          </div>

          <div
            className="uwind-dial-bloom mt-[clamp(12px,calc(var(--uwind-viewport-h)*0.024),22px)]"
            style={{ animationDelay: '130ms' }}
          >
            <FocusDial
              dark={dark}
              phase={phase}
              totalSeconds={totalSeconds}
              remainingSeconds={remainingSeconds}
              running={running}
              allowDragWhileRunning={canUseDevTimerTools && devLiveEdit}
              showDrinkReminder={showDrinkReminder}
              minMinutes={dialBounds.min}
              maxMinutes={dialBounds.max}
              onChangeDurationMinutes={handleSetDurationMinutes}
            />
          </div>

          <div
            className="uwind-focus-stage-in mt-[clamp(22px,calc(var(--uwind-viewport-h)*0.036),36px)] w-full"
            style={{ animationDelay: '210ms' }}
          >
            <div
              className={
                notesOpen || audioPillFloating
                  ? 'flex flex-wrap items-center justify-center gap-3.5 sm:gap-5'
                  : 'flex flex-col items-center gap-3.5 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-4'
              }
            >
              {!notesOpen && !audioPillFloating && <div className="hidden md:block" />}

              <div className="flex items-center justify-center">
                {isCleanIdle ? (
                  allTasksDone ? (
                    <div
                      key="controls-all-done"
                      className="uwind-timer-swap flex flex-wrap items-center justify-center gap-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => handleEndFocusSession('/fokus')}
                        className={`inline-flex h-11 min-w-[144px] items-center justify-center gap-2 rounded-full px-6 text-[14px] font-semibold transition-all duration-200 hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 sm:h-[48px] ${
                          dark
                            ? 'bg-[#7AB399] text-[#0E1E1A] hover:bg-[#8BC2A9]'
                            : 'bg-[#356059] text-white hover:bg-[#2B504A]'
                        }`}
                      >
                        <span>Akhiri Sesi</span>
                      </button>
                      <button
                        type="button"
                        onClick={startOrToggleTimer}
                        className={`inline-flex h-11 items-center justify-center gap-2 rounded-full border px-5 text-[13.5px] font-semibold transition-all duration-200 hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 sm:h-[48px] ${
                          dark
                            ? 'border-[#2F4B44] bg-[#1C2F2B] text-[#DCECE6] hover:bg-[#243B36]'
                            : 'border-[#DCEAE4] bg-white text-[#2F443F] hover:bg-[#F3F8F6]'
                        }`}
                      >
                        <span>Mode Bebas</span>
                        <svg width="11" height="12" viewBox="0 0 12 14" fill="none" aria-hidden="true">
                          <path d="M2 1.5L10.8 7L2 12.5V1.5Z" fill="currentColor" />
                        </svg>
                      </button>
                    </div>
                  ) : (
                    <button
                      key="controls-idle"
                      type="button"
                      onClick={startOrToggleTimer}
                      className={`uwind-timer-swap inline-flex h-11 min-w-[144px] items-center justify-center gap-2.5 rounded-full border px-8 text-[14.5px] font-semibold transition-all duration-200 hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 sm:h-[48px] ${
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
                  )
                ) : (
                  <div
                    key="controls-active"
                    className="uwind-timer-swap flex items-center justify-center gap-3.5"
                  >
                    <button
                      type="button"
                      aria-label="Reset timer"
                      onClick={handleResetTimer}
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-all active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 ${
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
                      onClick={startOrToggleTimer}
                      className={`inline-flex h-11 min-w-[144px] items-center justify-center gap-2.5 rounded-full border px-8 text-[14.5px] font-semibold transition-all duration-200 hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 sm:h-[48px] ${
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
                      title={
                        phase === 'focus'
                          ? 'Selesaikan tugas aktif'
                          : allTasksDone
                            ? 'Akhiri sesi fokus'
                            : 'Lewati break dan lanjut fokus'
                      }
                      aria-label={
                        phase === 'focus'
                          ? 'Selesaikan tugas aktif'
                          : allTasksDone
                            ? 'Akhiri sesi fokus'
                            : 'Lewati break dan lanjut fokus'
                      }
                      onClick={() => void handleCompleteActiveTask()}
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-all active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 disabled:opacity-50 ${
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

              <div
                className={
                  audioPillFloating
                    ? 'contents'
                    : notesOpen
                      ? 'flex justify-center'
                      : 'flex justify-center md:justify-end'
                }
              >
                <AmbientAudioPill
                  dark={dark}
                  audioPrefs={audioPrefs}
                  audioPlaying={audioPlaying}
                  onTogglePlay={handleToggleAudioPlay}
                  onStepPreset={handleStepAudioPreset}
                  onUpdateAudioPrefs={handleUpdateAudioPrefs}
                  onFloatingChange={setAudioPillFloating}
                />
              </div>
            </div>

            {isCleanIdle ? (
              <div className="mt-3 flex h-9 items-center justify-center gap-2">
                {DURATION_PRESETS.map((mins) => {
                  const selected = activeMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => handleSetDurationMinutes(mins)}
                      className={`inline-flex h-9 items-center justify-center rounded-full px-3.5 text-[12px] font-medium transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 ${
                        selected
                          ? dark
                            ? 'bg-[#223934] text-[#EDF4F2]'
                            : 'bg-[#E5F1EC] font-semibold text-[#193B33]'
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
            ) : schedule.length > 0 ? (
              <div
                aria-label={`Progress siklus Pomodoro ${segmentIndex + 1} dari ${schedule.length}`}
                className="mt-3 flex h-9 items-center justify-center gap-2"
              >
                <div className="flex items-center gap-1.5">
                  {schedule.map((seg, idx) => {
                    const isDone = idx < segmentIndex;
                    const isCurrent = idx === segmentIndex;
                    return (
                      <span
                        key={`${seg.phase}-${idx}`}
                        title={`${getPhaseHeading(seg.phase)} (${seg.minutes}m)`}
                        className={`inline-block h-2 rounded-full transition-all duration-200 ${
                          isCurrent
                            ? seg.phase === 'focus'
                              ? dark
                                ? 'w-5 bg-[#7AB399]'
                                : 'w-5 bg-[#356059]'
                              : seg.phase === 'short_break'
                                ? 'w-5 bg-[#6AC3DC]'
                                : 'w-5 bg-[#A497F3]'
                            : isDone
                              ? dark
                                ? 'w-2 bg-[#568773]'
                                : 'w-2 bg-[#7AB399]'
                              : dark
                                ? 'w-2 bg-[#273E39]'
                                : 'w-2 bg-[#D6E6DF]'
                        }`}
                      />
                    );
                  })}
                </div>
                <span
                  className={`font-uwind-mono text-[11px] font-medium tabular-nums ${
                    dark ? 'text-[#87A59D]' : 'text-[#5C746E]'
                  }`}
                >
                  Blok {segmentIndex + 1}/{schedule.length}
                </span>
                <span aria-hidden="true" className={dark ? 'text-[#39554E]' : 'text-[#C6DBD3]'}>
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => handleEndFocusSession('/fokus')}
                  className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 ${
                    dark
                      ? 'text-[#9ED3BA] hover:bg-[#1E332E] hover:text-[#B9E5D0]'
                      : 'text-[#356059] hover:bg-[#EAF3EF] hover:text-[#1D3E38]'
                  }`}
                >
                  Akhiri Sesi
                </button>
              </div>
            ) : (
              <div className="mt-3 flex h-9 items-center justify-center">
                <button
                  type="button"
                  onClick={() => handleEndFocusSession('/fokus')}
                  className={`rounded-full border px-3.5 py-1 text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7AB399]/70 ${
                    dark
                      ? 'border-[#28403B] bg-[#192A27]/80 text-[#A7CEBE] hover:bg-[#223934] hover:text-[#EDF4F2]'
                      : 'border-[#DCEAE4] bg-white/80 text-[#356059] hover:bg-[#EAF3EF] hover:text-[#172C27]'
                  }`}
                >
                  Akhiri Sesi Fokus
                </button>
              </div>
            )}
          </div>
        </main>
        <div aria-hidden="true" className="hidden h-2 shrink-0 lg:block" />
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
          pomodoroEnabled={pomodoroConfig.enabled}
          breakType={overlayBreakType}
          breakMinutes={overlayBreakMinutes}
          sessionMinutes={activeMinutes}
          taskIndex={displayTaskNumber}
          totalTasks={orderedTasks.length > 0 ? orderedTasks.length : mainCount}
          allTasksDone={allTasksDone}
          stretchDue={stretchDue}
          focusMinutesSinceStretch={focusMinutesSinceStretch}
          stretchIntervalMinutes={stretchIntervalMinutes}
          onPlayChime={() => audioEngineRef.current?.playChime(audioPrefs.bellVolume, 'gentle')}
          onRecordRehat={handleRecordRehatFromOverlay}
          onStartBreakTimer={handleStartBreakFromOverlay}
          onContinueNextSession={handleContinueNextFocusFromOverlay}
          onFinishSession={() => handleEndFocusSession('/fokus')}
        />
      )}

      {showSessionComplete && (
        <SessionCompleteOverlay
          dark={dark}
          completedCount={completedTaskCount}
          totalCount={orderedTasks.length}
          lastCompletedTitle={lastCompletedTitle}
          totalFocusMinutesToday={totalFocusMinutesToday}
          onFinishToPlan={() => handleEndFocusSession('/fokus')}
          onGoTutupHari={() => handleEndFocusSession('/tutup-hari')}
          onStayFreeMode={() => {
            setShowSessionComplete(false);
            setActiveTaskId(null);
          }}
        />
      )}

      {canUseDevTimerTools && (
        <div
          ref={devMenuRef}
          className="fixed bottom-4 left-4 z-[65] flex flex-col items-start gap-2 font-manrope"
        >
          {devPanelOpen && (
            <section
              role="dialog"
              aria-label="Kontrol Dev Timer"
              className="w-[min(320px,calc(100vw-32px))] rounded-[16px] border border-[#2A3B38] bg-[#162220] p-3.5 text-white shadow-[0_20px_50px_rgba(11,19,18,0.42)]"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/12 pb-2.5">
                <div>
                  <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#E5B35C]">
                    DEV TIMER · {getPhaseHeading(phase).toUpperCase()}
                  </p>
                  <p className="mt-0.5 font-uwind-mono text-[12px] text-[#C8DAD4]">
                    Sisa: {formatTabCountdown(remainingSeconds)} {running ? '(Jalan)' : '(Diam)'}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Tutup panel dev timer"
                  onClick={() => setDevPanelOpen(false)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-white/15 bg-white/8 text-[15px] text-white/80 hover:bg-white/15"
                >
                  &times;
                </button>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 text-[12px]">
                <span className="text-[#DCE8E4]">Ubah di dial saat timer jalan</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={devLiveEdit}
                  onClick={() => setDevLiveEdit((prev) => !prev)}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    devLiveEdit ? 'bg-[#E5B35C]' : 'bg-[#2A3D39]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-[#162220] transition-transform ${
                      devLiveEdit ? 'translate-x-[18px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-4 gap-1.5">
                {[
                  { label: '-5m', delta: -300 },
                  { label: '-1m', delta: -60 },
                  { label: '+1m', delta: 60 },
                  { label: '+5m', delta: 300 },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleDevAdjustSeconds(item.delta)}
                    className="inline-flex h-8 items-center justify-center rounded-[8px] border border-white/12 bg-white/6 font-uwind-mono text-[11.5px] font-semibold text-white transition-colors hover:bg-white/14"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleDevSetSecondsLeft(5)}
                  className="inline-flex h-9 items-center justify-center rounded-[8px] border border-white/15 bg-white/8 px-2 text-[11.5px] font-semibold text-[#EDF4F2] transition-colors hover:bg-white/15"
                >
                  Sisa 5d
                </button>
                <button
                  type="button"
                  onClick={handleDevPreviewDrinkReminder}
                  className="inline-flex h-9 items-center justify-center rounded-[8px] border border-[#6AC3DC]/35 bg-[#19333C] px-2 text-[11.5px] font-semibold text-[#B9ECFA] transition-colors hover:bg-[#21424E]"
                >
                  Test Minum
                </button>
                <button
                  type="button"
                  onClick={handleDevSkipPhase}
                  className="inline-flex h-9 items-center justify-center rounded-[8px] bg-[#E5B35C] px-2 text-[11.5px] font-bold text-[#1E1608] transition-colors hover:bg-[#DDA84C]"
                >
                  Skip Fase ⏭
                </button>
              </div>
            </section>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-expanded={devPanelOpen}
              onClick={() => setDevPanelOpen((prev) => !prev)}
              className="inline-flex h-10 items-center gap-2 rounded-[12px] border border-[#2A3B38] bg-[#162220] px-3 text-[12px] font-bold text-white shadow-[0_12px_28px_rgba(15,23,22,0.28)] transition-colors hover:bg-[#1F302D]"
            >
              <span
                className={`h-2 w-2 rounded-full ${devLiveEdit ? 'bg-[#E5B35C]' : 'bg-[#8FB387]'}`}
              />
              <span>Dev Timer</span>
            </button>

            <button
              type="button"
              onClick={handleDevSkipPhase}
              title="Langsung selesaikan fase saat ini"
              className="inline-flex h-10 items-center gap-1 rounded-[12px] border border-[#E5B35C]/45 bg-[#24312D] px-3 text-[12px] font-bold text-[#F5D38E] shadow-[0_12px_28px_rgba(15,23,22,0.28)] transition-colors hover:bg-[#2F403B]"
            >
              <span>Skip</span>
              <span aria-hidden="true">⏭</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
