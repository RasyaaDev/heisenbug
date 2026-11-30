import { useEffect, useState } from 'react';
import type {
  MentalLoadLevel,
  PlanTask,
  TaskStatus,
  UpdateTaskPayload,
} from '../types/api';

interface TaskCardProps {
  task: PlanTask;
  busy: boolean;
  onUpdate: (taskId: string, payload: UpdateTaskPayload) => Promise<void>;
  onDelete: (taskId: string) => Promise<void>;
}

const LOAD_OPTIONS: Array<{ level: MentalLoadLevel; label: string }> = [
  { level: 1, label: '1 Santai' },
  { level: 2, label: '2 Ringan' },
  { level: 3, label: '3 Sedang' },
  { level: 4, label: '4 Berat' },
  { level: 5, label: '5 Sangat berat' },
];

const DURATION_PRESETS = [15, 30, 60, 90];

const FACTOR_LABELS: Array<{ key: keyof NonNullable<PlanTask['factors']>; title: string }> = [
  { key: 'cognitive', title: 'Kognitif (P1)' },
  { key: 'stakes', title: 'Taruhan / Dampak (P2)' },
  { key: 'time_pressure', title: 'Tekanan Waktu (P3)' },
  { key: 'social', title: 'Beban Sosial (P4)' },
  { key: 'uncertainty', title: 'Ketidakpastian (P5)' },
  { key: 'emotion', title: 'Beban Emosi (P6)' },
];

