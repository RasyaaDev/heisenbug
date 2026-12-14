import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  ApiClientError,
  getGlobalDisplayConfig,
  updateGlobalDisplayConfig,
} from '../lib/api';
import type { DisplayPresetId, GlobalDisplayConfigDto } from '../types/api';
import {
  getRealTodayIsoDate,
  readDevTodayOverride,
  shiftIsoByDays,
  shiftIsoByMonths,
  useTodayIsoDate,
  writeDevTodayOverride,
} from '../utils/dashboardUtils';
import { useAuth } from './AuthContext';

export interface DisplayPresetSpec {
  id: DisplayPresetId;
  label: string;
  shortLabel: string;
  width: 1440;
  height: 900 | 1024;
  summary: string;
  metrics: Array<{ label: string; value: string }>;
}

export const DISPLAY_PRESET_SPECS: Record<DisplayPresetId, DisplayPresetSpec> = {
  '1440x900': {
    id: '1440x900',
    label: '1440 × 900 px',
    shortLabel: '1440×900',
    width: 1440,
    height: 900,
    summary: 'Proporsi laptop 16:10 yang ringkas agar layar penuh terbaca tanpa scroll berlebih.',
    metrics: [
      { label: 'Root & Skala Rem', value: '15px (0.9375×)' },
      { label: 'TopBar / Sidebar Rail', value: '71px / 72px' },
      { label: 'Sel Kalender Bulan', value: 'min-h 94px' },
      { label: 'Kartu Ruang Rehat', value: 'min-h 224px' },
      { label: 'Dial Focus Timer', value: '312 × 312 px' },
      { label: 'Tutup Hari / Refleksi', value: '548px / 192px' },
    ],
  },
  '1440x1024': {
    id: '1440x1024',
    label: '1440 × 1024 px',
    shortLabel: '1440×1024',
    width: 1440,
    height: 1024,
    summary: 'Proporsi studio lebih tinggi (+124 px) dengan skala tipografi dan kartu lebih lapang.',
    metrics: [
      { label: 'Root & Skala Rem', value: '16.5px (1.031×)' },
      { label: 'TopBar / Sidebar Rail', value: '99px / 80px' },
      { label: 'Sel Kalender Bulan', value: 'min-h 124px' },
      { label: 'Kartu Ruang Rehat', value: 'min-h 296px' },
      { label: 'Dial Focus Timer', value: '388 × 388 px' },
      { label: 'Tutup Hari / Refleksi', value: '700px / 272px' },
    ],
  },
};

const STORAGE_PRESET_KEY = 'uwind_global_display_preset_v1';
const STORAGE_PREVIEW_FRAME_KEY = 'uwind_dev_preview_frame_v1';

function readCachedPreset(): DisplayPresetId {
  if (typeof window === 'undefined') return '1440x900';
  try {
    const raw = window.localStorage.getItem(STORAGE_PRESET_KEY);
    return raw === '1440x1024' ? '1440x1024' : '1440x900';
  } catch {
    return '1440x900';
  }
}

function writeCachedPreset(preset: DisplayPresetId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_PRESET_KEY, preset);
  } catch {
    return;
  }
}

function readCachedFrameEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORAGE_PREVIEW_FRAME_KEY) === '1';
  } catch {
    return false;
  }
}

interface DisplayConfigContextValue {
  isSuperadmin: boolean;
  publishedPreset: DisplayPresetId;
  draftPreset: DisplayPresetId;
  effectivePreset: DisplayPresetId;
  previewFrameEnabled: boolean;
  hasUnpublishedChanges: boolean;
  loadingConfig: boolean;
  savingConfig: boolean;
  configMeta: {
    updatedAt: string | null;
    updatedByName: string | null;
  };
  errorMessage: string | null;
  statusMessage: string | null;
  setDraftPreset: (preset: DisplayPresetId) => void;
  setPreviewFrameEnabled: (enabled: boolean) => void;
  resetDraftToPublished: () => void;
  submitDisplayPreset: () => Promise<boolean>;
  refreshGlobalConfig: () => Promise<void>;
  clearFeedback: () => void;
  devTodayOverride: string | null;
  activeTodayIso: string;
  shiftDevToday: (unit: 'day' | 'week' | 'month', delta: number) => void;
  setDevTodayOverride: (iso: string | null) => void;
  resetDevToday: () => void;
}

