import { useEffect, useState, type ReactNode } from 'react';
import {
  DISPLAY_PRESET_SPECS,
  useDisplayConfig,
} from '../../context/DisplayConfigContext';
import type { DisplayPresetId } from '../../types/api';
import { formatFullIndonesianDate, formatShortDate } from '../../utils/dashboardUtils';

export function DeveloperModeStage({ children }: { children: ReactNode }) {
  const { isSuperadmin, effectivePreset, previewFrameEnabled } = useDisplayConfig();
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  useEffect(() => {
    if (!previewFrameEnabled) return;
    function handleResize() {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    }
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [previewFrameEnabled]);

  if (!isSuperadmin || !previewFrameEnabled) {
    return <>{children}</>;
  }

  const spec = DISPLAY_PRESET_SPECS[effectivePreset];
  const availW = Math.max(320, viewport.width - 40);
  const availH = Math.max(320, viewport.height - 84);
  const scale = Math.min(1, availW / spec.width, availH / spec.height);

  return (
    <div className="min-h-dvh w-full bg-[#E8EEEC] px-4 pb-16 pt-4">
      <div className="mx-auto mb-2.5 flex max-w-[1440px] items-center justify-between gap-3 text-[12px] font-semibold text-[#234A42]">
        <span>
          Pratinjau Bingkai: {spec.label} (Skala {Math.round(scale * 100)}%)
        </span>
        <span className="font-uwind-mono text-[11px] text-[#4B5B58]">
          {spec.width} × {spec.height} px
        </span>
      </div>

      <div className="flex justify-center">
        <div
          data-dev-preview-frame="true"
          style={{
            width: `${spec.width}px`,
            height: `${spec.height}px`,
            zoom: scale,
            ['--uwind-preview-frame-h' as string]: `${spec.height}px`,
          }}
          className="relative overflow-y-auto overflow-x-hidden rounded-[12px] border border-[#B8CCC5] bg-white shadow-[0_18px_48px_rgba(17,24,23,0.16)]"
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export function DeveloperModeDock() {
  const {
    isSuperadmin,
    publishedPreset,
    draftPreset,
    effectivePreset,
    previewFrameEnabled,
    hasUnpublishedChanges,
    savingConfig,
    configMeta,
    errorMessage,
    statusMessage,
    setDraftPreset,
    setPreviewFrameEnabled,
    resetDraftToPublished,
    submitDisplayPreset,
    clearFeedback,
    devTodayOverride,
    activeTodayIso,
    shiftDevToday,
    setDevTodayOverride,
    resetDevToday,
  } = useDisplayConfig();

  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  if (!isSuperadmin) {
    return null;
  }

  const activeSpec = DISPLAY_PRESET_SPECS[effectivePreset];
  const presetIds: DisplayPresetId[] = ['1440x900', '1440x1024'];

  return (
    <div className="fixed bottom-4 right-4 z-[70] flex flex-col items-end gap-2.5 font-manrope">
      {open && (
        <section
          role="dialog"
          aria-label="Mode Developer Superadmin"
          className="max-h-[calc(100dvh-84px)] w-[min(396px,calc(100vw-24px))] overflow-y-auto rounded-[14px] border border-[#2A3B38] bg-[#162220] p-4 text-white shadow-[0_22px_54px_rgba(11,19,18,0.4)]"
        >
          <div className="flex items-start justify-between gap-3 border-b border-white/12 pb-3">
            <div>
              <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9EC296]">
                SUPERADMIN · MODE DEVELOPER
              </p>
              <h2 className="mt-0.5 text-[15px] font-bold text-white">
                Penguji Resolusi &amp; Skala Elemen
              </h2>
            </div>
            <button
              type="button"
              aria-label="Tutup panel developer"
              onClick={() => setOpen(false)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-white/15 bg-white/8 text-[16px] font-semibold text-white/85 transition-colors hover:bg-white/15"
            >
              &times;
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            {presetIds.map((presetId) => {
              const spec = DISPLAY_PRESET_SPECS[presetId];
              const selected = draftPreset === presetId;
              const isPublished = publishedPreset === presetId;
              return (
                <button
                  key={presetId}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setDraftPreset(presetId)}
                  className={`flex flex-col items-start rounded-[10px] border p-3 text-left transition-colors ${
                    selected
                      ? 'border-[#E5B35C] bg-[#243633]'
                      : 'border-white/12 bg-white/5 hover:border-white/30 hover:bg-white/10'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="font-uwind-mono text-[12.5px] font-bold text-white">
                      {spec.shortLabel}
                    </span>
                    {isPublished && (
                      <span className="rounded-[5px] bg-[#567251] px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-white">
                        Aktif
                      </span>
                    )}
                  </div>
                  <span className="mt-1 text-[11px] leading-[15px] text-[#C8DAD4]">
                    {presetId === '1440x900' ? 'Ringkas Laptop' : 'Lapang Studio'}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-2.5 text-[11.5px] leading-[17px] text-[#C8DAD4]">{activeSpec.summary}</p>

          <div className="mt-3 rounded-[10px] border border-white/10 bg-black/20 p-2.5">
            <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-[#9EC296]">
              Matriks Ukuran Elemen ({activeSpec.shortLabel})
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1">
              {activeSpec.metrics.map((metric) => (
                <div key={metric.label} className="flex items-baseline justify-between gap-1 text-[11px]">
                  <span className="truncate text-[#AEBFB9]">{metric.label}</span>
                  <span className="shrink-0 font-uwind-mono font-semibold text-white">
                    {metric.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-[10px] border border-white/12 bg-white/5 px-3 py-2">
            <div>
              <p className="text-[12px] font-semibold text-white">Bingkai Simulator {activeSpec.shortLabel}</p>
              <p className="text-[10.5px] text-[#AEBFB9]">
                Kunci kanvas ke {activeSpec.width}×{activeSpec.height} px (auto-fit)
              </p>
            </div>
            <input
              type="checkbox"
              checked={previewFrameEnabled}
              onChange={(e) => setPreviewFrameEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#E5B35C]"
            />
          </label>

          <div className="mt-3 rounded-[10px] border border-white/12 bg-black/20 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-[#9EC296]">
                  Simulator Hari Ini
                </p>
                <span
                  className={`rounded-[5px] px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
                    devTodayOverride
                      ? 'bg-[#E5B35C] text-[#1E1608]'
                      : 'bg-white/12 text-[#C8DAD4]'
                  }`}
                >
                  {devTodayOverride ? 'Simulasi' : 'Live'}
                </span>
              </div>
              {devTodayOverride && (
                <button
                  type="button"
                  onClick={resetDevToday}
                  className="rounded-[6px] border border-white/15 bg-white/8 px-2 py-0.5 text-[10.5px] font-semibold text-white transition-colors hover:bg-white/15"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="mt-2 flex items-center justify-between gap-2 rounded-[8px] border border-white/10 bg-white/5 px-2.5 py-1.5">
              <span className="truncate text-[12px] font-semibold text-white">
                {formatFullIndonesianDate(activeTodayIso)}
              </span>
              <input
                type="date"
                aria-label="Pilih tanggal simulasi hari ini"
                value={activeTodayIso}
                onChange={(e) => setDevTodayOverride(e.target.value || null)}
                className="shrink-0 rounded-[6px] border border-white/15 bg-[#162220] px-2 py-0.5 font-uwind-mono text-[11px] text-white [color-scheme:dark]"
              />
            </div>

            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {(
                [
                  { unit: 'day', label: 'Hari', short: 'Hr' },
                  { unit: 'week', label: 'Minggu', short: 'Mg' },
                  { unit: 'month', label: 'Bulan', short: 'Bln' },
                ] as const
              ).map((item) => (
                <div
                  key={item.unit}
                  className="flex flex-col items-center gap-1 rounded-[8px] border border-white/10 bg-white/5 p-1.5"
                >
                  <span className="text-[10.5px] font-semibold text-[#C8DAD4]">{item.label}</span>
                  <div className="grid w-full grid-cols-2 gap-1">
                    <button
                      type="button"
                      aria-label={`Mundur 1 ${item.label}`}
                      onClick={() => shiftDevToday(item.unit, -1)}
                      className="inline-flex h-7 items-center justify-center rounded-[6px] border border-white/12 bg-white/8 font-uwind-mono text-[11px] font-bold text-white transition-colors hover:bg-white/18"
                    >
                      -1{item.short}
                    </button>
                    <button
                      type="button"
                      aria-label={`Maju 1 ${item.label}`}
                      onClick={() => shiftDevToday(item.unit, 1)}
                      className="inline-flex h-7 items-center justify-center rounded-[6px] border border-white/12 bg-white/8 font-uwind-mono text-[11px] font-bold text-white transition-colors hover:bg-white/18"
                    >
                      +1{item.short}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mt-3 flex items-center justify-between gap-2 rounded-[8px] border border-[#EABEB4]/40 bg-[#4D231C] px-3 py-2 text-[11.5px] text-[#FDE8E4]"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={clearFeedback}
                className="shrink-0 font-bold text-white/80 hover:text-white"
              >
                &times;
              </button>
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              className="mt-3 flex items-center justify-between gap-2 rounded-[8px] border border-[#9EC296]/40 bg-[#243E35] px-3 py-2 text-[11.5px] text-[#E6F4EE]"
            >
              <span>{statusMessage}</span>
              <button
                type="button"
                onClick={clearFeedback}
                className="shrink-0 font-bold text-white/80 hover:text-white"
              >
                &times;
              </button>
            </div>
          )}

          <div className="mt-3 flex items-center gap-2">
            {hasUnpublishedChanges && (
              <button
                type="button"
                disabled={savingConfig}
                onClick={resetDraftToPublished}
                className="inline-flex h-10 items-center justify-center rounded-[8px] border border-white/20 bg-white/8 px-3 text-[12px] font-semibold text-white transition-colors hover:bg-white/15 disabled:opacity-50"
              >
                Reset
              </button>
            )}
            <button
              type="button"
              disabled={savingConfig}
              onClick={() => void submitDisplayPreset()}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-[8px] bg-[#E5B35C] px-4 text-[12.5px] font-bold text-[#1E1608] transition-colors hover:bg-[#DDA84C] disabled:opacity-55"
            >
              {savingConfig
                ? 'Menyimpan...'
                : hasUnpublishedChanges
                  ? `Submit ${activeSpec.shortLabel} ke Semua User`
                  : `Terapkan Ulang ${activeSpec.shortLabel}`}
            </button>
          </div>

          {configMeta.updatedAt && (
            <p className="mt-2 text-center font-uwind-mono text-[10px] text-[#98ABA5]">
              Global aktif: {DISPLAY_PRESET_SPECS[publishedPreset].shortLabel}
              {configMeta.updatedByName ? ` · oleh ${configMeta.updatedByName}` : ''}
            </p>
          )}
        </section>
      )}

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-11 items-center gap-2 rounded-[12px] border border-[#2A3B38] bg-[#162220] px-3.5 text-[12.5px] font-bold text-white shadow-[0_12px_28px_rgba(15,23,22,0.28)] transition-colors hover:bg-[#1F302D]"
      >
        <span
          className={`h-2 w-2 rounded-full ${
            hasUnpublishedChanges || devTodayOverride ? 'bg-[#E5B35C]' : 'bg-[#8FB387]'
          }`}
        />
        <span>Dev Mode</span>
        {devTodayOverride && (
          <span className="rounded-[6px] bg-[#E5B35C]/20 px-1.5 py-0.5 font-uwind-mono text-[11px] text-[#F4D594]">
            {formatShortDate(activeTodayIso).slice(0, 5)}
          </span>
        )}
        <span className="rounded-[6px] bg-white/12 px-2 py-0.5 font-uwind-mono text-[11px] text-[#DCE8E4]">
          {activeSpec.shortLabel}
        </span>
      </button>
    </div>
  );
}