export function TaskCard({ task, busy, onUpdate, onDelete }: TaskCardProps) {
  const [minutesInput, setMinutesInput] = useState(String(task.estimated_minutes));
  const [showFactors, setShowFactors] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [schedStart, setSchedStart] = useState(task.scheduled_start ?? '');
  const [schedEnd, setSchedEnd] = useState(task.scheduled_end ?? '');

  useEffect(() => {
    setMinutesInput(String(task.estimated_minutes));
    setSchedStart(task.scheduled_start ?? '');
    setSchedEnd(task.scheduled_end ?? '');
  }, [task.estimated_minutes, task.scheduled_start, task.scheduled_end]);

  const cardClass = [
    'task-card',
    task.task_type === 'side' ? 'is-side' : '',
    task.status === 'done' ? 'is-done' : '',
  ]
    .filter(Boolean)
    .join(' ');

  function applyDuration(minutes: number) {
    if (minutes < 5 || minutes > 480) return;
    setMinutesInput(String(minutes));
    void onUpdate(task.id, { estimated_minutes: minutes });
  }

  function handleSaveSchedule() {
    if (!schedStart || !schedEnd) return;
    void onUpdate(task.id, {
      scheduled_start: schedStart,
      scheduled_end: schedEnd,
    });
  }

  function handleClearSchedule() {
    setSchedStart('');
    setSchedEnd('');
    void onUpdate(task.id, {
      scheduled_start: null,
      scheduled_end: null,
    });
  }

  return (
    <article className={cardClass}>
      <div className="row-between">
        <div className="row-wrap">
          <span className="badge mono tabular">#{task.priority_rank}</span>
          <span className="badge">{task.source === 'ai' ? 'AI' : 'Manual'}</span>
          <span className={`load-pill load-${task.mental_load}`}>
            Beban {task.mental_load}: {task.mental_load_label}
          </span>
          {task.overrides.mental_load && <span className="badge">Overridden beban</span>}
          {task.overrides.estimated_minutes && <span className="badge">Overridden durasi</span>}
          {task.overrides.task_type && <span className="badge">Overridden tier</span>}
          {task.outside_work_hours && <span className="badge cap-tight">Di luar jam kerja</span>}
        </div>

        <div className="row-wrap muted-text tabular" style={{ fontSize: '0.78rem' }}>
          <span>Skor: {task.priority_score.toFixed(3)}</span>
          {task.ai_confidence && <span>Keyakinan: {task.ai_confidence}</span>}
        </div>
      </div>

      <h4 className="task-title">{task.title}</h4>

      {task.source_quote && <blockquote className="quote-box">Kutipan: &ldquo;{task.source_quote}&rdquo;</blockquote>}

      {(task.time_hint.fixed_start || task.time_hint.deadline || task.scheduled_start) && (
        <div className="row-wrap muted-text tabular" style={{ fontSize: '0.8rem' }}>
          {task.time_hint.fixed_start && <span>Hint mulai: {task.time_hint.fixed_start}</span>}
          {task.time_hint.deadline && <span>Hint deadline: {task.time_hint.deadline}</span>}
          {task.scheduled_start && task.scheduled_end && (
            <span>
              Terjadwal: {task.scheduled_start} s/d {task.scheduled_end}
            </span>
          )}
        </div>
      )}

      <div className="row-wrap">
        <div className="segmented" role="group" aria-label="Status tugas">
          {(['todo', 'done', 'skipped'] as TaskStatus[]).map((st) => (
            <button
              key={st}
              type="button"
              disabled={busy}
              className={`seg-btn ${task.status === st ? 'is-active' : ''}`}
              onClick={() => void onUpdate(task.id, { status: st })}
            >
              {st === 'todo' ? 'Todo' : st === 'done' ? 'Selesai' : 'Lewati'}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn btn-sm"
          disabled={busy}
          onClick={() =>
            void onUpdate(task.id, {
              task_type: task.task_type === 'main' ? 'side' : 'main',
            })
          }
        >
          {task.task_type === 'main' ? 'Turunkan ke Sampingan' : 'Naikkan ke Utama'}
        </button>

        <button
          type="button"
          className="btn btn-sm btn-danger-soft"
          disabled={busy}
          onClick={() => void onDelete(task.id)}
        >
          Hapus
        </button>
      </div>

      <div className="stack-sm">
        <span className="field-hint">Kalibrasi beban mental (override AI)</span>
        <div className="segmented" role="group" aria-label="Level beban mental">
          {LOAD_OPTIONS.map((opt) => (
            <button
              key={opt.level}
              type="button"
              disabled={busy}
              className={`seg-btn ${task.mental_load === opt.level ? 'is-active' : ''}`}
              onClick={() => void onUpdate(task.id, { mental_load: opt.level })}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="row-wrap">
        <span className="field-hint">Estimasi:</span>
        {DURATION_PRESETS.map((min) => (
          <button
            key={min}
            type="button"
            disabled={busy}
            className={`btn btn-sm tabular ${task.estimated_minutes === min ? 'btn-primary' : ''}`}
            onClick={() => applyDuration(min)}
          >
            {min}m
          </button>
        ))}
        <input
          aria-label="Estimasi menit kustom"
          className="input tabular"
          style={{ width: 88, minHeight: 36, padding: '4px 8px' }}
          type="number"
          min={5}
          max={480}
          value={minutesInput}
          onChange={(e) => setMinutesInput(e.target.value)}
        />
        <button
          type="button"
          className="btn btn-sm"
          disabled={busy || Number(minutesInput) === task.estimated_minutes}
          onClick={() => applyDuration(Number(minutesInput))}
        >
          Set menit
        </button>
      </div>

      <div className="row-wrap">
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={() => setShowSchedule((prev) => !prev)}
          aria-expanded={showSchedule}
        >
          {showSchedule ? 'Tutup jadwal manual' : 'Atur jadwal manual'}
        </button>

        {task.factors && (
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setShowFactors((prev) => !prev)}
            aria-expanded={showFactors}
          >
            {showFactors ? 'Sembunyikan 6 faktor AI' : 'Lihat bukti 6 faktor AI'}
          </button>
        )}
      </div>

      {showSchedule && (
        <div className="row-wrap" style={{ paddingTop: 4 }}>
          <input
            aria-label="Jam mulai terjadwal"
            className="input tabular"
            style={{ width: 130, minHeight: 38 }}
            type="time"
            value={schedStart}
            onChange={(e) => setSchedStart(e.target.value)}
          />
          <input
            aria-label="Jam selesai terjadwal"
            className="input tabular"
            style={{ width: 130, minHeight: 38 }}
            type="time"
            value={schedEnd}
            onChange={(e) => setSchedEnd(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={busy || !schedStart || !schedEnd}
            onClick={handleSaveSchedule}
          >
            Simpan jam
          </button>
          {(task.scheduled_start || task.scheduled_end) && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={handleClearSchedule}
            >
              Kosongkan jam
            </button>
          )}
        </div>
      )}

      {showFactors && task.factors && (
        <div className="factors-grid">
          {FACTOR_LABELS.map(({ key, title }) => {
            const detail = task.factors?.[key];
            if (!detail) return null;
            return (
              <div key={key} className="factor-item stack-sm">
                <div className="row-between">
                  <strong>{title}</strong>
                  <span className="badge mono tabular">{detail.score}/2</span>
                </div>
                <p className="muted-text" style={{ fontSize: '0.78rem' }}>
                  {detail.evidence || 'Tidak ada bukti teks spesifik.'}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
