import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError, saveOnboarding } from '../lib/api';
import type { OnboardingProfile, UserRole, WorkBreak } from '../types/api';

interface OnboardingBarProps {
  profile: OnboardingProfile | null;
  loading: boolean;
  onSaved: (profile: OnboardingProfile) => void;
}

const DEFAULT_BREAKS: WorkBreak[] = [{ start: '12:00', end: '13:00', label: 'Istirahat siang' }];

export function OnboardingBar({ profile, loading, onSaved }: OnboardingBarProps) {
  const [expanded, setExpanded] = useState(false);
  const [workStart, setWorkStart] = useState('09:00');
  const [workEnd, setWorkEnd] = useState('17:00');
  const [role, setRole] = useState<'worker' | 'student' | ''>('worker');
  const [timezone, setTimezone] = useState('Asia/Jakarta');
  const [nudgesEnabled, setNudgesEnabled] = useState(true);
  const [breaks, setBreaks] = useState<WorkBreak[]>(DEFAULT_BREAKS);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setWorkStart(profile.work_start ?? '09:00');
    setWorkEnd(profile.work_end ?? '17:00');
    setRole(profile.role ?? '');
    setTimezone(profile.timezone || 'Asia/Jakarta');
    setNudgesEnabled(profile.nudges_enabled);
    setBreaks(profile.breaks.length > 0 ? profile.breaks : profile.onboarding_completed ? [] : DEFAULT_BREAKS);
    if (!profile.onboarding_completed) {
      setExpanded(true);
    }
  }, [profile]);

  function addBreak() {
    if (breaks.length >= 5) return;
    setBreaks((prev) => [...prev, { start: '15:00', end: '15:15', label: 'Jeda sore' }]);
  }

  function updateBreak(index: number, patch: Partial<WorkBreak>) {
    setBreaks((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
  }

  function removeBreak(index: number) {
    setBreaks((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const normalizedRole: UserRole = role === '' ? null : role;
      const res = await saveOnboarding({
        work_start: workStart,
        work_end: workEnd,
        breaks: breaks.map((b) => ({
          start: b.start,
          end: b.end,
          label: b.label.trim() || 'Istirahat',
        })),
        role: normalizedRole,
        timezone: timezone.trim() || 'Asia/Jakarta',
        nudges_enabled: nudgesEnabled,
      });
      onSaved(res.data.profile);
      setExpanded(false);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Gagal menyimpan jam kerja.');
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading && !profile) {
    return (
      <section className="card onboarding-bar">
        <p className="muted-text">Memuat profil jam kerja...</p>
      </section>
    );
  }

  const completed = Boolean(profile?.onboarding_completed);

  return (
    <section className="card onboarding-bar stack-md" aria-label="Pengaturan jam kerja dan kapasitas">
      <div className="row-between">
        <div className="stack-sm">
          <div className="row-wrap">
            <h2 className="section-heading">Profil Kapasitas &amp; Jam Kerja</h2>
            <span className={`badge ${completed ? 'cap-safe' : 'cap-tight'}`}>
              {completed ? 'Onboarding selesai' : 'Wajib diisi sebelum generate AI'}
            </span>
          </div>
          {completed && profile && (
            <p className="muted-text tabular">
              Jam aktif {profile.work_start} s/d {profile.work_end} | Istirahat {profile.breaks.length} jadwal |
              Kapasitas efektif {profile.available_work_minutes ?? 0} menit | Peran:{' '}
              {profile.role ?? 'belum dipilih'} | {profile.timezone}
            </p>
          )}
        </div>

        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
        >
          {expanded ? 'Tutup pengaturan' : 'Ubah jam kerja'}
        </button>
      </div>

      {expanded && (
        <form className="stack-md" onSubmit={handleSubmit}>
          {error && (
            <div className="notice is-error" role="alert">
              {error}
            </div>
          )}

          <div className="onboarding-grid">
            <div className="field">
              <label className="field-label" htmlFor="ob-work-start">
                Jam mulai
              </label>
              <input
                id="ob-work-start"
                className="input tabular"
                type="time"
                required
                value={workStart}
                onChange={(e) => setWorkStart(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="ob-work-end">
                Jam selesai
              </label>
              <input
                id="ob-work-end"
                className="input tabular"
                type="time"
                required
                value={workEnd}
                onChange={(e) => setWorkEnd(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="ob-role">
                Peran (konteks AI)
              </label>
              <select
                id="ob-role"
                className="select"
                value={role}
                onChange={(e) => setRole(e.target.value as 'worker' | 'student' | '')}
              >
                <option value="worker">Pekerja (worker)</option>
                <option value="student">Mahasiswa (student)</option>
                <option value="">Kosongkan</option>
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="ob-tz">
                Zona waktu
              </label>
              <input
                id="ob-tz"
                className="input"
                type="text"
                required
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              />
            </div>
          </div>

          <div className="stack-sm">
            <div className="row-between">
              <span className="field-label">Jadwal istirahat (maks 5)</span>
              <button
                type="button"
                className="btn btn-sm"
                disabled={breaks.length >= 5}
                onClick={addBreak}
              >
                + Tambah istirahat
              </button>
            </div>

            {breaks.length === 0 && (
              <p className="muted-text">Tidak ada jadwal istirahat.</p>
            )}

            {breaks.map((item, idx) => (
              <div className="break-row" key={`${idx}-${item.start}`}>
                <input
                  aria-label={`Jam mulai istirahat ${idx + 1}`}
                  className="input tabular"
                  type="time"
                  required
                  value={item.start}
                  onChange={(e) => updateBreak(idx, { start: e.target.value })}
                />
                <input
                  aria-label={`Jam selesai istirahat ${idx + 1}`}
                  className="input tabular"
                  type="time"
                  required
                  value={item.end}
                  onChange={(e) => updateBreak(idx, { end: e.target.value })}
                />
                <input
                  aria-label={`Label istirahat ${idx + 1}`}
                  className="input"
                  type="text"
                  required
                  maxLength={60}
                  value={item.label}
                  onChange={(e) => updateBreak(idx, { label: e.target.value })}
                  placeholder="Label istirahat"
                />
                <button
                  type="button"
                  className="btn btn-sm btn-danger-soft"
                  onClick={() => removeBreak(idx)}
                >
                  Hapus
                </button>
              </div>
            ))}
          </div>

          <div className="row-between">
            <label className="row-wrap" htmlFor="ob-nudges">
              <input
                id="ob-nudges"
                type="checkbox"
                checked={nudgesEnabled}
                onChange={(e) => setNudgesEnabled(e.target.checked)}
              />
              <span className="field-label">Aktifkan nudge well-being</span>
            </label>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Profil Kerja'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
