import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FirstDayWelcomeView } from '../components/dashboard/FirstDayWelcomeView';
import { FokusPlanView } from '../components/dashboard/FokusPlanView';
import { HomeCurhatView, type HomeComposerMode } from '../components/dashboard/HomeCurhatView';
import { type ClarificationTurn } from '../components/dashboard/PikoClarificationPanel';
import { PikoSortingClarifyPanel } from '../components/dashboard/PikoSortingClarifyModal';
import { PlanSortingView } from '../components/dashboard/PlanSortingView';
import type { AppNavId } from '../components/nav';
import { useAuth } from '../context/AuthContext';
import { useAppShell } from '../layouts/AppLayout';
import {
  ApiClientError,
  createManualPlan,
  createManualTask,
  deleteTask,
  generatePlan,
  getPlanByDate,
  reorderPlanTasks,
  updateTask,
} from '../lib/api';
import type { DailyPlan, PlanTask, UpdateTaskPayload } from '../types/api';
import {
  buildClarificationFollowUpDump,
  formatFullIndonesianDate,
  formatShortDate,
  getFirstName,
  getTimeGreeting,
  useTodayIsoDate,
  hasSeenFirstDayWelcome,
  loadCurhatDraft,
  markFirstDayWelcomeSeen,
  normalizeClarifyingPrompts,
  planHasTasks,
  planNeedsBlockingClarification,
  saveCurhatDraft,
  type ClarificationAnswerEntry,
  type DraftManualTask,
} from '../utils/dashboardUtils';
import { getTimezoneShortLabel } from '../utils/onboardingUtils';
import { saveTodayIncompleteCount } from '../utils/timerStorage';

type DashboardScreen = 'welcome' | 'home' | 'sorting' | 'fokus';

interface DashboardPageProps {
  initialSection?: 'home' | 'fokus';
}

const DEFAULT_MANUAL_DRAFTS: DraftManualTask[] = [];
const MIN_SORTING_DWELL_MS = 400;
const MIN_SORTING_CLARIFY_DWELL_MS = 350;
const SORTING_FINISH_BEAT_MS = 180;