const DisplayConfigContext = createContext<DisplayConfigContextValue | null>(null);

export function useDisplayConfig(): DisplayConfigContextValue {
  const ctx = useContext(DisplayConfigContext);
  if (!ctx) {
    throw new Error('useDisplayConfig must be used inside DisplayConfigProvider');
  }
  return ctx;
}

export function DisplayConfigProvider({ children }: { children: ReactNode }) {
  const { user, isDemo } = useAuth();
  const isSuperadmin = !isDemo && user?.account_role === 'superadmin';
  const timezone = user?.timezone || 'Asia/Jakarta';
  const activeTodayIso = useTodayIsoDate(timezone);
  const devTodayOverride = isSuperadmin ? readDevTodayOverride() : null;

  useEffect(() => {
    if (user && !isSuperadmin && readDevTodayOverride() !== null) {
      writeDevTodayOverride(null);
    }
  }, [user, isSuperadmin]);

  const [publishedPreset, setPublishedPreset] = useState<DisplayPresetId>(readCachedPreset);
  const [draftPreset, setDraftPresetState] = useState<DisplayPresetId>(readCachedPreset);
  const [previewFrameEnabled, setPreviewFrameEnabledState] = useState<boolean>(
    readCachedFrameEnabled,
  );
  const [loadingConfig, setLoadingConfig] = useState<boolean>(true);
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  const [configMeta, setConfigMeta] = useState<{
    updatedAt: string | null;
    updatedByName: string | null;
  }>({ updatedAt: null, updatedByName: null });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const applyServerConfig = useCallback(
    (config: GlobalDisplayConfigDto, syncDraft: boolean) => {
      setPublishedPreset(config.display_preset);
      writeCachedPreset(config.display_preset);
      setConfigMeta({
        updatedAt: config.updated_at,
        updatedByName: config.updated_by_name,
      });
      if (syncDraft) {
        setDraftPresetState(config.display_preset);
      }
    },
    [],
  );

  const refreshGlobalConfig = useCallback(async () => {
    try {
      const res = await getGlobalDisplayConfig();
      const hasDirtyDraft = isSuperadmin && draftPreset !== publishedPreset;
      applyServerConfig(res.data, !hasDirtyDraft);
    } catch {
      // Keep cached preset when backend is unreachable or offline demo mode is used.
    } finally {
      setLoadingConfig(false);
    }
  }, [applyServerConfig, draftPreset, isSuperadmin, publishedPreset]);

  useEffect(() => {
    void refreshGlobalConfig();

    function handleWindowSync() {
      if (document.visibilityState === 'visible') {
        void refreshGlobalConfig();
      }
    }

    function handleStorageSync(event: StorageEvent) {
      if (event.key !== STORAGE_PRESET_KEY) return;
      const nextPreset: DisplayPresetId =
        event.newValue === '1440x1024' ? '1440x1024' : '1440x900';
      setPublishedPreset(nextPreset);
      if (!isSuperadmin) {
        setDraftPresetState(nextPreset);
      }
    }

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshGlobalConfig();
      }
    }, 30_000);

    window.addEventListener('focus', handleWindowSync);
    document.addEventListener('visibilitychange', handleWindowSync);
    window.addEventListener('storage', handleStorageSync);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleWindowSync);
      document.removeEventListener('visibilitychange', handleWindowSync);
      window.removeEventListener('storage', handleStorageSync);
    };
  }, [isSuperadmin, refreshGlobalConfig]);

  useEffect(() => {
    if (!isSuperadmin) {
      setDraftPresetState(publishedPreset);
    }
  }, [isSuperadmin, publishedPreset]);

  const effectivePreset: DisplayPresetId = isSuperadmin ? draftPreset : publishedPreset;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.displayPreset = effectivePreset;
  }, [effectivePreset]);

  const setDraftPreset = useCallback(
    (preset: DisplayPresetId) => {
      if (!isSuperadmin) return;
      setDraftPresetState(preset);
      setErrorMessage(null);
      setStatusMessage(null);
    },
    [isSuperadmin],
  );

  const setPreviewFrameEnabled = useCallback(
    (enabled: boolean) => {
      if (!isSuperadmin) return;
      setPreviewFrameEnabledState(enabled);
      try {
        window.localStorage.setItem(STORAGE_PREVIEW_FRAME_KEY, enabled ? '1' : '0');
      } catch {
        return;
      }
    },
    [isSuperadmin],
  );

  const resetDraftToPublished = useCallback(() => {
    setDraftPresetState(publishedPreset);
    setErrorMessage(null);
    setStatusMessage(null);
  }, [publishedPreset]);

  const submitDisplayPreset = useCallback(async (): Promise<boolean> => {
    if (!isSuperadmin || savingConfig) return false;
    setSavingConfig(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await updateGlobalDisplayConfig(draftPreset);
      applyServerConfig(res.data.config, true);
      setStatusMessage(res.data.message);
      return true;
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : 'Gagal menyimpan konfigurasi tampilan ke server.',
      );
      return false;
    } finally {
      setSavingConfig(false);
    }
  }, [applyServerConfig, draftPreset, isSuperadmin, savingConfig]);

  const clearFeedback = useCallback(() => {
    setErrorMessage(null);
    setStatusMessage(null);
  }, []);

  const setDevTodayOverride = useCallback(
    (iso: string | null) => {
      if (!isSuperadmin) return;
      writeDevTodayOverride(iso);
    },
    [isSuperadmin],
  );

  const shiftDevToday = useCallback(
    (unit: 'day' | 'week' | 'month', delta: number) => {
      if (!isSuperadmin) return;
      const baseIso = readDevTodayOverride() ?? getRealTodayIsoDate(timezone);
      const nextIso =
        unit === 'month'
          ? shiftIsoByMonths(baseIso, delta)
          : shiftIsoByDays(baseIso, unit === 'week' ? delta * 7 : delta);
      writeDevTodayOverride(nextIso);
    },
    [isSuperadmin, timezone],
  );

  const resetDevToday = useCallback(() => {
    if (!isSuperadmin) return;
    writeDevTodayOverride(null);
  }, [isSuperadmin]);

  const value = useMemo<DisplayConfigContextValue>(
    () => ({
      isSuperadmin,
      publishedPreset,
      draftPreset,
      effectivePreset,
      previewFrameEnabled: isSuperadmin && previewFrameEnabled,
      hasUnpublishedChanges: isSuperadmin && draftPreset !== publishedPreset,
      loadingConfig,
      savingConfig,
      configMeta,
      errorMessage,
      statusMessage,
      setDraftPreset,
      setPreviewFrameEnabled,
      resetDraftToPublished,
      submitDisplayPreset,
      refreshGlobalConfig,
      clearFeedback,
      devTodayOverride,
      activeTodayIso,
      shiftDevToday,
      setDevTodayOverride,
      resetDevToday,
    }),
    [
      isSuperadmin,
      publishedPreset,
      draftPreset,
      effectivePreset,
      previewFrameEnabled,
      loadingConfig,
      savingConfig,
      configMeta,
      errorMessage,
      statusMessage,
      setDraftPreset,
      setPreviewFrameEnabled,
      resetDraftToPublished,
      submitDisplayPreset,
      refreshGlobalConfig,
      clearFeedback,
      devTodayOverride,
      activeTodayIso,
      shiftDevToday,
      setDevTodayOverride,
      resetDevToday,
    ],
  );

  return (
    <DisplayConfigContext.Provider value={value}>{children}</DisplayConfigContext.Provider>
  );
}
