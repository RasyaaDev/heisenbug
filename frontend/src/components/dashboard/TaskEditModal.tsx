import { useEffect, useState, type FormEvent } from 'react';
import type { MentalLoadLevel, PlanTask } from '../../types/api';
import { describeTaskSessions, formatCompactDuration } from '../../utils/dashboardUtils';

interface TaskEditModalProps {
  task: PlanTask | null;
  saving: boolean;
  onClose: () => void;
  onSave: (
    taskId: string,
    patch: { title: string; estimated_minutes: number; mental_load: MentalLoadLevel },
  ) => Promise<void>;
  onDelete: (taskId: string) => Promise<void>;
}

const DURATION_PRESETS = [15, 25, 30, 45, 60, 90, 120] as const;

const MENTAL_LOAD_OPTIONS: Array<{
  level: MentalLoadLevel;
  label: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
}> = [
  {
    level: 1,
    label: '1 · Santai',
    activeBg: '#E5F2EC',
    activeBorder: '#2F5952',
    activeText: '#234A42',
  },
  {
    level: 2,
    label: '2 · Ringan',
    activeBg: '#E5F2EC',
    activeBorder: '#2F5952',
    activeText: '#234A42',
  },
  {
    level: 3,
    label: '3 · Sedang',
    activeBg: '#FBF2E0',
    activeBorder: '#D59C43',
    activeText: '#6B4812',
  },
  {
    level: 4,
    label: '4 · Berat',
    activeBg: '#FBECE8',
    activeBorder: '#C65537',
    activeText: '#7D3022',
  },
  {
    level: 5,
    label: '5 · Sangat Berat',
    activeBg: '#FBECE8',
    activeBorder: '#9A3C22',
    activeText: '#7D3022',
  },
];

