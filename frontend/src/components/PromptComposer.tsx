import type { FormEvent } from 'react';
import { AI_TEST_PRESETS } from '../data/presets';

interface PromptComposerProps {
  planDate: string;
  rawDump: string;
  forceRegenerate: boolean;
  onboardingReady: boolean;
  generating: boolean;
  loadingPlan: boolean;
  elapsedMs: number;
  onChangePlanDate: (value: string) => void;
  onChangeRawDump: (value: string) => void;
  onChangeForceRegenerate: (value: boolean) => void;
  onLoadExisting: () => void;
  onGenerate: () => void;
}

export function PromptComposer({
  planDate,
  rawDump,
  forceRegenerate,
  onboardingReady,
  generating,
  loadingPlan,
  elapsedMs,
  onChangePlanDate,
  onChangeRawDump,
  onChangeForceRegenerate,
  onLoadExisting,
  onGenerate,
}: PromptComposerProps) {
  const trimmedLen = rawDump.trim().length;
  const canSubmit = onboardingReady && !generating && trimmedLen >= 5 && trimmedLen <= 4000;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    onGenerate();
  }

  return (
    <section className="card stack-md" aria-label="Panel input curhat untuk AI">
      <div className="stack-sm">
        <h2 className="section-heading">1. Uji Curhat-to-Plan AI</h2>
        <p className="muted-text">
          Pilih preset skenario atau tulis curhatan bebas, lalu lihat hasil ekstraksi 6 faktor,
          prioritas utama (maks 3), dan perhitungan beban mental dari backend.
        </p>
      </div>

      <div className="row-wrap" style={{ alignItems: 'flex-end' }}>
        <div className="field" style={{ flex: '1 1 180px' }}>
          <label className="field-label" htmlFor="plan-date-input">
            Tanggal rencana
          </label>
          <input
            id="plan-date-input"
            className="input tabular"
            type="date"
            value={planDate}
            onChange={(e) => onChangePlanDate(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="btn"
          disabled={loadingPlan || generating}
          onClick={onLoadExisting}
        >
          {loadingPlan ? 'Memuat...' : 'Muat Plan Tersimpan'}
        </button>
      </div>

      <div className="stack-sm">
        <span className="field-label">Preset uji cepat (1 klik)</span>
        <div className="preset-grid">
          {AI_TEST_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="preset-btn"
              onClick={() => onChangeRawDump(preset.raw_dump)}
            >
              <span>{preset.label}</span>
              <span className="preset-tag">{preset.tag}</span>
            </button>
          ))}
        </div>
      </div>

      <form className="stack-md" onSubmit={handleSubmit}>
        <div className="field">
          <div className="row-between">
            <label className="field-label" htmlFor="raw-dump-input">
              Cerita kegiatan (raw_dump)
            </label>
            <span className="field-hint tabular">{trimmedLen} / 4000 karakter</span>
          </div>
          <textarea
            id="raw-dump-input"
            className="textarea"
            minLength={5}
            maxLength={4000}
            value={rawDump}
            onChange={(e) => onChangeRawDump(e.target.value)}
            placeholder="Misal: Besok ada revisi bab 2 yang cukup berat, sama balas email dosen dan beli galon..."
          />
          {trimmedLen > 0 && trimmedLen < 5 && (
            <span className="field-hint">Minimal 5 karakter agar bisa dikirim ke AI.</span>
          )}
        </div>

        <label className="row-wrap" htmlFor="force-regenerate-checkbox">
          <input
            id="force-regenerate-checkbox"
            type="checkbox"
            checked={forceRegenerate}
            onChange={(e) => onChangeForceRegenerate(e.target.checked)}
          />
          <span className="field-label">
            Timpa jika tanggal ini sudah punya plan (force_regenerate)
          </span>
        </label>

        {!onboardingReady && (
          <div className="notice is-warning">
            Simpan jam kerja di bagian Profil Kapasitas di atas dulu supaya tombol generate aktif.
          </div>
        )}

        <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
          {generating ? (
            <span className="tabular">Memproses AI... {elapsedMs} ms</span>
          ) : (
            'Generate Plan dengan AI'
          )}
        </button>
      </form>
    </section>
  );
}
