import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import type { DailyPlan, MentalLoadLevel, OnboardingProfile, PlanTask, UpdateTaskPayload } from '../../types/api';
import {
  describeTaskSessions,
  formatCompactDuration,
  getMentalLoadBadgeStyle,
  useTodayIsoDate,
} from '../../utils/dashboardUtils';
import { PikoClarificationPanel } from './PikoClarificationPanel';
import { TaskDeleteConfirmModal } from './TaskDeleteConfirmModal';
import { TaskEditModal } from './TaskEditModal';
import {
  clearFocusFlowStarted,
  loadStudioTheme,
  markFocusFlowStarted,
  saveTodayIncompleteCount,
  type StudioTheme,
} from '../../utils/timerStorage';

interface FokusPlanViewProps {
  plan: DailyPlan;
  onboardingProfile: OnboardingProfile | null;
  timezone: string;
  mutatingTaskId: string | null;
  addingSideTask: boolean;
  errorMessage: string | null;
  onNewCurhat: () => void;
  onStartBotanicalStudio: (taskId?: string) => void;
  onToggleTaskDone: (task: PlanTask) => Promise<void>;
  onUpdateTask: (taskId: string, patch: UpdateTaskPayload) => Promise<void>;
  onReorderMainTasks: (orderedTaskIds: string[]) => Promise<void>;
  onAddSideTask: (title: string) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

const pikoChecklist = '/dashboard/mascots/piko-checklist.webp';

export function FokusPlanView({
  plan,
  timezone,
  mutatingTaskId,
  addingSideTask,
  errorMessage,
  onNewCurhat,
  onStartBotanicalStudio,
  onToggleTaskDone,
  onUpdateTask,
  onReorderMainTasks,
  onAddSideTask,
  onDeleteTask,
}: FokusPlanViewProps) {
  const [quickSideTitle, setQuickSideTitle] = useState('');
  const [editingModalTaskId, setEditingModalTaskId] = useState<string | null>(null);
  const [pendingDeleteTaskId, setPendingDeleteTaskId] = useState<string | null>(null);
  const [inlineEditTaskId, setInlineEditTaskId] = useState<string | null>(null);
  const [inlineTitleDraft, setInlineTitleDraft] = useState('');
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragOverTaskId, setDragOverTaskId] = useState<string | null>(null);
  const [reorderMenuTaskId, setReorderMenuTaskId] = useState<string | null>(null);
  const [enteringFocus, setEnteringFocus] = useState(false);
  const [portalTheme, setPortalTheme] = useState<StudioTheme>('dark');
  const inlineInputRef = useRef<HTMLInputElement | null>(null);
  const reorderMenuRef = useRef<HTMLDivElement | null>(null);
  const portalTimerRef = useRef<number | null>(null);
  const cancellingInlineRef = useRef(false);
  const todayIso = useTodayIsoDate(timezone);

  useEffect(() => {
    return () => {
      if (portalTimerRef.current !== null) {
        window.clearTimeout(portalTimerRef.current);
      }
    };
  }, []);
  const orderedQueue = useMemo(
    () => [...plan.main_tasks, ...plan.side_tasks],
    [plan.main_tasks, plan.side_tasks],
  );

  const editingModalTask = useMemo(
    () =>
      [...plan.main_tasks, ...plan.side_tasks].find((t) => t.id === editingModalTaskId) ?? null,
    [plan.main_tasks, plan.side_tasks, editingModalTaskId],
  );

  const pendingDeleteTask = useMemo(
    () => orderedQueue.find((t) => t.id === pendingDeleteTaskId) ?? null,
    [orderedQueue, pendingDeleteTaskId],
  );

  const mainMinutes = plan.main_tasks.reduce((sum, t) => sum + t.estimated_minutes, 0);
  const nextIncompleteTask = orderedQueue.find((t) => t.status !== 'done') ?? null;
  const completedCount = orderedQueue.filter((t) => t.status === 'done').length;
  const incompleteCount = orderedQueue.length - completedCount;
  const allTasksDone = orderedQueue.length > 0 && nextIncompleteTask === null;

