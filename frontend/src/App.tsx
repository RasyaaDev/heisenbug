import { useCallback, useEffect, useState } from 'react';
import { AuthPanel } from './components/AuthPanel';
import { OnboardingBar } from './components/OnboardingBar';
import { PlanView, type RawResponseSnapshot } from './components/PlanView';
import { PromptComposer } from './components/PromptComposer';
import { TopBar } from './components/TopBar';
import {
  ApiClientError,
  checkReadiness,
  clearAccessToken,
  createManualTask,
  deleteTask,
  generatePlan,
  getOnboarding,
  getPlanByDate,
  logoutUser,
  restoreSession,
  updateTask,
} from './lib/api';
import type {
  CreateManualTaskPayload,
  DailyPlan,
  OnboardingProfile,
  PublicUser,
  ScheduleWarning,
  UpdateTaskPayload,
} from './types/api';

function getTodayLocalDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function App() {
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'offline'>('checking');
  const [dbState, setDbState] = useState<string | null>(null);

  const [initializingSession, setInitializingSession] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const [profile, setProfile] = useState<OnboardingProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const [planDate, setPlanDate] = useState(getTodayLocalDate);
  const [rawDump, setRawDump] = useState('');
  const [forceRegenerate, setForceRegenerate] = useState(true);

  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [planError, setPlanError] = useState<ApiClientError | null>(null);
  const [warnings, setWarnings] = useState<ScheduleWarning[]>([]);
  const [rawResponse, setRawResponse] = useState<RawResponseSnapshot | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [creatingManualTask, setCreatingManualTask] = useState(false);

  const refreshHealth = useCallback(async () => {
    setBackendStatus('checking');
    try {
      const res = await checkReadiness();
      setBackendStatus('connected');
      setDbState(res.data.db);
    } catch {
      setBackendStatus('offline');
      setDbState(null);
    }
  }, []);

  const loadWorkspaceData = useCallback(async (targetDate: string) => {
    setLoadingProfile(true);
    setLoadingPlan(true);
    setPlanError(null);

    const [profileOutcome, planOutcome] = await Promise.allSettled([
      getOnboarding(),
      getPlanByDate(targetDate),
    ]);

    if (profileOutcome.status === 'fulfilled') {
      setProfile(profileOutcome.value.data.profile);
    }

    if (planOutcome.status === 'fulfilled') {
      setPlan(planOutcome.value.data.plan);
      setRawResponse({
        endpoint: `GET /api/v1/plans/${targetDate}`,
        status: planOutcome.value.status,
        latencyMs: planOutcome.value.latencyMs,
        payload: planOutcome.value.data,
      });
    } else if (
      planOutcome.reason instanceof ApiClientError &&
      planOutcome.reason.status === 404
    ) {
      setPlan(null);
    } else if (planOutcome.reason instanceof ApiClientError) {
      setPlanError(planOutcome.reason);
    }

    setLoadingProfile(false);
    setLoadingPlan(false);
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      await refreshHealth();
      const restored = await restoreSession();
      if (!active) return;

      if (restored) {
        setUser(restored.user);
        await loadWorkspaceData(getTodayLocalDate());
      }
      if (active) {
        setInitializingSession(false);
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [refreshHealth, loadWorkspaceData]);

  useEffect(() => {
    if (!generating) {
      setElapsedMs(0);
      return;
    }

    const startedAt = performance.now();
    const timer = window.setInterval(() => {
      setElapsedMs(Math.round(performance.now() - startedAt));
    }, 50);

    return () => window.clearInterval(timer);
  }, [generating]);

  async function handleAuthenticated(authenticatedUser: PublicUser) {
    setUser(authenticatedUser);
    await loadWorkspaceData(planDate);
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logoutUser();
    } finally {
      clearAccessToken();
      setUser(null);
      setProfile(null);
      setPlan(null);
      setRawResponse(null);
      setPlanError(null);
      setWarnings([]);
      setLoggingOut(false);
    }
  }

  async function handleLoadExisting() {
    setLoadingPlan(true);
    setPlanError(null);
    setWarnings([]);

    try {
      const res = await getPlanByDate(planDate);
      setPlan(res.data.plan);
      setRawResponse({
        endpoint: `GET /api/v1/plans/${planDate}`,
        status: res.status,
        latencyMs: res.latencyMs,
        payload: res.data,
      });
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 404) {
          setPlan(null);
        }
        setPlanError(err);
      }
    } finally {
      setLoadingPlan(false);
    }
  }

  async function handleGeneratePlan() {
    setGenerating(true);
    setPlanError(null);
    setWarnings([]);

    try {
      const res = await generatePlan({
        plan_date: planDate,
        raw_dump: rawDump.trim(),
        force_regenerate: forceRegenerate,
      });
      setPlan(res.data.plan);
      setRawResponse({
        endpoint: 'POST /api/v1/plans/generate',
        status: res.status,
        latencyMs: res.latencyMs,
        payload: res.data,
      });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setPlanError(err);
      } else {
        setPlanError(new ApiClientError(0, 'NETWORK_ERROR', 'Gagal menghubungi server AI.'));
      }
    } finally {
      setGenerating(false);
    }
  }

  async function handleUpdateTask(taskId: string, payload: UpdateTaskPayload) {
    setBusyTaskId(taskId);
    setPlanError(null);
    try {
      const res = await updateTask(taskId, payload);
      setWarnings(res.data.warnings);
      setRawResponse({
        endpoint: `PATCH /api/v1/tasks/${taskId}`,
        status: res.status,
        latencyMs: res.latencyMs,
        payload: res.data,
      });

      const refreshed = await getPlanByDate(plan?.plan_date ?? planDate);
      setPlan(refreshed.data.plan);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setPlanError(err);
      }
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleDeleteTask(taskId: string) {
    setBusyTaskId(taskId);
    setPlanError(null);
    try {
      const res = await deleteTask(taskId);
      setRawResponse({
        endpoint: `DELETE /api/v1/tasks/${taskId}`,
        status: res.status,
        latencyMs: res.latencyMs,
        payload: res.data,
      });

      const refreshed = await getPlanByDate(plan?.plan_date ?? planDate);
      setPlan(refreshed.data.plan);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setPlanError(err);
      }
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleCreateManualTask(planId: string, payload: CreateManualTaskPayload) {
    setCreatingManualTask(true);
    setPlanError(null);
    try {
      const res = await createManualTask(planId, payload);
      setWarnings(res.data.warnings);
      setRawResponse({
        endpoint: `POST /api/v1/plans/${planId}/tasks`,
        status: res.status,
        latencyMs: res.latencyMs,
        payload: res.data,
      });

      const refreshed = await getPlanByDate(plan?.plan_date ?? planDate);
      setPlan(refreshed.data.plan);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setPlanError(err);
      }
    } finally {
      setCreatingManualTask(false);
    }
  }

  return (
    <div className="app-shell">
      <TopBar
        backendStatus={backendStatus}
        dbState={dbState}
        user={user}
        loggingOut={loggingOut}
        onRecheckHealth={() => void refreshHealth()}
        onLogout={() => void handleLogout()}
      />

      <main className="main-container">
        {initializingSession ? (
          <div className="card">
            <p className="muted-text">Memeriksa sesi tersimpan...</p>
          </div>
        ) : !user ? (
          <AuthPanel onAuthenticated={(authed) => void handleAuthenticated(authed)} />
        ) : (
          <div className="stack-lg">
            <OnboardingBar
              profile={profile}
              loading={loadingProfile}
              onSaved={(savedProfile) => setProfile(savedProfile)}
            />

            <div className="workbench-grid">
              <PromptComposer
                planDate={planDate}
                rawDump={rawDump}
                forceRegenerate={forceRegenerate}
                onboardingReady={Boolean(profile?.onboarding_completed)}
                generating={generating}
                loadingPlan={loadingPlan}
                elapsedMs={elapsedMs}
                onChangePlanDate={setPlanDate}
                onChangeRawDump={setRawDump}
                onChangeForceRegenerate={setForceRegenerate}
                onLoadExisting={() => void handleLoadExisting()}
                onGenerate={() => void handleGeneratePlan()}
              />

              <PlanView
                plan={plan}
                loading={loadingPlan}
                generating={generating}
                elapsedMs={elapsedMs}
                error={planError}
                warnings={warnings}
                rawResponse={rawResponse}
                busyTaskId={busyTaskId}
                creatingManualTask={creatingManualTask}
                onUpdateTask={handleUpdateTask}
                onDeleteTask={handleDeleteTask}
                onCreateManualTask={handleCreateManualTask}
                onDismissWarnings={() => setWarnings([])}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