export function TaskEditModal({
  task,
  saving,
  onClose,
  onSave,
  onDelete,
}: TaskEditModalProps) {
  const [title, setTitle] = useState('');
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(30);
  const [mentalLoad, setMentalLoad] = useState<MentalLoadLevel>(3);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    const total = Math.max(5, Math.min(480, task.estimated_minutes));
    setHours(Math.floor(total / 60));
    setMinutes(total % 60);
    setMentalLoad(task.mental_load);
    setLocalError(null);
  }, [task]);

  useEffect(() => {
    if (!task) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !saving) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [task, saving, onClose]);

  if (!task) return null;

  const totalMinutes = hours * 60 + minutes;
  const clampedTotal = Math.max(5, Math.min(480, totalMinutes));
  const sessionPreview = describeTaskSessions(clampedTotal);

  function applyTotalMinutes(nextTotal: number) {
    const safe = Math.max(5, Math.min(480, nextTotal));
    setHours(Math.floor(safe / 60));
    setMinutes(safe % 60);
    setLocalError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!task || saving) return;
    const cleanedTitle = title.trim();
    if (cleanedTitle.length < 2) {
      setLocalError('Judul tugas minimal 2 karakter ya.');
      return;
    }
    if (totalMinutes < 5 || totalMinutes > 480) {
      setLocalError('Durasi tugas harus antara 5 menit sampai 8 jam (480 menit).');
      return;
    }
    setLocalError(null);
    await onSave(task.id, {
      title: cleanedTitle,
      estimated_minutes: totalMinutes,
      mental_load: mentalLoad,
    });
    onClose();
  }

  return (
    <div
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111817]/40 p-4 backdrop-blur-[2px]"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-edit-modal-title"
        className="w-full max-w-[492px] rounded-[22px] border border-[#DCE8E4] bg-white p-5 shadow-[0_22px_54px_rgba(17,24,23,0.2)] sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="task-edit-modal-title"
              className="text-[18px] font-bold leading-[24px] tracking-[-0.01em] text-[#111817]"
            >
              Edit Tugas Utama
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#566562]">
              Sesuaikan judul, durasi pengerjaan, dan tingkat beban mentalnya.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            aria-label="Tutup popup edit tugas"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#E3ECE9] bg-[#F7FAF9] text-[16px] font-semibold text-[#4B5B58] transition-colors hover:bg-[#EAF2EE] hover:text-[#111817]"
          >
            ×
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 flex flex-col gap-5">
          <div>
            <label
              htmlFor="edit-task-title-input"
              className="block text-[13px] font-bold text-[#111817]"
            >
              Judul Tugas
            </label>
            <input
              id="edit-task-title-input"
              type="text"
              maxLength={200}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setLocalError(null);
              }}
              placeholder="Tulis judul tugas utamamu..."
              className="mt-2 h-11 w-full rounded-[12px] border border-[#BFD2CC] bg-[#F7FAF9] px-3.5 text-[14px] font-medium text-[#111817] placeholder:text-[#566562] focus:border-[#356059] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-bold text-[#111817]">Durasi Waktu</p>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F2EC] px-3 py-0.5 font-uwind-mono text-[11.5px] font-bold text-[#234A42]">
                {formatCompactDuration(clampedTotal)} · {sessionPreview.subDuration}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {DURATION_PRESETS.map((preset) => {
                const active = totalMinutes === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applyTotalMinutes(preset)}
                    className={`inline-flex h-8 items-center rounded-[10px] border px-3 font-uwind-mono text-[12px] font-semibold transition-colors ${
                      active
                        ? 'border-[#2F5952] bg-[#2F5952] text-white'
                        : 'border-[#DCE8E4] bg-[#F7FAF9] text-[#234A42] hover:bg-[#EAF3EE]'
                    }`}
                  >
                    {formatCompactDuration(preset)}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-[12px] border border-[#E3ECE9] bg-[#F7FAF9] px-3 py-2.5">
                <label
                  htmlFor="edit-task-hours"
                  className="block font-uwind-mono text-[10.5px] font-semibold uppercase text-[#566562]"
                >
                  Jam (J)
                </label>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-label="Kurangi 1 jam"
                    onClick={() => applyTotalMinutes(Math.max(5, totalMinutes - 60))}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#D4E4DF] bg-white text-[15px] font-bold text-[#234A42] hover:bg-[#EFF5F1]"
                  >
                    -
                  </button>
                  <input
                    id="edit-task-hours"
                    type="number"
                    min={0}
                    max={8}
                    value={hours}
                    onChange={(e) => {
                      const nextH = Math.max(0, Math.min(8, Number(e.target.value) || 0));
                      setHours(nextH);
                      setLocalError(null);
                    }}
                    className="w-14 rounded-[6px] bg-transparent text-center font-uwind-mono text-[16px] font-bold text-[#111817] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]"
                  />
                  <button
                    type="button"
                    aria-label="Tambah 1 jam"
                    onClick={() => applyTotalMinutes(Math.min(480, totalMinutes + 60))}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#D4E4DF] bg-white text-[15px] font-bold text-[#234A42] hover:bg-[#EFF5F1]"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="rounded-[12px] border border-[#E3ECE9] bg-[#F7FAF9] px-3 py-2.5">
                <label
                  htmlFor="edit-task-minutes"
                  className="block font-uwind-mono text-[10.5px] font-semibold uppercase text-[#566562]"
                >
                  Menit (M)
                </label>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-label="Kurangi 5 menit"
                    onClick={() => applyTotalMinutes(Math.max(5, totalMinutes - 5))}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#D4E4DF] bg-white text-[15px] font-bold text-[#234A42] hover:bg-[#EFF5F1]"
                  >
                    -
                  </button>
                  <input
                    id="edit-task-minutes"
                    type="number"
                    min={0}
                    max={59}
                    step={1}
                    value={minutes}
                    onChange={(e) => {
                      const nextM = Math.max(0, Math.min(59, Number(e.target.value) || 0));
                      setMinutes(nextM);
                      setLocalError(null);
                    }}
                    className="w-14 rounded-[6px] bg-transparent text-center font-uwind-mono text-[16px] font-bold text-[#111817] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]"
                  />
                  <button
                    type="button"
                    aria-label="Tambah 5 menit"
                    onClick={() => applyTotalMinutes(Math.min(480, totalMinutes + 5))}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#D4E4DF] bg-white text-[15px] font-bold text-[#234A42] hover:bg-[#EFF5F1]"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div>
            <p className="text-[13px] font-bold text-[#111817]">Tingkat Beban Mental</p>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {MENTAL_LOAD_OPTIONS.map((opt) => {
                const active = mentalLoad === opt.level;
                return (
                  <button
                    key={opt.level}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMentalLoad(opt.level)}
                    style={
                      active
                        ? {
                            backgroundColor: opt.activeBg,
                            borderColor: opt.activeBorder,
                            color: opt.activeText,
                          }
                        : undefined
                    }
                    className={`flex h-10 items-center justify-center rounded-[11px] border-2 px-3 text-[12.5px] font-bold transition-colors ${
                      active
                        ? ''
                        : 'border-transparent bg-[#F5F8F7] text-[#4B5B58] hover:bg-[#EAF1EE] hover:text-[#111817]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {localError && (
            <p
              role="alert"
              className="rounded-[11px] border border-[#EABEB4] bg-[#FBECE8] px-3.5 py-2 text-[12.5px] font-medium text-[#7D3022]"
            >
              {localError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#EDF3F1] pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                await onDelete(task.id);
                onClose();
              }}
              className="inline-flex h-10 items-center justify-center rounded-[11px] bg-[#FBECE8] px-4 text-[12.5px] font-bold text-[#8E3522] transition-colors hover:bg-[#F7DDD6] disabled:opacity-50"
            >
              Hapus Tugas
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="inline-flex h-10 items-center justify-center rounded-[11px] bg-[#F3F7F6] px-4 text-[13px] font-semibold text-[#111817] transition-colors hover:bg-[#E7EFED]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center justify-center rounded-[11px] bg-[#356059] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#284C46] disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
