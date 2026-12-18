import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ReturnToFocusButton, useActiveFocusSession } from '../components/nav';
import { RehatBreathingView } from '../components/rehat/RehatBreathingView';
import { RehatEyeOverlay } from '../components/rehat/RehatEyeOverlay';
import { RehatHomeView, type RehatScreenMode } from '../components/rehat/RehatHomeView';
import { RehatStretchView } from '../components/rehat/RehatStretchView';
import { RehatWaterView } from '../components/rehat/RehatWaterView';
import { useAuth } from '../context/AuthContext';
import { useAppShell } from '../layouts/AppLayout';
import { formatFullIndonesianDate, useTodayIsoDate } from '../utils/dashboardUtils';
import { getTimezoneShortLabel, normalizeStretchFrequency } from '../utils/onboardingUtils';
import {
  formatCurrentClock,
  loadWaterLogs,
  recordRehatSession,
  saveWaterLogs,
  type WaterGlassLog,
} from '../utils/rehatStorage';

function parseInitialMode(raw: string | null): RehatScreenMode {
  if (raw === 'stretch' || raw === 'breath' || raw === 'eye' || raw === 'water') {
    return raw;
  }
  return 'home';
}

export function RehatPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, onboardingProfile } = useAuth();
  const { setShellConfig, showNotice } = useAppShell();

  const timezone = onboardingProfile?.timezone || user?.timezone || 'Asia/Jakarta';
  const todayIso = useTodayIsoDate(timezone);
  const fullDateLabel = useMemo(() => formatFullIndonesianDate(todayIso), [todayIso]);
  const tzLabel = getTimezoneShortLabel(timezone);
  const stretchInterval = normalizeStretchFrequency(onboardingProfile?.stretch_interval_minutes);

  const [mode, setMode] = useState<RehatScreenMode>(() =>
    parseInitialMode(searchParams.get('mode')),
  );
  const [waterLogs, setWaterLogs] = useState<WaterGlassLog[]>(() => loadWaterLogs(todayIso));
  const activeFocus = useActiveFocusSession(todayIso);
  const focusReturnControl = activeFocus.active ? (
    <ReturnToFocusButton summary={activeFocus} variant="inline" />
  ) : null;

  useEffect(() => {
    setMode(parseInitialMode(searchParams.get('mode')));
  }, [searchParams]);

  useEffect(() => {
    setWaterLogs(loadWaterLogs(todayIso));
  }, [todayIso]);

  useEffect(() => {
    setShellConfig({
      activeNav: 'rehat',
      showTopBar: true,
      dateLabel: fullDateLabel,
      onSelectNav: undefined,
    });
  }, [setShellConfig, fullDateLabel]);

  function changeMode(next: RehatScreenMode) {
    setMode(next);
    if (next === 'home') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ mode: next }, { replace: true });
    }
  }

  function handleAddWaterGlass(openTrackerAfter = false) {
    if (waterLogs.length >= 6) {
      if (openTrackerAfter) {
        changeMode('water');
      } else {
        showNotice('Target 6 gelas hari ini sudah tercapai. Keren banget!');
      }
      return;
    }
    const nextLogs: WaterGlassLog[] = [
      ...waterLogs,
      {
        index: waterLogs.length + 1,
        timeLabel: formatCurrentClock(timezone),
      },
    ];
    setWaterLogs(nextLogs);
    saveWaterLogs(todayIso, nextLogs);
    recordRehatSession(todayIso, 'water');
    showNotice(`Tercatat ${nextLogs.length} / 6 gelas air putih hari ini.`);
    if (openTrackerAfter) {
      changeMode('water');
    }
  }

  function handleToggleGlass(glassNumber: number) {
    if (glassNumber <= waterLogs.length) {
      const trimmed = waterLogs.slice(0, glassNumber - 1);
      setWaterLogs(trimmed);
      saveWaterLogs(todayIso, trimmed);
      return;
    }
    const clock = formatCurrentClock(timezone);
    const nextLogs: WaterGlassLog[] = [...waterLogs];
    while (nextLogs.length < Math.min(6, glassNumber)) {
      nextLogs.push({ index: nextLogs.length + 1, timeLabel: clock });
    }
    setWaterLogs(nextLogs);
    saveWaterLogs(todayIso, nextLogs);
    recordRehatSession(todayIso, 'water');
  }

  if (mode === 'eye') {
    return (
      <RehatEyeOverlay
        focusReturnControl={focusReturnControl}
        onClose={() => changeMode('home')}
        onComplete={() => {
          recordRehatSession(todayIso, 'eye');
          showNotice('Rehat mata 20-20-20 selesai! Matamu pasti terasa lebih segar.');
          changeMode('home');
        }}
      />
    );
  }

  if (mode === 'stretch') {
    return (
      <RehatStretchView
        focusReturnControl={focusReturnControl}
        onBack={() => changeMode('home')}
        onComplete={() => {
          recordRehatSession(todayIso, 'stretch');
          showNotice('Stretch 3 menit selesai! Bahu dan lehermu pasti terasa lebih lega.');
          changeMode('home');
        }}
      />
    );
  }

  if (mode === 'breath') {
    return (
      <RehatBreathingView
        focusReturnControl={focusReturnControl}
        onBack={() => changeMode('home')}
        onComplete={() => {
          recordRehatSession(todayIso, 'breath');
          showNotice('Latihan napas selesai. Ritme napasmu kembali tenang.');
          changeMode('home');
        }}
      />
    );
  }

  if (mode === 'water') {
    return (
      <RehatWaterView
        focusReturnControl={focusReturnControl}
        logs={waterLogs}
        tzLabel={tzLabel}
        stretchIntervalMinutes={stretchInterval}
        onAddGlass={() => handleAddWaterGlass(false)}
        onToggleGlass={handleToggleGlass}
        onRemindLater={() =>
          showNotice(`Siap, Piko akan mengingatkan minum lagi dalam ${stretchInterval} menit.`)
        }
        onBack={() => changeMode('home')}
      />
    );
  }

  return (
    <RehatHomeView
      focusReturnControl={focusReturnControl}
      hydrationCount={waterLogs.length}
      stretchIntervalMinutes={stretchInterval}
      onSelectMode={(next) => changeMode(next)}
      onQuickAddWater={() => handleAddWaterGlass(true)}
    />
  );
}
