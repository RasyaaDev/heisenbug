import { useState, type FormEvent } from 'react';
import type { ApiClientError } from '../lib/api';
import type {
  CreateManualTaskPayload,
  DailyPlan,
  MentalLoadLevel,
  ScheduleWarning,
  TaskType,
  UpdateTaskPayload,
} from '../types/api';
import { TaskCard } from './TaskCard';

export interface RawResponseSnapshot {
  endpoint: string;
  status: number;
  latencyMs: number;
  payload: unknown;
}

interface PlanViewProps {
  plan: DailyPlan | null;
  loading: boolean;
  generating: boolean;
  elapsedMs: number;
  error: ApiClientError | null;
  warnings: ScheduleWarning[];
  rawResponse: RawResponseSnapshot | null;
  busyTaskId: string | null;
  creatingManualTask: boolean;
  onUpdateTask: (taskId: string, payload: UpdateTaskPayload) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onCreateManualTask: (planId: string, payload: CreateManualTaskPayload) => Promise<void>;
  onDismissWarnings: () => void;
}

export function PlanView({
  plan,
  loading,
  generating,
  elapsedMs,
  error,
  warnings,
  rawResponse,
  busyTaskId,
  creatingManualTask,
  onUpdateTask,
  onDeleteTask,
  onCreateManualTask,
  onDismissWarnings,
}: PlanViewProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<TaskType>('side');
  const [newLoad, setNewLoad] = useState<MentalLoadLevel>(3);
  const [newMinutes, setNewMinutes] = useState(30);
  const [newOutside, setNewOutside] = useState(false);

  const [showRawJson, setShowRawJson] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleAddSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!plan || newTitle.trim().length < 2) return;
    await onCreateManualTask(plan.id, {
      title: newTitle.trim(),
      task_type: newType,
      mental_load: newLoad,
      estimated_minutes: newMinutes,
      outside_work_hours: newOutside,
    });
    setNewTitle('');
    setShowAddForm(false);
  }

  async function handleCopyJson() {
    if (!rawResponse) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(rawResponse.payload, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  const utilizationPct = plan ? Math.round(plan.capacity.utilization_ratio * 100) : 0;

  return (
    <section className="card stack-md" aria-label="Hasil rencana AI dan inspector">
      <div className="row-between">
        <h2 className="section-heading">2. Hasil AI &amp; Capacity Inspector</h2>
        {rawResponse && (
          <span className="badge mono tabular">
            {rawResponse.endpoint} | HTTP {rawResponse.status} | {rawResponse.latencyMs} ms
          </span>
        )}
      </div>

      {error && (
        <div className="notice is-error" role="alert">
          <strong>
            HTTP {error.status} ({error.code}):
          </strong>{' '}
          {error.message}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="notice is-warning stack-sm" role="status">
          <div className="row-between">
            <strong>Peringatan jadwal manual:</strong>
            <button type="button" className="btn btn-sm" onClick={onDismissWarnings}>
              Tutup
            </button>
          </div>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {warnings.map((w, i) => (
              <li key={`${w.code}-${i}`}>
                <span className="mono">{w.code}</span>: {w.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(loading || generating) && (
        <div className="notice is-calm tabular" role="status" aria-live="polite">
          {generating
            ? `Sedang mengekstrak cerita dengan backend AI... (${elapsedMs} ms)`
            : 'Memuat rencana dari server...'}
        </div>
      )}

      {!loading && !generating && !plan && (
        <div className="notice">
          Belum ada plan aktif di layar. Pilih preset di sebelah kiri atau ketik curhatmu lalu klik{' '}
          <strong>Generate Plan dengan AI</strong>.
        </div>
      )}

      {plan && (
        <div className="stack-md">
          <div className="row-between">
            <div className="row-wrap">
              <span className={`badge status-${plan.ai_status}`}>
                ai_status: {plan.ai_status}
              </span>
              <span className={`badge cap-${plan.capacity.status}`}>
                capacity: {plan.capacity.status}
              </span>
              <span className="badge mono tabular">Tanggal: {plan.plan_date}</span>
            </div>

            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowAddForm((prev) => !prev)}
            >
              {showAddForm ? 'Batal tambah' : '+ Tambah Tugas Manual'}
            </button>
          </div>

          {plan.ai_summary && (
            <div
              className={`notice ${plan.ai_status === 'safety' ? 'is-warning' : 'is-calm'}`}
              role="status"
            >
              {plan.ai_summary}
            </div>
          )}

          {plan.clarifying_questions.length > 0 && (
            <div className="notice is-warning stack-sm">
              <strong>Pertanyaan klarifikasi dari AI:</strong>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {plan.clarifying_questions.map((q, idx) => (
                  <li key={idx}>{q}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="metrics-grid">
            <div className="metric-box">
              <div className="metric-label">Waktu jam kerja</div>
              <div className="metric-value tabular">
                {plan.capacity.total_estimated_minutes} / {plan.capacity.available_work_minutes} m
              </div>
            </div>
            <div className="metric-box">
              <div className="metric-label">Utilisasi kapasitas</div>
              <div className="metric-value tabular">{utilizationPct}%</div>
            </div>
            <div className="metric-box">
              <div className="metric-label">Di luar jam kerja</div>
              <div className="metric-value tabular">{plan.capacity.outside_work_minutes} m</div>
            </div>
            <div className="metric-box">
              <div className="metric-label">Skor stres / ambang</div>
              <div className="metric-value tabular">
                {plan.capacity.daily_stress_score} / {plan.capacity.stress_threshold}
              </div>
            </div>
          </div>

          {plan.capacity.warning && (
            <div className="notice is-warning">{plan.capacity.warning}</div>
          )}

          {showAddForm && (
            <form className="card stack-md" onSubmit={handleAddSubmit}>
              <h3 className="section-heading">Tambah Tugas Manual ke Plan Ini</h3>
              <div className="field">
                <label className="field-label" htmlFor="manual-title">
                  Judul tugas
                </label>
                <input
                  id="manual-title"
                  className="input"
                  type="text"
                  required
                  minLength={2}
                  maxLength={200}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Contoh: Review catatan rapat siang"
                />
              </div>

              <div className="onboarding-grid">
                <div className="field">
                  <label className="field-label" htmlFor="manual-type">
                    Tipe tugas
                  </label>
                  <select
                    id="manual-type"
                    className="select"
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as TaskType)}
                  >
                    <option value="main">Utama (maks 3)</option>
                    <option value="side">Sampingan</option>
                  </select>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="manual-load">
                    Beban mental (1-5)
                  </label>
                  <select
                    id="manual-load"
                    className="select"
                    value={newLoad}
                    onChange={(e) => setNewLoad(Number(e.target.value) as MentalLoadLevel)}
                  >
                    <option value={1}>1 - Santai</option>
                    <option value={2}>2 - Ringan</option>
                    <option value={3}>3 - Sedang</option>
                    <option value={4}>4 - Berat</option>
                    <option value={5}>5 - Sangat berat</option>
                  </select>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="manual-minutes">
                    Estimasi (menit)
                  </label>
                  <input
                    id="manual-minutes"
                    className="input tabular"
                    type="number"
                    min={5}
                    max={480}
                    required
                    value={newMinutes}
                    onChange={(e) => setNewMinutes(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="row-between">
                <label className="row-wrap" htmlFor="manual-outside">
                  <input
                    id="manual-outside"
                    type="checkbox"
                    checked={newOutside}
                    onChange={(e) => setNewOutside(e.target.checked)}
                  />
                  <span className="field-label">Tugas di luar jam kerja</span>
                </label>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={creatingManualTask || newTitle.trim().length < 2}
                >
                  {creatingManualTask ? 'Menambah...' : 'Simpan Tugas'}
                </button>
              </div>
            </form>
          )}

          <div className="stack-sm">
            <h3 className="section-heading">Tugas Utama ({plan.main_tasks.length} / 3)</h3>
            {plan.main_tasks.length === 0 ? (
              <p className="muted-text">Tidak ada tugas utama pada hasil ini.</p>
            ) : (
              plan.main_tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  busy={busyTaskId === task.id}
                  onUpdate={onUpdateTask}
                  onDelete={onDeleteTask}
                />
              ))
            )}
          </div>

          <div className="stack-sm">
            <h3 className="section-heading">Tugas Sampingan ({plan.side_tasks.length})</h3>
            {plan.side_tasks.length === 0 ? (
              <p className="muted-text">Tidak ada tugas sampingan.</p>
            ) : (
              plan.side_tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  busy={busyTaskId === task.id}
                  onUpdate={onUpdateTask}
                  onDelete={onDeleteTask}
                />
              ))
            )}
          </div>
        </div>
      )}

      {rawResponse && (
        <div className="stack-sm">
          <hr className="divider" />
          <div className="row-between">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowRawJson((prev) => !prev)}
              aria-expanded={showRawJson}
            >
              {showRawJson ? 'Tutup Raw JSON Inspector' : 'Buka Raw JSON Inspector'}
            </button>
            {showRawJson && (
              <button type="button" className="btn btn-sm" onClick={() => void handleCopyJson()}>
                {copied ? 'Tersalin' : 'Salin JSON'}
              </button>
            )}
          </div>

          {showRawJson && (
            <pre className="raw-json">{JSON.stringify(rawResponse.payload, null, 2)}</pre>
          )}
        </div>
      )}
    </section>
  );
}
