import { useEffect, useRef } from 'react';
import type { PlanTask } from '../../types/api';
import { formatCompactDuration } from '../../utils/dashboardUtils';

interface TaskDeleteConfirmModalProps {
  task: PlanTask | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function TaskDeleteConfirmModal({
  task,
  deleting,
  onCancel,
  onConfirm,
}: TaskDeleteConfirmModalProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!task) return;
    cancelBtnRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !deleting) {
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }
    }

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [task, deleting, onCancel]);

  if (!task) return null;

  const isMainTask = task.task_type === 'main';
  const durationLabel = formatCompactDuration(task.estimated_minutes);

  return (
    <div
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !deleting) {
          onCancel();
        }
      }}
      className="uwind-modal-backdrop fixed inset-0 z-[60] flex items-center justify-center bg-[#111817]/45 p-4 backdrop-blur-[2px]"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="task-delete-confirm-title"
        aria-describedby="task-delete-confirm-desc"
        className="uwind-modal-pop w-full max-w-[424px] rounded-[22px] border border-[#DCE8E4] bg-white p-5 shadow-[0_24px_58px_rgba(17,24,23,0.22)] sm:p-6"
      >
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden="true"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-[#F0D3CB] bg-[#FBECE8] text-[#9A3C22]"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M4.5 7H19.5M9.5 7V5.2C9.5 4.54 10.04 4 10.7 4H13.3C13.96 4 14.5 4.54 14.5 5.2V7M7 7L7.7 18.2C7.77 19.22 8.61 20 9.63 20H14.37C15.39 20 16.23 19.22 16.3 18.2L17 7"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M10.2 11.2V15.8M13.8 11.2V15.8"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </span>

          <div className="min-w-0 flex-1">
            <h2
              id="task-delete-confirm-title"
              className="text-[17px] font-bold leading-[23px] tracking-[-0.01em] text-[#111817]"
            >
              Hapus tugas ini?
            </h2>
            <p
              id="task-delete-confirm-desc"
              className="mt-1 text-[13px] leading-[19px] text-[#566562]"
            >
              {isMainTask
                ? 'Tugas utama ini akan dihapus dari antrean fokus hari ini dan tidak bisa dikembalikan.'
                : 'Tugas sampingan ini akan dihapus dari daftar hari ini dan tidak bisa dikembalikan.'}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-[14px] border border-[#E3ECE9] bg-[#F7FAF9] px-3.5 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex h-5 items-center rounded-full px-2 text-[10.5px] font-bold ${
                isMainTask
                  ? 'bg-[#FBF2E0] text-[#7A5216]'
                  : 'bg-[#E5F2EC] text-[#234A42]'
              }`}
            >
              {isMainTask ? 'Tugas Utama' : 'Tugas Sampingan'}
            </span>
            <span className="inline-flex h-5 items-center rounded-full bg-white px-2 font-uwind-mono text-[10.5px] font-bold text-[#234A42] ring-1 ring-[#DCE8E4]">
              {durationLabel}
            </span>
            {task.status === 'done' && (
              <span className="inline-flex h-5 items-center rounded-full bg-[#E5F2EC] px-2 text-[10.5px] font-semibold text-[#234A42]">
                Sudah selesai
              </span>
            )}
          </div>
          <p className="mt-2 break-words text-[13.5px] font-bold leading-[19px] text-[#111817]">
            {task.title}
          </p>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="inline-flex h-10 items-center justify-center rounded-[11px] bg-[#F3F7F6] px-4 text-[13px] font-semibold text-[#111817] transition-colors hover:bg-[#E7EFED] disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void onConfirm()}
            className="inline-flex h-10 items-center justify-center rounded-[11px] bg-[#B43D25] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#96301C] disabled:opacity-60"
          >
            {deleting ? 'Menghapus...' : 'Ya, Hapus Tugas'}
          </button>
        </div>
      </div>
    </div>
  );
}