  useEffect(() => {
    saveTodayIncompleteCount(todayIso, incompleteCount);
    if (allTasksDone) {
      clearFocusFlowStarted(todayIso);
    }
  }, [todayIso, incompleteCount, allTasksDone]);
  const nextIncompleteNumber = nextIncompleteTask
    ? orderedQueue.findIndex((t) => t.id === nextIncompleteTask.id) + 1
    : 0;

  useEffect(() => {
    if (inlineEditTaskId && inlineInputRef.current) {
      inlineInputRef.current.focus();
      inlineInputRef.current.select();
    }
  }, [inlineEditTaskId]);

  useEffect(() => {
    if (!reorderMenuTaskId) return;
    function handleOutside(event: MouseEvent) {
      if (reorderMenuRef.current && !reorderMenuRef.current.contains(event.target as Node)) {
        setReorderMenuTaskId(null);
      }
    }
    function handleEsc(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setReorderMenuTaskId(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [reorderMenuTaskId]);

  function handleStartDayQueue() {
    if (enteringFocus || !nextIncompleteTask) return;
    markFocusFlowStarted(todayIso);
    const reduced =
      document.documentElement.getAttribute('data-reduce-motion') === 'true' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

    if (reduced) {
      onStartBotanicalStudio(nextIncompleteTask.id);
      return;
    }

    setPortalTheme(loadStudioTheme());
    setEnteringFocus(true);
    portalTimerRef.current = window.setTimeout(() => {
      portalTimerRef.current = null;
      onStartBotanicalStudio(nextIncompleteTask.id);
    }, 300);
  }

  function startInlineTitleEdit(task: PlanTask) {
    cancellingInlineRef.current = false;
    setInlineEditTaskId(task.id);
    setInlineTitleDraft(task.title);
  }

  function cancelInlineTitleEdit() {
    cancellingInlineRef.current = true;
    setInlineEditTaskId(null);
    setInlineTitleDraft('');
  }

  async function commitInlineTitleEdit(task: PlanTask) {
    if (cancellingInlineRef.current) {
      cancellingInlineRef.current = false;
      return;
    }
    const trimmed = inlineTitleDraft.trim();
    setInlineEditTaskId(null);
    setInlineTitleDraft('');
    if (trimmed.length < 2 || trimmed === task.title) {
      return;
    }
    await onUpdateTask(task.id, { title: trimmed });
  }

  function handleInlineKeyDown(event: KeyboardEvent<HTMLInputElement>, task: PlanTask) {
    if (event.key === 'Enter') {
      event.preventDefault();
      void commitInlineTitleEdit(task);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cancelInlineTitleEdit();
    }
  }

  async function moveMainTaskByOffset(taskId: string, delta: -1 | 1) {
    const idx = plan.main_tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= plan.main_tasks.length) return;
    const nextIds = plan.main_tasks.map((t) => t.id);
    const [moved] = nextIds.splice(idx, 1);
    if (!moved) return;
    nextIds.splice(targetIdx, 0, moved);
    setReorderMenuTaskId(null);
    await onReorderMainTasks(nextIds);
  }

  function handleDragStart(event: DragEvent<HTMLElement>, taskId: string) {
    setDraggingTaskId(taskId);
    setReorderMenuTaskId(null);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', taskId);
  }

  function handleDragOver(event: DragEvent<HTMLElement>, targetTaskId: string) {
    if (!draggingTaskId || draggingTaskId === targetTaskId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dragOverTaskId !== targetTaskId) {
      setDragOverTaskId(targetTaskId);
    }
  }

  async function handleDrop(event: DragEvent<HTMLElement>, targetTaskId: string) {
    event.preventDefault();
    const sourceId = draggingTaskId || event.dataTransfer.getData('text/plain');
    setDraggingTaskId(null);
    setDragOverTaskId(null);
    if (!sourceId || sourceId === targetTaskId) return;
    const fromIdx = plan.main_tasks.findIndex((t) => t.id === sourceId);
    const toIdx = plan.main_tasks.findIndex((t) => t.id === targetTaskId);
    if (fromIdx === -1 || toIdx === -1) return;
    const nextIds = plan.main_tasks.map((t) => t.id);
    const [moved] = nextIds.splice(fromIdx, 1);
    if (!moved) return;
    nextIds.splice(toIdx, 0, moved);
    await onReorderMainTasks(nextIds);
  }

  function handleDragEnd() {
    setDraggingTaskId(null);
    setDragOverTaskId(null);
  }

  async function handleSaveTaskModal(
    taskId: string,
    patch: { title: string; estimated_minutes: number; mental_load: MentalLoadLevel },
  ) {
    await onUpdateTask(taskId, patch);
  }

  async function handleConfirmDeleteTask() {
    if (!pendingDeleteTask) return;
    const targetId = pendingDeleteTask.id;
    await onDeleteTask(targetId);
    setPendingDeleteTaskId(null);
    if (editingModalTaskId === targetId) {
      setEditingModalTaskId(null);
    }
  }

  async function handleSubmitSideTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = quickSideTitle.trim();
    if (trimmed.length < 2 || addingSideTask) return;
    await onAddSideTask(trimmed);
    setQuickSideTitle('');
  }

  return (
    <div
      className={`flex w-full flex-col gap-5 py-2 transition-all duration-300 lg:py-4 ${
        enteringFocus ? 'scale-[0.985] opacity-40' : ''
      }`}
    >
      <section
        style={{ paddingTop: 'var(--uwind-fokus-hero-py)', paddingBottom: 'var(--uwind-fokus-hero-py)' }}
        className="uwind-focus-stage-in relative overflow-hidden rounded-[24px] border border-[#CBE2D9] bg-[linear-gradient(118deg,#DCF0E7_0%,#EBF6F1_56%,#F6F8EC_100%)] px-6 sm:px-8"
      >
        <div
          aria-hidden="true"
          className="uwind-ambient-drift pointer-events-none absolute -right-10 -top-20 h-[280px] w-[340px] rounded-full bg-[#C4E3D7] opacity-65 blur-[65px]"
        />
        <div
          aria-hidden="true"
          className="uwind-ambient-drift pointer-events-none absolute left-[28%] top-4 h-[140px] w-[260px] rounded-full bg-[#FBF1D9] opacity-70 blur-[55px]"
          style={{ animationDelay: '2.4s' }}
        />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center lg:gap-8">
          <div className="min-w-0 flex-1">
            <h1 className="flex flex-wrap items-center gap-2.5 text-[24px] font-bold leading-[1.25] tracking-[-0.02em] text-[#111817] sm:text-[length:var(--uwind-hero-h1-size)]">
              {allTasksDone ? (
                <>
                  <span>Semua target hari ini</span>
                  <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#356059] bg-white pl-2 pr-3.5 text-[13px] font-bold tracking-normal text-[#1E4648]">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#356059] text-[11px] text-white">
                      ✓
                    </span>
                    <span>{completedCount} Selesai</span>
                  </span>
                  <span className="text-[#1E4648]">sudah beres.</span>
                </>
              ) : (
                <>
                  <span>Mulai hari ini,</span>
                  <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#356059] bg-white pl-1.5 pr-3.5 text-[13px] font-bold tracking-normal text-[#1E4648]">
                    <img
                      src={pikoChecklist}
                      alt=""
                      aria-hidden="true"
                      className="h-[28px] w-[28px] object-contain"
                    />
                    <span className="tabular-nums">
                      {completedCount > 0
                        ? `${completedCount}/${orderedQueue.length} Selesai`
                        : `${plan.main_tasks.length > 0 ? plan.main_tasks.length : orderedQueue.length} Tugas`}
                    </span>
                  </span>
                  <span className="text-[#1E4648]">jalan berurutan.</span>
                </>
              )}
            </h1>

            <p className="mt-2.5 max-w-[580px] text-[13.5px] leading-[21px] text-[#2B4644]">
              {allTasksDone
                ? 'Kerja bagus! Semua tugas hari ini sudah selesai. Kamu bisa lanjut Ritual Tutup Hari atau susun curhat baru.'
                : 'Satu tombol untuk langsung memulai semua tugas berurutan sesuai waktunya masing-masing.'}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onNewCurhat}
                className="inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] border border-[#CBE0D8] bg-white px-4 text-[13.5px] font-semibold text-[#111817] shadow-[0_2px_0_#D1E2DC] transition-colors hover:bg-[#F7FAF9]"
              >
                <span className="text-[16px] font-bold leading-none text-[#356059]">+</span>
                <span>Curhat Baru</span>
              </button>

              {allTasksDone && (
                <Link
                  to="/tutup-hari"
                  className="inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] bg-[#356059] px-4 text-[13.5px] font-semibold text-white shadow-[0_2px_0_#203D38] transition-colors hover:bg-[#2A4E48]"
                >
                  <span>Lanjut Tutup Hari</span>
                  <span aria-hidden="true">→</span>
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-6 lg:shrink-0 lg:gap-10">
            <img
              src={pikoChecklist}
              alt="Piko membawa checklist rencana harian"
              width={148}
              height={148}
              className="uwind-piko-bob-calm hidden h-[var(--uwind-fokus-mascot-size)] w-[var(--uwind-fokus-mascot-size)] shrink-0 object-contain md:block lg:-ml-6"
            />

            {allTasksDone ? (
              <button
                type="button"
                disabled
                aria-label="Semua tugas hari ini sudah selesai"
                className="inline-flex h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-[14px] border border-[#B5D5C7] bg-[#DCEEE6] px-6 text-[14.5px] font-bold text-[#234A42] opacity-100 disabled:cursor-default disabled:opacity-100 lg:min-w-[196px] lg:w-auto lg:px-7 lg:text-[15px]"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M5 12.5L10 17.5L19 7.5"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Semua Selesai</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartDayQueue}
                disabled={!nextIncompleteTask || enteringFocus}
                className="group/cta inline-flex h-[48px] w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-[14px] bg-[#356059] px-6 text-[14.5px] font-bold text-white shadow-[0_3px_0_#203D38] transition-all duration-200 hover:-translate-y-[1.5px] hover:bg-[#2A4E48] hover:shadow-[0_6px_16px_rgba(32,61,56,0.28)] active:translate-y-[1px] active:scale-[0.98] disabled:opacity-50 lg:min-w-[196px] lg:w-auto lg:px-7 lg:text-[15px]"
              >
                <svg
                  width="13"
                  height="14"
                  viewBox="0 0 13 14"
                  fill="none"
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover/cta:translate-x-0.5"
                >
                  <path
                    d="M2 1.8C2 1.1 2.75 0.65 3.35 1L11.2 5.65C11.8 6 11.8 6.85 11.2 7.2L3.35 11.85C2.75 12.2 2 11.75 2 11.05V1.8Z"
                    fill="#FFFFFF"
                  />
                </svg>
                <span>
                  {enteringFocus
                    ? 'Membuka Ruang Fokus...'
                    : completedCount > 0 && nextIncompleteNumber > 1
                      ? `Lanjut Tugas #${nextIncompleteNumber}`
                      : 'Mulai Hari Ini'}
                </span>
              </button>
            )}
          </div>
        </div>
      </section>

      {plan.ai_status === 'safety' && (
        <PikoClarificationPanel
          variant="blocking"
          aiStatus="safety"
          summary={plan.ai_summary}
          prompts={[]}
          onSubmitAnswers={() => {}}
          onReset={onNewCurhat}
        />
      )}

      {plan.capacity.warning && (
        <div className="rounded-[16px] border border-[#E9D7AC] bg-[#FBF2E0] px-4 py-3 text-[13px] font-semibold leading-[20px] text-[#6B4812]">
          {plan.capacity.warning}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-[12px] border border-[#EABEB4] bg-[#FBECE8] px-4 py-2.5 text-[13px] font-medium text-[#7D3022]"
        >
          {errorMessage}
        </div>
      )}

      <div
        className="uwind-focus-stage-in mt-1 flex flex-wrap items-center justify-between gap-3"
        style={{ animationDelay: '70ms' }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-[9px] bg-[#E5F2EC]">
            <svg width="16" height="18" viewBox="0 0 16 18" fill="none" aria-hidden="true">
              <rect x="1" y="3" width="14" height="14" rx="3.5" fill="#356059" />
              <rect x="4" y="0.5" width="8" height="4" rx="2" fill="#E5B35C" />
              <rect x="4" y="7.5" width="8" height="1.8" rx="0.9" fill="#FFFFFF" />
              <rect x="4" y="11" width="8" height="1.8" rx="0.9" fill="#FFFFFF" />
              <rect x="4" y="14" width="5" height="1.5" rx="0.75" fill="#E5B35C" />
            </svg>
          </span>
          <h2 className="text-[18px] font-bold leading-[24px] text-[#111817]">
            {plan.main_tasks.length} Tugas Utama
          </h2>
          <span className="text-[13px] text-[#566562]">
            Berjalan berurutan sesuai durasi tiap tugas
          </span>
        </div>

        <span className="inline-flex h-7 items-center rounded-full border border-[#DCE8E6] bg-[#F4F9F7] px-4 text-[11.5px] font-semibold text-[#234A42]">
          Antrean berurutan · {formatCompactDuration(mainMinutes)} fokus utama
        </span>
      </div>

      <div className="flex flex-col gap-3.5">
        {plan.main_tasks.length === 0 && (
          <div className="rounded-[20px] border border-dashed border-[#CBE0D8] bg-[#F7FBF9] px-6 py-8 text-center">
            <p className="text-[15px] font-semibold text-[#111817]">
              Belum ada Tugas Utama untuk hari ini.
            </p>
            <p className="mt-1 text-[13px] text-[#566562]">
              Klik Curhat Baru di atas untuk menyusun ulang rencana bersama Piko.
            </p>
          </div>
        )}

        {plan.main_tasks.map((task, idx) => {
          const isPrimary = idx === 0;
          const isDone = task.status === 'done';
          const isBusy = mutatingTaskId === task.id;
          const isInlineEditing = inlineEditTaskId === task.id;
          const isDragging = draggingTaskId === task.id;
          const isDragOver = dragOverTaskId === task.id;
          const canReorder = plan.main_tasks.length > 1;
          const badge = getMentalLoadBadgeStyle(task.mental_load);
          const sessionInfo = describeTaskSessions(task.estimated_minutes);
          const compactDuration = formatCompactDuration(task.estimated_minutes);

          return (
            <article
              key={task.id}
              draggable={canReorder && !isInlineEditing}
              onDragStart={(e) => handleDragStart(e, task.id)}
              onDragOver={(e) => handleDragOver(e, task.id)}
              onDrop={(e) => void handleDrop(e, task.id)}
              onDragEnd={handleDragEnd}
              style={{ animationDelay: `${110 + idx * 55}ms` }}
              className={`uwind-focus-stage-in group relative flex flex-col justify-between gap-4 rounded-[20px] bg-white px-4 py-[var(--uwind-fokus-card-py)] transition-all duration-200 hover:-translate-y-[1px] sm:flex-row sm:items-center sm:px-5 ${
                isDragOver
                  ? 'border-2 border-[#356059] bg-[#F5FBF8] ring-2 ring-[#356059]/20'
                  : isPrimary
                    ? 'border-[1.5px] border-[#356059] shadow-[0_4px_0_#B9D4CA] hover:shadow-[0_6px_16px_rgba(35,74,66,0.1)]'
                    : 'border border-[#DCE8E6] shadow-[0_4px_0_#DFEBE7] hover:shadow-[0_6px_16px_rgba(35,74,66,0.07)]'
              } ${isDone ? 'opacity-70' : ''} ${isDragging ? 'opacity-50' : ''}`}
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center">
                <div
                  ref={reorderMenuTaskId === task.id ? reorderMenuRef : undefined}
                  className="relative mt-0.5 flex shrink-0 items-center sm:mt-0"
                >
                  <button
                    type="button"
                    aria-label={`Ubah urutan ${task.title}`}
                    aria-haspopup="menu"
                    aria-expanded={reorderMenuTaskId === task.id}
                    title={
                      canReorder
                        ? 'Geser atau klik untuk naikkan/turunkan urutan tugas'
                        : 'Tambahkan tugas lain untuk mengatur urutan'
                    }
                    onClick={() => {
                      if (!canReorder) return;
                      setReorderMenuTaskId((prev) => (prev === task.id ? null : task.id));
                    }}
                    onKeyDown={(e) => {
                      if (!canReorder) return;
                      if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        void moveMainTaskByOffset(task.id, -1);
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        void moveMainTaskByOffset(task.id, 1);
                      }
                    }}
                    className={`inline-flex h-10 w-8 items-center justify-center rounded-[8px] transition-colors sm:h-8 sm:w-7 ${
                      canReorder
                        ? 'cursor-grab text-[#566562] hover:bg-[#EFF5F1] hover:text-[#234A42] active:cursor-grabbing'
                        : 'cursor-default text-[#9BAEA8]'
                    }`}
                  >
                    <svg width="10" height="18" viewBox="0 0 10 18" fill="none" aria-hidden="true">
                      <circle cx="5" cy="3.2" r="1.65" fill="currentColor" />
                      <circle cx="5" cy="9" r="1.65" fill="currentColor" />
                      <circle cx="5" cy="14.8" r="1.65" fill="currentColor" />
                    </svg>
                  </button>

                  {reorderMenuTaskId === task.id && canReorder && (
                    <div
                      role="menu"
                      aria-label={`Pindahkan urutan ${task.title}`}
                      className="uwind-popover-down absolute left-0 top-[calc(100%+6px)] z-40 flex w-[164px] flex-col gap-1 rounded-[12px] border border-[#D4E4DF] bg-white p-1.5 shadow-[0_12px_28px_rgba(17,24,23,0.14)]"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        disabled={idx === 0}
                        onClick={() => void moveMainTaskByOffset(task.id, -1)}
                        className="flex h-8 items-center gap-2 rounded-[8px] px-2.5 text-left text-[12px] font-semibold text-[#111817] transition-colors hover:bg-[#EFF5F1] hover:text-[#234A42] disabled:opacity-40"
                      >
                        <span aria-hidden="true">↑</span>
                        <span>Naikkan urutan</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={idx === plan.main_tasks.length - 1}
                        onClick={() => void moveMainTaskByOffset(task.id, 1)}
                        className="flex h-8 items-center gap-2 rounded-[8px] px-2.5 text-left text-[12px] font-semibold text-[#111817] transition-colors hover:bg-[#EFF5F1] hover:text-[#234A42] disabled:opacity-40"
                      >
                        <span aria-hidden="true">↓</span>
                        <span>Turunkan urutan</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  aria-label={isDone ? `Batal selesai ${task.title}` : `Tandai selesai ${task.title}`}
                  onClick={() => void onToggleTaskDone(task)}
                  className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] border transition-all active:scale-90 sm:mt-0 sm:h-8 sm:w-8 ${
                    isDone
                      ? 'uwind-check-pop border-[#356059] bg-[#356059]'
                      : isPrimary
                        ? 'border-[#356059] bg-white hover:bg-[#EFF5F1]'
                        : 'border-[#A8BCB6] bg-white hover:border-[#356059]'
                  }`}
                >
                  {isDone && (
                    <svg width="13" height="10" viewBox="0 0 13 10" fill="none" aria-hidden="true">
                      <path
                        d="M1.5 5.2L4.8 8.3L11.5 1.7"
                        stroke="#FFFFFF"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </button>

                <div className="ml-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {isPrimary && (
                      <span className="inline-flex h-6 items-center rounded-full bg-[#FBF2E0] px-2.5 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.03em] text-[#6B4812]">
                        PRIORITAS UTAMA
                      </span>
                    )}
                    <span
                      style={{ backgroundColor: badge.bg, color: badge.color }}
                      className="inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-semibold"
                    >
                      {badge.label}
                    </span>
                  </div>

                  {isInlineEditing ? (
                    <input
                      ref={inlineInputRef}
                      type="text"
                      maxLength={200}
                      aria-label="Edit judul tugas"
                      value={inlineTitleDraft}
                      onChange={(e) => setInlineTitleDraft(e.target.value)}
                      onBlur={() => void commitInlineTitleEdit(task)}
                      onKeyDown={(e) => handleInlineKeyDown(e, task)}
                      className={`mt-1.5 w-full rounded-[9px] border border-[#356059] bg-[#F7FAF9] px-2.5 py-1 font-bold text-[#111817] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/30 ${
                        isPrimary ? 'text-[16px] leading-[22px]' : 'text-[15px] leading-[21px]'
                      }`}
                    />
                  ) : (
                    <h3
                      title="Klik 2x untuk ubah judul"
                      onDoubleClick={() => startInlineTitleEdit(task)}
                      className={`mt-1.5 cursor-text font-bold text-[#111817] ${
                        isPrimary ? 'text-[16.5px] leading-[23px]' : 'text-[15.5px] leading-[22px]'
                      } ${isDone ? 'line-through' : ''}`}
                    >
                      {task.title}
                    </h3>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between gap-2 sm:flex-col sm:items-end">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex h-8 items-center rounded-full px-3.5 font-uwind-mono text-[12px] font-bold text-[#234A42] ${
                      isPrimary ? 'bg-[#E5F2EC]' : 'bg-[#F2F7F5]'
                    }`}
                  >
                    {compactDuration}
                  </span>
                  <button
                    type="button"
                    disabled={isBusy}
                    aria-label={`Edit tugas ${task.title}`}
                    title="Edit durasi, beban, dan judul tugas"
                    onClick={() => setEditingModalTaskId(task.id)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#DCE8E4] bg-white text-[#4B5B58] transition-colors hover:border-[#356059] hover:bg-[#EFF5F1] hover:text-[#234A42] sm:h-8 sm:w-8"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    aria-label={`Hapus tugas ${task.title}`}
                    onClick={() => setPendingDeleteTaskId(task.id)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-[#566562] transition-colors hover:bg-[#FBECE8] hover:text-[#7D3022] sm:h-8 sm:w-8 sm:opacity-75 sm:group-hover:opacity-100"
                  >
                    ×
                  </button>
                </div>
                <span className="text-[11.5px] font-medium text-[#566562]">
                  {sessionInfo.subDuration}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      <section
        className="uwind-focus-stage-in mt-1 rounded-[22px] border border-[#DCE8E6] bg-[#F7FBF9] p-5 sm:p-6"
        style={{ animationDelay: '260ms' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[15.5px] font-bold text-[#111817]">Tugas Sampingan</h2>
            <span className="inline-flex h-6 items-center rounded-full bg-[#E5F2EC] px-2.5 text-[11px] font-semibold text-[#234A42]">
              {plan.side_tasks.length} item ringan
            </span>
          </div>
          <p className="text-[12.5px] text-[#566562]">Kerjakan kalau energi masih sisa</p>
        </div>

        {plan.side_tasks.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {plan.side_tasks.map((task, idx) => {
              const isDone = task.status === 'done';
              const isBusy = mutatingTaskId === task.id;
              return (
                <div
                  key={task.id}
                  className={`group flex items-center justify-between gap-3 rounded-[15px] border border-[#DCE8E6] bg-white px-4 py-3.5 shadow-[0_2px_0_#E2ECE8] ${
                    isDone ? 'opacity-70' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <button
                      type="button"
                      disabled={isBusy}
                      aria-label={isDone ? `Batal selesai ${task.title}` : `Tandai selesai ${task.title}`}
                      onClick={() => void onToggleTaskDone(task)}
                      className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] border transition-colors sm:h-8 sm:w-8 ${
                        isDone
                          ? 'border-[#356059] bg-[#356059]'
                          : 'border-[#B4C6C0] bg-white hover:border-[#356059]'
                      }`}
                    >
                      {isDone && (
                        <svg width="11" height="9" viewBox="0 0 13 10" fill="none" aria-hidden="true">
                          <path
                            d="M1.5 5.2L4.8 8.3L11.5 1.7"
                            stroke="#FFFFFF"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </button>

                    <div className="min-w-0">
                      <p
                        className={`text-[13.5px] font-semibold leading-[19px] text-[#111817] ${
                          isDone ? 'line-through' : ''
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="mt-1.5 font-uwind-mono text-[11px] text-[#566562]">
                        Urutan {plan.main_tasks.length + idx + 1} · otomatis setelah utama
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="inline-flex h-7 items-center rounded-full bg-[#F2F7F5] px-3 font-uwind-mono text-[11.5px] font-semibold text-[#234A42]">
                      {task.estimated_minutes} mnt
                    </span>
                    <button
                      type="button"
                      disabled={isBusy}
                      aria-label={`Edit ${task.title}`}
                      title="Edit durasi, beban, dan judul tugas"
                      onClick={() => setEditingModalTaskId(task.id)}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#DCE8E4] bg-white text-[#4B5B58] transition-colors hover:border-[#356059] hover:bg-[#EFF5F1] hover:text-[#234A42] sm:h-8 sm:w-8"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      aria-label={`Hapus ${task.title}`}
                      onClick={() => setPendingDeleteTaskId(task.id)}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-[#566562] transition-colors hover:bg-[#FBECE8] hover:text-[#7D3022] sm:h-8 sm:w-8 sm:opacity-75 sm:group-hover:opacity-100"
                    >
                      ×
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <form
          onSubmit={(e) => void handleSubmitSideTask(e)}
          className="mt-4 flex items-center gap-3 rounded-[14px] border border-[#C9DED7] bg-white px-2.5 py-2"
        >
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[#E5F2EC] text-[16px] font-bold text-[#356059]">
            +
          </span>
          <input
            type="text"
            value={quickSideTitle}
            onChange={(e) => setQuickSideTitle(e.target.value)}
            placeholder="Tambah tugas sampingan cepat..."
            className="min-w-0 flex-1 rounded-[8px] bg-transparent px-1.5 py-1 text-[13.5px] text-[#111817] placeholder:text-[#566562] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]"
          />
          <button
            type="submit"
            disabled={quickSideTitle.trim().length < 2 || addingSideTask}
            className="inline-flex h-[34px] shrink-0 items-center justify-center rounded-[10px] border border-[#CBE0D8] bg-[#F1F8F5] px-5 text-[12.5px] font-semibold text-[#1E4648] shadow-[0_2px_0_#CBE0D8] transition-colors hover:bg-[#E5F2EC] disabled:opacity-50"
          >
            {addingSideTask ? '...' : 'Tambah'}
          </button>
        </form>

        <p className="mt-3 text-[12px] text-[#566562]">
          {allTasksDone
            ? 'Semua tugas hari ini sudah selesai. Kamu bisa menambah tugas sampingan baru atau lanjut ke Ritual Tutup Hari.'
            : 'Cukup tekan tombol mulai di atas, seluruh tugas yang tersisa berjalan berurutan sesuai durasi masing-masing.'}
        </p>
      </section>

      <TaskEditModal
        task={editingModalTask}
        saving={Boolean(editingModalTask && mutatingTaskId === editingModalTask.id)}
        suspended={Boolean(pendingDeleteTask)}
        onClose={() => setEditingModalTaskId(null)}
        onSave={handleSaveTaskModal}
        onRequestDelete={(target) => setPendingDeleteTaskId(target.id)}
      />

      <TaskDeleteConfirmModal
        task={pendingDeleteTask}
        deleting={Boolean(pendingDeleteTask && mutatingTaskId === pendingDeleteTask.id)}
        onCancel={() => setPendingDeleteTaskId(null)}
        onConfirm={handleConfirmDeleteTask}
      />

      {enteringFocus && (
        <div
          aria-live="polite"
          className={`uwind-portal-veil fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 ${
            portalTheme === 'dark'
              ? 'bg-[radial-gradient(circle_at_50%_48%,#1E3530_0%,#152421_60%,#111E1B_100%)] text-[#EDF4F2]'
              : 'bg-[radial-gradient(circle_at_50%_48%,#F3FAF7_0%,#FFFFFF_62%)] text-[#111817]'
          }`}
        >
          <div
            aria-hidden="true"
            className={`uwind-portal-ring h-20 w-20 rounded-full border-[5px] ${
              portalTheme === 'dark' ? 'border-[#7AB399]/70' : 'border-[#5D9B84]/70'
            }`}
          />
          <p
            className={`font-uwind-mono text-[11.5px] font-semibold uppercase tracking-[0.16em] ${
              portalTheme === 'dark' ? 'text-[#9BBDB3]' : 'text-[#4D6D65]'
            }`}
          >
            Memasuki Ruang Fokus...
          </p>
        </div>
      )}
    </div>
  );
}
