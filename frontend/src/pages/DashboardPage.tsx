import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FirstDayWelcomeView } from '../components/dashboard/FirstDayWelcomeView';
import { FokusPlanView } from '../components/dashboard/FokusPlanView';
import { HomeCurhatView, type HomeComposerMode, type MoodChipId } from '../components/dashboard/HomeCurhatView';
import { type ClarificationTurn } from '../components/dashboard/PikoClarificationPanel';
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
  updateTask,
} from '../lib/api';
import type { DailyPlan, PlanTask } from '../types/api';
import {
  buildClarificationFollowUpDump,
  formatFullIndonesianDate,
  formatShortDate,
  getFirstName,
  getTimeGreeting,
  getTodayIsoDate,
  hasSeenFirstDayWelcome,
  loadCurhatDraft,
  loadHydrationCount,
  markFirstDayWelcomeSeen,
  normalizeClarifyingPrompts,
  planHasTasks,
  planNeedsBlockingClarification,
  saveCurhatDraft,
  saveHydrationCount,
  type ClarificationAnswerEntry,
  type DraftManualTask,
} from '../utils/dashboardUtils';
import { getTimezoneShortLabel } from '../utils/onboardingUtils';

type DashboardScreen = 'welcome' | 'home' | 'sorting' | 'fokus';

interface DashboardPageProps {
  initialSection?: 'home' | 'fokus';
}

const DEFAULT_MANUAL_DRAFTS: DraftManualTask[] = [];

