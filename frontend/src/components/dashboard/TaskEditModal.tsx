import { useEffect, useState, type FormEvent } from 'react';
import type { MentalLoadLevel, PlanTask } from '../../types/api';
import { describeTaskSessions, formatCompactDuration } from '../../utils/dashboardUtils';
import { DurationWheelPicker } from './DurationWheelPicker';

interface TaskEditModalProps {
  task: PlanTask | null;
  saving: boolean;
  suspended?: boolean;
  onClose: () => void;
  onSave: (
    taskId: string,
    patch: { title: string; estimated_minutes: number; mental_load: MentalLoadLevel },
  ) => Promise<void>;
  onRequestDelete: (task: PlanTask) => void;
}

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
  suspended = false,
  onClose,
  onSave,
  onRequestDelete,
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
    if (!task || suspended) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !saving) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [task, saving, suspended, onClose]);

  if (!task) return null;

  const totalMinutes = hours * 60 + minutes;
  const clampedTotal = Math.max(5, Math.min(480, totalMinutes));
  const sessionPreview = describeTaskSessions(clampedTotal);

  function handleChangeDuration(nextHours: number, nextMinutes: number) {
    const safeHours = Math.max(0, Math.min(8, nextHours));
    const safeMinutes = safeHours === 8 ? 0 : Math.max(0, Math.min(59, nextMinutes));
    setHours(safeHours);
    setMinutes(safeMinutes);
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
      className="uwind-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#111817]/40 p-4 backdrop-blur-[2px]"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-edit-modal-title"
        className="uwind-modal-pop w-full max-w-[492px] rounded-[22px] border border-[#DCE8E4] bg-white p-5 shadow-[0_22px_54px_rgba(17,24,23,0.2)] sm:p-6"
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
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 font-uwind-mono text-[11.5px] font-bold ${
                  totalMinutes < 5
                    ? 'bg-[#FBF2E0] text-[#7A5216]'
                    : 'bg-[#E5F2EC] text-[#234A42]'
                }`}
              >
                {totalMinutes < 5
                  ? 'Minimal 5M'
                  : `${formatCompactDuration(clampedTotal)} · ${sessionPreview.subDuration}`}
              </span>
            </div>

            <DurationWheelPicker
              hours={hours}
              minutes={minutes}
              onChange={handleChangeDuration}
            />

            <p className="mt-1.5 text-center text-[11.5px] text-[#566562]">
              Scroll atau geser ke atas dan bawah untuk mengatur jam dan menit.
            </p>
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
              onClick={() => onRequestDelete(task)}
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
