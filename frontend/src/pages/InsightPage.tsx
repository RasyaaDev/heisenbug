import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { InsightHistoryView } from '../components/insight/InsightHistoryView';
import { InsightWeeklyView } from '../components/insight/InsightWeeklyView';
import { useAuth } from '../context/AuthContext';
import { useAppShell } from '../layouts/AppLayout';
import { ApiClientError, getPlanHistory } from '../lib/api';
import type { PlanHistoryItem } from '../types/api';
import { formatFullIndonesianDate, getTodayIsoDate } from '../utils/dashboardUtils';
import { buildWeeklyInsight } from '../utils/insightUtils';
import { loadRehatSessions } from '../utils/rehatStorage';
import { loadSettingsPrefs } from '../utils/settingsStorage';

type InsightTab = 'weekly' | 'history';

function parseTab(raw: string | null): InsightTab {
  return raw === 'history' ? 'history' : 'weekly';
}

export function InsightPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, onboardingProfile } = useAuth();
  const { setShellConfig, showNotice, historyRevision } = useAppShell();

  const timezone = onboardingProfile?.timezone || user?.timezone || 'Asia/Jakarta';
  const todayIso = useMemo(() => getTodayIsoDate(timezone), [timezone]);
  const fullDateLabel = useMemo(() => formatFullIndonesianDate(todayIso), [todayIso]);

  const [tab, setTab] = useState<InsightTab>(() => parseTab(searchParams.get('tab')));
  const [offsetWeeks, setOffsetWeeks] = useState(0);
  const [plans, setPlans] = useState<PlanHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pinUnlocked, setPinUnlocked] = useState(false);

  const privacyPrefs = useMemo(() => loadSettingsPrefs().privacy, [historyRevision]);
  const pinLocked = Boolean(privacyPrefs.pinEnabled && privacyPrefs.pinHash && !pinUnlocked);

  useEffect(() => {
    setTab(parseTab(searchParams.get('tab')));
  }, [searchParams]);

  useEffect(() => {
    setShellConfig({
      activeNav: 'insight',
      showTopBar: true,
      dateLabel: fullDateLabel,
      onSelectNav: undefined,
    });
  }, [setShellConfig, fullDateLabel]);

  useEffect(() => {
    let active = true;

    async function fetchHistory() {
      setLoading(true);
      setErrorMessage(null);
      try {
        const res = await getPlanHistory({ limit: 60 });
        if (!active) return;
        setPlans(res.data.items);
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : 'Gagal memuat riwayat insight dari server.',
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void fetchHistory();
    return () => {
      active = false;
    };
  }, [historyRevision]);

  const rehatSessions = useMemo(() => loadRehatSessions(), [historyRevision, tab]);

  const weeklySummary = useMemo(
    () =>
      buildWeeklyInsight(
        plans,
        rehatSessions,
        todayIso,
        offsetWeeks,
        onboardingProfile,
        timezone,
      ),
    [plans, rehatSessions, todayIso, offsetWeeks, onboardingProfile, timezone],
  );

  function switchTab(next: InsightTab) {
    setTab(next);
    if (next === 'weekly') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab: 'history' }, { replace: true });
    }
  }

  function handleExportSummary() {
    const payload = {
      exported_at: new Date().toISOString(),
      week_range: weeklySummary.week.rangeLabel,
      start_date: weeklySummary.week.startIso,
      end_date: weeklySummary.week.endIso,
      logged_days: weeklySummary.loggedDaysCount,
      average_mental_load: weeklySummary.averageLoad,
      dominant_mood: weeklySummary.dominantMood?.label ?? null,
      mood_counts: weeklySummary.moodCounts,
      rehat_sessions: weeklySummary.totalRehatSessions,
      days: weeklySummary.days.map((d) => ({
        date: d.isoDate,
        mood: d.mood,
        load_score: d.loadScore,
        rehat_sessions: d.rehatCount,
        main_tasks_total: d.plan?.main_tasks.length ?? 0,
        main_tasks_done: d.plan?.main_tasks.filter((t) => t.status === 'done').length ?? 0,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `uwind-insight-${weeklySummary.week.startIso}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showNotice(`Ringkasan minggu ${weeklySummary.week.rangeLabel} berhasil diunduh.`);
  }

  return (
    <div className="flex w-full flex-col gap-4">
      {errorMessage && (
        <div
          role="alert"
          className="rounded-[14px] border border-[#EABEB4] bg-[#FBECE8] px-4 py-2.5 text-[13px] font-medium text-[#7D3022]"
        >
          {errorMessage}
        </div>
      )}

      {tab === 'history' ? (
        <InsightHistoryView
          plans={plans}
          loading={loading}
          timezone={timezone}
          todayIso={todayIso}
          pinLocked={pinLocked}
          pinHash={privacyPrefs.pinHash}
          onUnlockPin={() => setPinUnlocked(true)}
          onSwitchToWeekly={() => switchTab('weekly')}
        />
      ) : (
        <InsightWeeklyView
          summary={weeklySummary}
          todayIso={todayIso}
          canGoNextWeek={offsetWeeks < 0}
          loading={loading}
          onPrevWeek={() => setOffsetWeeks((prev) => prev - 1)}
          onNextWeek={() => setOffsetWeeks((prev) => Math.min(0, prev + 1))}
          onSwitchToHistory={() => switchTab('history')}
          onExportSummary={handleExportSummary}
        />
      )}
    </div>
  );
}