function planHasClarificationQuestions(targetPlan: DailyPlan): boolean {
  return (
    (targetPlan.ai_status === 'needs_clarification' || targetPlan.ai_status === 'no_tasks') &&
    normalizeClarifyingPrompts(targetPlan).length > 0
  );
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function DashboardPage({ initialSection = 'home' }: DashboardPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, onboardingProfile } = useAuth();
  const { setShellConfig, showNotice, historyRevision } = useAppShell();

  const timezone = onboardingProfile?.timezone || user?.timezone || 'Asia/Jakarta';
  const todayIso = useTodayIsoDate(timezone);

  const [loadingPlan, setLoadingPlan] = useState(true);
  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [screen, setScreen] = useState<DashboardScreen>(
    initialSection === 'fokus' ? 'fokus' : 'home',
  );
  const [composerMode, setComposerMode] = useState<HomeComposerMode>('curhat');
  const [curhatText, setCurhatText] = useState<string>(() => loadCurhatDraft(todayIso));
  const [manualDrafts, setManualDrafts] = useState<DraftManualTask[]>(DEFAULT_MANUAL_DRAFTS);
  const [submittingManual, setSubmittingManual] = useState(false);
  const [submittingClarification, setSubmittingClarification] = useState(false);
  const [clarificationPlan, setClarificationPlan] = useState<DailyPlan | null>(null);
  const [clarificationTurns, setClarificationTurns] = useState<ClarificationTurn[]>([]);
  const [clarificationContext, setClarificationContext] = useState<string>('');
  const [mutatingTaskId, setMutatingTaskId] = useState<string | null>(null);
  const [addingSideTask, setAddingSideTask] = useState(false);
  const [sortingPhase, setSortingPhase] = useState<'running' | 'paused' | 'finishing'>('running');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const loadedOnceRef = useRef(false);
  const planRef = useRef<DailyPlan | null>(plan);
  planRef.current = plan;
  const searchParamsRef = useRef(searchParams);
  searchParamsRef.current = searchParams;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function paceSortingFinish(startedAt: number): Promise<boolean> {
    const elapsed = Date.now() - startedAt;
    if (elapsed < MIN_SORTING_DWELL_MS) {
      await sleepMs(MIN_SORTING_DWELL_MS - elapsed);
      if (!mountedRef.current) return false;
    }
    setSortingPhase('finishing');
    await sleepMs(SORTING_FINISH_BEAT_MS);
    return mountedRef.current;
  }

  useEffect(() => {
    let active = true;

    async function loadTodayPlan() {
      setLoadingPlan(true);
      setErrorMessage(null);
      const forcedView = searchParamsRef.current.get('view');

      try {
        const res = await getPlanByDate(todayIso);
        if (!active) return;
        const loadedPlan = res.data.plan;
        setPlan(loadedPlan);

        const needsBlocking = planNeedsBlockingClarification(loadedPlan);
        if (needsBlocking) {
          const savedDraft = loadCurhatDraft(todayIso).trim();
          setClarificationPlan(loadedPlan);
          setClarificationContext(savedDraft);
          setClarificationTurns(
            savedDraft
              ? [
                  {
                    id: `loaded-${loadedPlan.id}`,
                    userText: savedDraft,
                    pikoSummary: loadedPlan.ai_summary ?? '',
                    prompts: normalizeClarifyingPrompts(loadedPlan),
                  },
                ]
              : [],
          );
        } else {
          setClarificationPlan(null);
          setClarificationTurns([]);
        }

        if (forcedView === 'welcome') {
          setScreen('welcome');
        } else if (forcedView === 'curhat') {
          setComposerMode('curhat');
          setScreen('home');
        } else if (forcedView === 'manual') {
          setComposerMode('manual');
          setScreen('home');
        } else if (forcedView === 'sorting') {
          setScreen('sorting');
        } else if (forcedView === 'fokus' && planHasTasks(loadedPlan)) {
          setScreen('fokus');
        } else if (needsBlocking) {
          setComposerMode('curhat');
          setScreen('home');
        } else {
          setScreen('fokus');
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 404) {
          setPlan(null);
          if (forcedView === 'curhat') {
            setComposerMode('curhat');
            setScreen('home');
          } else if (forcedView === 'manual') {
            setComposerMode('manual');
            setScreen('home');
          } else if (forcedView === 'sorting') {
            setScreen('sorting');
          } else if (forcedView === 'welcome') {
            setScreen('welcome');
          } else if (initialSection === 'fokus') {
            setComposerMode('curhat');
            setScreen('home');
            showNotice('Belum ada daftar tugas hari ini. Curhat ke Piko atau susun manual dulu ya.');
          } else if (hasSeenFirstDayWelcome()) {
            setScreen('home');
          } else {
            setScreen('welcome');
          }
        } else {
          setPlan(null);
          setScreen('home');
        }
      } finally {
        if (active) {
          loadedOnceRef.current = true;
          setLoadingPlan(false);
        }
      }
    }

    void loadTodayPlan();
    return () => {
      active = false;
    };
  }, [todayIso, historyRevision]);

  useEffect(() => {
    if (loadingPlan) return;
    if (!plan) {
      saveTodayIncompleteCount(todayIso, 0);
      return;
    }
    const incomplete = [...plan.main_tasks, ...plan.side_tasks].filter(
      (t) => t.status !== 'done',
    ).length;
    saveTodayIncompleteCount(todayIso, incomplete);
  }, [loadingPlan, plan, todayIso]);

  useEffect(() => {
    if (!loadedOnceRef.current) return;
    const forcedView = searchParams.get('view');
    const currentPlan = planRef.current;
    if (forcedView === 'welcome') {
      setScreen('welcome');
    } else if (forcedView === 'curhat') {
      setComposerMode('curhat');
      setScreen('home');
    } else if (forcedView === 'manual') {
      setComposerMode('manual');
      setScreen('home');
    } else if (forcedView === 'sorting') {
      setScreen('sorting');
    } else if (forcedView === 'fokus' && planHasTasks(currentPlan)) {
      setScreen('fokus');
    } else if (!forcedView && initialSection === 'fokus' && planHasTasks(currentPlan)) {
      setScreen('fokus');
    }
  }, [searchParams, initialSection]);

  function handleCurhatChange(text: string) {
    setCurhatText(text);
    setErrorMessage(null);
    saveCurhatDraft(todayIso, text);
  }

  function handleStartFromWelcome(initialText?: string) {
    markFirstDayWelcomeSeen();
    if (initialText) {
      handleCurhatChange(initialText);
    }
    setComposerMode('curhat');
    setScreen('home');
  }

  async function handleSubmitCurhat() {
    const cleaned = curhatText.trim();
    if (cleaned.length < 5) {
      setErrorMessage('Ceritakan minimal beberapa kata dulu supaya Piko bisa memilah prioritasmu.');
      return;
    }

    const payloadDump = cleaned;
    const startedAt = Date.now();

    setErrorMessage(null);
    setSortingPhase('running');
    setScreen('sorting');
    markFirstDayWelcomeSeen();

    try {
      const res = await generatePlan({
        plan_date: todayIso,
        raw_dump: payloadDump.slice(0, 4000),
        force_regenerate: Boolean(plan),
      });
      const nextPlan = res.data.plan;
      setPlan(nextPlan);
      setClarificationContext(payloadDump.slice(0, 4000));

      if (planHasClarificationQuestions(nextPlan)) {
        const elapsed = Date.now() - startedAt;
        if (elapsed < MIN_SORTING_CLARIFY_DWELL_MS) {
          await sleepMs(MIN_SORTING_CLARIFY_DWELL_MS - elapsed);
          if (!mountedRef.current) return;
        }
        setClarificationPlan(nextPlan);
        setClarificationTurns([
          {
            id: `turn-${Date.now()}`,
            userText: cleaned,
            pikoSummary: nextPlan.ai_summary ?? '',
            prompts: normalizeClarifyingPrompts(nextPlan),
          },
        ]);
        setSortingPhase('paused');
        return;
      }

      const stillMounted = await paceSortingFinish(startedAt);
      if (!stillMounted) return;
      setSortingPhase('running');

      if (planHasTasks(nextPlan)) {
        setClarificationPlan(null);
        setClarificationTurns([]);
        saveCurhatDraft(todayIso, '');
        setScreen('fokus');
      } else {
        setClarificationPlan(nextPlan);
        setClarificationTurns([
          {
            id: `turn-${Date.now()}`,
            userText: cleaned,
            pikoSummary: nextPlan.ai_summary ?? '',
            prompts: normalizeClarifyingPrompts(nextPlan),
          },
        ]);
        setComposerMode('curhat');
        setScreen('home');
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setSortingPhase('running');
      setScreen('home');
      if (err instanceof ApiClientError) {
        if (err.code === 'ONBOARDING_REQUIRED') {
          setErrorMessage('Atur jadwal kerja & istirahatmu dulu di Onboarding sebelum Piko menyusun plan AI.');
        } else {
          setErrorMessage(err.message);
        }
      } else {
        setErrorMessage('Gagal terhubung ke server AI. Coba lagi sebentar ya.');
      }
    }
  }

  async function handleReplyClarification(
    answers: ClarificationAnswerEntry[],
    source: 'blocking' | 'sorting',
  ) {
    if (answers.length === 0 || submittingClarification) return;
    const baseContext = clarificationContext.trim() || curhatText.trim();
    const combinedDump = buildClarificationFollowUpDump(baseContext, answers);
    const replySummary = answers
      .map((item) => item.answer.trim())
      .filter((item) => item.length > 0)
      .join(' · ');

    setErrorMessage(null);
    setSubmittingClarification(true);
    const startedAt = Date.now();
    setSortingPhase('running');
    setScreen('sorting');
    if (source === 'sorting') {
      setClarificationPlan(null);
    }

    try {
      const res = await generatePlan({
        plan_date: todayIso,
        raw_dump: combinedDump,
        force_regenerate: true,
      });
      if (!mountedRef.current) return;

      const nextPlan = res.data.plan;
      setPlan(nextPlan);
      setClarificationContext(combinedDump);

      if (planHasClarificationQuestions(nextPlan)) {
        const elapsed = Date.now() - startedAt;
        if (elapsed < 750) {
          await sleepMs(750 - elapsed);
          if (!mountedRef.current) return;
        }
        setClarificationPlan(nextPlan);
        setClarificationTurns((prev) => [
          ...prev,
          {
            id: `turn-${Date.now()}`,
            userText: replySummary,
            pikoSummary: nextPlan.ai_summary ?? '',
            prompts: normalizeClarifyingPrompts(nextPlan),
          },
        ]);
        setSortingPhase('paused');
        return;
      }

      const stillMounted = await paceSortingFinish(startedAt);
      if (!stillMounted) return;
      setSortingPhase('running');

      if (planHasTasks(nextPlan)) {
        setClarificationPlan(null);
        setClarificationTurns([]);
        setCurhatText('');
        saveCurhatDraft(todayIso, '');
        setScreen('fokus');
      } else {
        setClarificationPlan(nextPlan);
        setClarificationTurns((prev) => [
          ...prev,
          {
            id: `turn-${Date.now()}`,
            userText: replySummary,
            pikoSummary: nextPlan.ai_summary ?? '',
            prompts: normalizeClarifyingPrompts(nextPlan),
          },
        ]);
        setComposerMode('curhat');
        setScreen('home');
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setSortingPhase('running');
      setScreen('home');
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Gagal mengirim jawaban ke Piko. Coba lagi sebentar ya.');
      }
    } finally {
      setSubmittingClarification(false);
    }
  }

  function handleAcceptTentativePlanFromSorting() {
    if (!clarificationPlan || !planHasTasks(clarificationPlan)) return;
    setPlan(clarificationPlan);
    setClarificationPlan(null);
    setClarificationTurns([]);
    setCurhatText('');
    saveCurhatDraft(todayIso, '');
    setSortingPhase('running');
    setScreen('fokus');
  }

  function handleResetClarification() {
    setClarificationPlan(null);
    setClarificationTurns([]);
    setClarificationContext('');
    setErrorMessage(null);
  }

  async function handleSubmitManualPlan(openFokusImmediately: boolean) {
    if (manualDrafts.length === 0 || submittingManual) return;
    setErrorMessage(null);
    setSubmittingManual(true);
    markFirstDayWelcomeSeen();

    try {
      const res = await createManualPlan({
        plan_date: todayIso,
        force_regenerate: true,
        tasks: manualDrafts.map((t) => ({
          title: t.title,
          task_type: t.task_type,
          mental_load: t.mental_load,
          estimated_minutes: t.estimated_minutes,
        })),
      });
      setPlan(res.data.plan);
      setClarificationPlan(null);
      setClarificationTurns([]);
      setManualDrafts([]);
      if (openFokusImmediately) {
        setScreen('fokus');
      } else {
        showNotice('Plan harian tersimpan! Klik Buka Menu Fokus kapan saja untuk mulai.');
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Gagal menyimpan plan manual. Coba lagi sebentar ya.');
      }
    } finally {
      setSubmittingManual(false);
    }
  }

  async function handleToggleTaskDone(task: PlanTask) {
    if (!plan) return;
    const prevPlan = plan;
    setMutatingTaskId(task.id);
    setErrorMessage(null);
    const nextStatus = task.status === 'done' ? 'todo' : 'done';
    setPlan((curr) =>
      curr
        ? {
            ...curr,
            main_tasks: curr.main_tasks.map((t) =>
              t.id === task.id ? { ...t, status: nextStatus } : t,
            ),
            side_tasks: curr.side_tasks.map((t) =>
              t.id === task.id ? { ...t, status: nextStatus } : t,
            ),
          }
        : curr,
    );

    try {
      const res = await updateTask(task.id, { status: nextStatus });
      setPlan((curr) => {
        if (!curr) return curr;
        return {
          ...curr,
          capacity: res.data.capacity,
          main_tasks: curr.main_tasks.map((t) => (t.id === task.id ? res.data.task : t)),
          side_tasks: curr.side_tasks.map((t) => (t.id === task.id ? res.data.task : t)),
        };
      });
    } catch (err) {
      setPlan(prevPlan);
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Gagal memperbarui status tugas.',
      );
    } finally {
      setMutatingTaskId(null);
    }
  }

  async function handleUpdateTaskDetails(taskId: string, patch: UpdateTaskPayload) {
    if (!plan) return;
    const prevPlan = plan;
    setMutatingTaskId(taskId);
    setErrorMessage(null);
    setPlan((curr) =>
      curr
        ? {
            ...curr,
            main_tasks: curr.main_tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
            side_tasks: curr.side_tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
          }
        : curr,
    );

    try {
      const res = await updateTask(taskId, patch);
      setPlan((curr) => {
        if (!curr) return curr;
        return {
          ...curr,
          capacity: res.data.capacity,
          main_tasks: curr.main_tasks.map((t) => (t.id === taskId ? res.data.task : t)),
          side_tasks: curr.side_tasks.map((t) => (t.id === taskId ? res.data.task : t)),
        };
      });
    } catch (err) {
      setPlan(prevPlan);
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Gagal memperbarui detail tugas.',
      );
    } finally {
      setMutatingTaskId(null);
    }
  }

  async function handleReorderMainTasks(orderedTaskIds: string[]) {
    if (!plan || orderedTaskIds.length < 2) return;
    const previousMain = plan.main_tasks;
    const byId = new Map(previousMain.map((t) => [t.id, t]));
    const optimisticMain = orderedTaskIds
      .map((id) => byId.get(id))
      .filter((item): item is PlanTask => Boolean(item))
      .map((item, idx) => ({ ...item, priority_rank: idx + 1 }));

    if (optimisticMain.length === previousMain.length) {
      setPlan((prev) => (prev ? { ...prev, main_tasks: optimisticMain } : prev));
    }
    setErrorMessage(null);

    try {
      const res = await reorderPlanTasks(plan.id, {
        task_type: 'main',
        ordered_task_ids: orderedTaskIds,
      });
      setPlan(res.data.plan);
    } catch (err) {
      setPlan((prev) => (prev ? { ...prev, main_tasks: previousMain } : prev));
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Gagal menyimpan urutan tugas.',
      );
    }
  }

  async function handleAddSideTask(title: string) {
    if (!plan) return;
    const prevPlan = plan;
    const tempId = `temp-side-${Date.now()}`;
    const optimisticTask: PlanTask = {
      id: tempId,
      plan_id: plan.id,
      source: 'manual',
      title,
      task_type: 'side',
      priority_score: 0,
      priority_rank: plan.side_tasks.length + 1,
      mental_load: 2,
      mental_load_label: 'Ringan',
      estimated_minutes: 15,
      factors: null,
      time_hint: { fixed_start: null, deadline: null },
      outside_work_hours: false,
      scheduled_start: null,
      scheduled_end: null,
      source_quote: null,
      ai_confidence: null,
      overrides: { mental_load: false, estimated_minutes: false, task_type: false },
      status: 'todo',
      completed_at: null,
    };
    setAddingSideTask(true);
    setErrorMessage(null);
    setPlan((curr) =>
      curr ? { ...curr, side_tasks: [...curr.side_tasks, optimisticTask] } : curr,
    );

    try {
      const res = await createManualTask(plan.id, {
        title,
        task_type: 'side',
        mental_load: 2,
        estimated_minutes: 15,
      });
      setPlan((curr) => {
        if (!curr) return curr;
        return {
          ...curr,
          capacity: res.data.capacity,
          side_tasks: curr.side_tasks.map((t) => (t.id === tempId ? res.data.task : t)),
        };
      });
    } catch (err) {
      setPlan(prevPlan);
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Gagal menambah tugas sampingan.',
      );
    } finally {
      setAddingSideTask(false);
    }
  }

  async function handleDeleteTask(taskId: string) {
    if (!plan) return;
    const prevPlan = plan;
    setMutatingTaskId(taskId);
    setErrorMessage(null);
    setPlan((curr) =>
      curr
        ? {
            ...curr,
            main_tasks: curr.main_tasks.filter((t) => t.id !== taskId),
            side_tasks: curr.side_tasks.filter((t) => t.id !== taskId),
          }
        : curr,
    );

    try {
      const res = await deleteTask(taskId);
      setPlan((curr) => (curr ? { ...curr, capacity: res.data.capacity } : curr));
    } catch (err) {
      setPlan(prevPlan);
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Gagal menghapus tugas.');
    } finally {
      setMutatingTaskId(null);
    }
  }

  const handleSelectNav = useCallback(
    (nav: AppNavId) => {
      if (nav === 'home') {
        markFirstDayWelcomeSeen();
        setSortingPhase('running');
        setComposerMode('curhat');
        setScreen('home');
        navigate('/dashboard?view=curhat', { replace: true });
        return;
      }
      if (nav === 'fokus') {
        if (planHasTasks(plan)) {
          setClarificationPlan(null);
          setSortingPhase('running');
          setScreen('fokus');
          navigate('/fokus', { replace: true });
        } else {
          setSortingPhase('running');
          setScreen('home');
          showNotice('Belum ada daftar tugas hari ini. Lengkapi obrolan dengan Piko atau susun manual dulu ya.');
        }
        return;
      }
      if (nav === 'rehat') {
        navigate('/rehat');
        return;
      }
      if (nav === 'kalender') {
        navigate('/kalender');
        return;
      }
      if (nav === 'insight') {
        navigate('/insight');
        return;
      }
      if (nav === 'care') {
        navigate('/care');
        return;
      }
      if (nav === 'tutup-hari') {
        navigate('/tutup-hari');
        return;
      }
    },
    [plan, showNotice, navigate],
  );

  const activeNav: AppNavId =
    screen === 'fokus' || screen === 'sorting' ? 'fokus' : 'home';
  const showTopBar = true;
  const dateLabel = formatFullIndonesianDate(todayIso);

  useEffect(() => {
    setShellConfig({
      activeNav,
      showTopBar,
      dateLabel,
      onSelectNav: handleSelectNav,
    });
  }, [activeNav, showTopBar, dateLabel, handleSelectNav, setShellConfig]);

  useEffect(() => {
    return () => {
      setShellConfig({ onSelectNav: undefined });
    };
  }, [setShellConfig]);

  if (!user) {
    return null;
  }

  const firstName = user.piko_nickname?.trim() || getFirstName(user.nama);
  const tzLabel = getTimezoneShortLabel(timezone);
  const workEndLabel = `${onboardingProfile?.work_end ?? '17:00'} ${tzLabel}`;

  return (
    <>
      {!onboardingProfile?.onboarding_completed && screen !== 'welcome' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E9D7AC] bg-[#FBF2E0] px-4 py-2.5 text-[13px] text-[#6B4812]">
          <span>
            Jadwal kerja &amp; istirahatmu belum diatur. Lengkapi dulu biar Piko bisa menakar kapasitasmu dengan akurat.
          </span>
          <button
            type="button"
            onClick={() => navigate('/onboarding')}
            className="inline-flex h-8 items-center rounded-[9px] bg-[#6B4812] px-3.5 text-[12px] font-semibold text-white hover:opacity-95"
          >
            Atur Sekarang
          </button>
        </div>
      )}

      {loadingPlan ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-[#566562]">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#DCE8E6] border-t-[#356059]" />
          <p className="text-[13.5px]">Memuat ruang fokusmu...</p>
        </div>
      ) : screen === 'welcome' ? (
        <FirstDayWelcomeView
          firstName={firstName}
          onStartCurhat={handleStartFromWelcome}
        />
      ) : screen === 'sorting' ? (
        <PlanSortingView
          shortDate={formatShortDate(todayIso)}
          workEndLabel={workEndLabel}
          phase={sortingPhase}
          sidePanel={
            sortingPhase === 'paused' && clarificationPlan ? (
              <PikoSortingClarifyPanel
                plan={clarificationPlan}
                submitting={submittingClarification}
                onSubmitAnswers={(answers) => void handleReplyClarification(answers, 'sorting')}
                onUseTentativePlan={() => void handleAcceptTentativePlanFromSorting()}
                onCancelToCurhat={() => {
                  setClarificationPlan(null);
                  setSortingPhase('running');
                  setComposerMode('curhat');
                  setScreen('home');
                }}
              />
            ) : undefined
          }
        />
      ) : screen === 'fokus' && plan ? (
        <FokusPlanView
          plan={plan}
          onboardingProfile={onboardingProfile}
          timezone={timezone}
          mutatingTaskId={mutatingTaskId}
          addingSideTask={addingSideTask}
          errorMessage={errorMessage}
          onNewCurhat={() => {
            handleResetClarification();
            setComposerMode('curhat');
            setScreen('home');
          }}
          onStartBotanicalStudio={(taskId) => {
            navigate('/timer', { state: { plan, taskId } });
          }}
          onToggleTaskDone={handleToggleTaskDone}
          onUpdateTask={handleUpdateTaskDetails}
          onReorderMainTasks={handleReorderMainTasks}
          onAddSideTask={handleAddSideTask}
          onDeleteTask={handleDeleteTask}
        />
      ) : (
        <HomeCurhatView
          firstName={firstName}
          greeting={getTimeGreeting(timezone)}
          timezone={timezone}
          mode={composerMode}
          onModeChange={(next) => {
            setErrorMessage(null);
            setComposerMode(next);
          }}
          curhatText={curhatText}
          onCurhatChange={handleCurhatChange}
          manualDrafts={manualDrafts}
          onManualDraftsChange={setManualDrafts}
          activePlan={plan}
          clarificationPlan={clarificationPlan}
          clarificationTurns={clarificationTurns}
          submittingClarification={submittingClarification}
          submittingManual={submittingManual}
          errorMessage={errorMessage}
          onSubmitCurhat={() => void handleSubmitCurhat()}
          onReplyClarification={(answers) => void handleReplyClarification(answers, 'blocking')}
          onResetClarification={handleResetClarification}
          onSubmitManualPlan={(openNow) => void handleSubmitManualPlan(openNow)}
        />
      )}
    </>
  );
}