export function DashboardPage({ initialSection = 'home' }: DashboardPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, onboardingProfile } = useAuth();
  const { setShellConfig, showNotice, historyRevision } = useAppShell();

  const timezone = onboardingProfile?.timezone || user?.timezone || 'Asia/Jakarta';
  const todayIso = useMemo(() => getTodayIsoDate(timezone), [timezone]);

  const [loadingPlan, setLoadingPlan] = useState(true);
  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [screen, setScreen] = useState<DashboardScreen>(
    initialSection === 'fokus' ? 'fokus' : 'home',
  );
  const [composerMode, setComposerMode] = useState<HomeComposerMode>('curhat');
  const [curhatText, setCurhatText] = useState<string>(() => loadCurhatDraft(todayIso));
  const [selectedMood, setSelectedMood] = useState<MoodChipId>('agak_capek');
  const [manualDrafts, setManualDrafts] = useState<DraftManualTask[]>(DEFAULT_MANUAL_DRAFTS);
  const [hydrationCount, setHydrationCount] = useState<number>(() => loadHydrationCount(todayIso));
  const [submittingManual, setSubmittingManual] = useState(false);
  const [submittingClarification, setSubmittingClarification] = useState(false);
  const [clarificationPlan, setClarificationPlan] = useState<DailyPlan | null>(null);
  const [clarificationTurns, setClarificationTurns] = useState<ClarificationTurn[]>([]);
  const [clarificationContext, setClarificationContext] = useState<string>('');
  const [mutatingTaskId, setMutatingTaskId] = useState<string | null>(null);
  const [addingSideTask, setAddingSideTask] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadTodayPlan() {
      setLoadingPlan(true);
      setErrorMessage(null);
      const forcedView = searchParams.get('view');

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
          setLoadingPlan(false);
        }
      }
    }

    void loadTodayPlan();
    return () => {
      active = false;
    };
  }, [todayIso, searchParams, historyRevision]);

  function handleCurhatChange(text: string) {
    setCurhatText(text);
    setErrorMessage(null);
    saveCurhatDraft(todayIso, text);
  }

  function handleHydrationChange(next: number) {
    setHydrationCount(next);
    saveHydrationCount(todayIso, next);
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

    const moodHint =
      selectedMood === 'agak_capek'
        ? 'Kondisi saat ini: agak capek.'
        : selectedMood === 'kepala_penuh'
          ? 'Kondisi saat ini: kepala terasa penuh.'
          : '';
    const payloadDump = moodHint && !cleaned.includes('Kondisi saat ini:')
      ? `${cleaned}\n\n${moodHint}`
      : cleaned;

    setErrorMessage(null);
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
    source: 'blocking' | 'inline',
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
    if (source === 'blocking') {
      setScreen('sorting');
    }

    try {
      const res = await generatePlan({
        plan_date: todayIso,
        raw_dump: combinedDump,
        force_regenerate: true,
      });
      const nextPlan = res.data.plan;
      setPlan(nextPlan);
      setClarificationContext(combinedDump);

      if (planHasTasks(nextPlan)) {
        setClarificationPlan(null);
        setClarificationTurns([]);
        setCurhatText('');
        saveCurhatDraft(todayIso, '');
        setScreen('fokus');
        if (source === 'inline') {
          showNotice('Plan diperbarui sesuai jawabanmu untuk Piko.');
        }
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
      if (source === 'blocking') {
        setScreen('home');
      }
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Gagal mengirim jawaban ke Piko. Coba lagi sebentar ya.');
      }
    } finally {
      setSubmittingClarification(false);
    }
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
    setMutatingTaskId(task.id);
    setErrorMessage(null);
    const nextStatus = task.status === 'done' ? 'todo' : 'done';

    try {
      const res = await updateTask(task.id, { status: nextStatus });
      setPlan((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          capacity: res.data.capacity,
          main_tasks: prev.main_tasks.map((t) => (t.id === task.id ? res.data.task : t)),
          side_tasks: prev.side_tasks.map((t) => (t.id === task.id ? res.data.task : t)),
        };
      });
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Gagal memperbarui status tugas.',
      );
    } finally {
      setMutatingTaskId(null);
    }
  }

  async function handleAddSideTask(title: string) {
    if (!plan) return;
    setAddingSideTask(true);
    setErrorMessage(null);

    try {
      const res = await createManualTask(plan.id, {
        title,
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
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Gagal menambah tugas sampingan.',
      );
    } finally {
      setAddingSideTask(false);
    }
  }

  async function handleDeleteTask(taskId: string) {
    if (!plan) return;
    setMutatingTaskId(taskId);
    setErrorMessage(null);

    try {
      const res = await deleteTask(taskId);
      setPlan((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          capacity: res.data.capacity,
          main_tasks: prev.main_tasks.filter((t) => t.id !== taskId),
          side_tasks: prev.side_tasks.filter((t) => t.id !== taskId),
        };
      });
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Gagal menghapus tugas.');
    } finally {
      setMutatingTaskId(null);
    }
  }

  const handleSelectNav = useCallback(
    (nav: AppNavId) => {
      if (nav === 'home') {
        markFirstDayWelcomeSeen();
        setComposerMode('curhat');
        setScreen('home');
        navigate('/dashboard?view=curhat', { replace: true });
        return;
      }
      if (nav === 'fokus') {
        if (planHasTasks(plan)) {
          setScreen('fokus');
          navigate('/fokus', { replace: true });
        } else {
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
    },
    [plan, showNotice, navigate],
  );

  const activeNav: AppNavId =
    screen === 'fokus' || screen === 'sorting' ? 'fokus' : 'home';
  const showTopBar = screen !== 'fokus';
  const dateLabel =
    screen === 'welcome' || screen === 'sorting'
      ? formatFullIndonesianDate(todayIso)
      : formatShortDate(todayIso);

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
        />
      ) : screen === 'fokus' && plan ? (
        <FokusPlanView
          plan={plan}
          onboardingProfile={onboardingProfile}
          timezone={timezone}
          mutatingTaskId={mutatingTaskId}
          addingSideTask={addingSideTask}
          submittingClarification={submittingClarification}
          errorMessage={errorMessage}
          onNewCurhat={() => {
            handleResetClarification();
            setComposerMode('curhat');
            setScreen('home');
          }}
          onReplyClarification={(answers) => void handleReplyClarification(answers, 'inline')}
          onStartBotanicalStudio={(taskId) => {
            navigate('/timer', { state: { plan, taskId } });
          }}
          onToggleTaskDone={handleToggleTaskDone}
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
          selectedMood={selectedMood}
          onMoodChange={setSelectedMood}
          manualDrafts={manualDrafts}
          onManualDraftsChange={setManualDrafts}
          activePlan={plan}
          clarificationPlan={clarificationPlan}
          clarificationTurns={clarificationTurns}
          submittingClarification={submittingClarification}
          onboardingProfile={onboardingProfile}
          hydrationCount={hydrationCount}
          onHydrationChange={handleHydrationChange}
          submittingManual={submittingManual}
          errorMessage={errorMessage}
          onSubmitCurhat={() => void handleSubmitCurhat()}
          onReplyClarification={(answers) => void handleReplyClarification(answers, 'blocking')}
          onResetClarification={handleResetClarification}
          onSubmitManualPlan={(openNow) => void handleSubmitManualPlan(openNow)}
          onOpenFokus={() => {
            if (planHasTasks(plan)) {
              setScreen('fokus');
            } else {
              showNotice('Belum ada daftar tugas hari ini. Lengkapi obrolan dengan Piko atau susun manual dulu ya.');
            }
          }}
          onNotifyNotice={showNotice}
        />
      )}
    </>
  );
}
