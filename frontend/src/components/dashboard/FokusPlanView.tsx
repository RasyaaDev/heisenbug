import { useMemo, useState, type FormEvent } from 'react';
import type { DailyPlan, OnboardingProfile, PlanTask } from '../../types/api';
import {
  describeTaskSessions,
  formatDayAndShortDate,
  getMentalLoadBadgeStyle,
  getTaskDescriptionLine,
  normalizeClarifyingPrompts,
  type ClarificationAnswerEntry,
} from '../../utils/dashboardUtils';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import { MentalLoadSegments } from './MentalLoadSegments';
import { PikoClarificationPanel } from './PikoClarificationPanel';

interface FokusPlanViewProps {
  plan: DailyPlan;
  onboardingProfile: OnboardingProfile | null;
  timezone: string;
  mutatingTaskId: string | null;
  addingSideTask: boolean;
  submittingClarification: boolean;
  errorMessage: string | null;
  onNewCurhat: () => void;
  onReplyClarification: (answers: ClarificationAnswerEntry[]) => void;
  onStartBotanicalStudio: (taskId?: string) => void;
  onToggleTaskDone: (task: PlanTask) => Promise<void>;
  onAddSideTask: (title: string) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

const pikoChecklist = '/dashboard/mascots/piko-checklist.png';

export function FokusPlanView({
  plan,
  onboardingProfile,
  timezone,
  mutatingTaskId,
  addingSideTask,
  submittingClarification,
  errorMessage,
  onNewCurhat,
  onReplyClarification,
  onStartBotanicalStudio,
  onToggleTaskDone,
  onAddSideTask,
  onDeleteTask,
}: FokusPlanViewProps) {
  const [quickSideTitle, setQuickSideTitle] = useState('');
  const [dismissedClarificationKey, setDismissedClarificationKey] = useState<string | null>(null);
  const clarifyingPrompts = useMemo(() => normalizeClarifyingPrompts(plan), [plan]);
  const clarificationKey = `${plan.id}:${clarifyingPrompts.map((p) => p.question).join('|')}`;
  const showInteractiveClarification =
    plan.ai_status === 'needs_clarification' &&
    clarifyingPrompts.length > 0 &&
    dismissedClarificationKey !== clarificationKey;

  const orderedQueue = useMemo(
    () => [...plan.main_tasks, ...plan.side_tasks],
    [plan.main_tasks, plan.side_tasks],
  );

  const tzLabel = getTimezoneShortLabel(onboardingProfile?.timezone || timezone);
  const workStart = onboardingProfile?.work_start ?? '09:00';
  const workEnd = onboardingProfile?.work_end ?? '17:00';
  const mainMinutes = plan.main_tasks.reduce((sum, t) => sum + t.estimated_minutes, 0);
  const totalMinutes = orderedQueue.reduce((sum, t) => sum + t.estimated_minutes, 0);
  const nextIncompleteTask = orderedQueue.find((t) => t.status !== 'done') ?? null;

  function handleStartDayQueue() {
    const firstTodo = nextIncompleteTask ?? orderedQueue[0] ?? null;
    onStartBotanicalStudio(firstTodo?.id);
  }

  async function handleSubmitSideTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = quickSideTitle.trim();
    if (trimmed.length < 2 || addingSideTask) return;
    await onAddSideTask(trimmed);
    setQuickSideTitle('');
  }

  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-5 py-2 lg:py-5">
      <section className="relative overflow-hidden rounded-[24px] border border-[#CBE2D9] bg-[linear-gradient(118deg,#DCF0E7_0%,#EBF6F1_56%,#F6F8EC_100%)] px-6 py-6 sm:px-8 sm:py-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-20 h-[280px] w-[340px] rounded-full bg-[#C4E3D7] opacity-65 blur-[65px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[28%] top-4 h-[140px] w-[260px] rounded-full bg-[#FBF1D9] opacity-70 blur-[55px]"
        />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <h1 className="flex flex-wrap items-center gap-2.5 text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#111817] sm:text-[30px] sm:leading-[38px]">
              <span>Mulai hari ini,</span>
              <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#356059] bg-white pl-1.5 pr-3.5 text-[13px] font-bold tracking-normal text-[#1E4648]">
                <img
                  src={pikoChecklist}
                  alt=""
                  aria-hidden="true"
                  className="h-[28px] w-[28px] object-contain"
                />
                <span>
                  {plan.main_tasks.length > 0 ? plan.main_tasks.length : orderedQueue.length} Tugas
                </span>
              </span>
              <span className="text-[#1E4648]">jalan berurutan.</span>
            </h1>

            <p className="mt-2.5 max-w-[620px] text-[13.5px] leading-[21px] text-[#2B4644]">
              Satu tombol untuk langsung memulai semua tugas berurutan sesuai waktunya masing-masing.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <span className="inline-flex h-7 items-center rounded-full bg-white px-3.5 text-[11.5px] font-semibold text-[#234A42]">
                {formatDayAndShortDate(plan.plan_date)}
              </span>
              <span className="inline-flex h-7 items-center rounded-full bg-white px-3.5 font-uwind-mono text-[11.5px] font-semibold text-[#566562]">
                Ritme {workStart} - {workEnd} {tzLabel}
              </span>
              <span className="inline-flex h-7 items-center rounded-full bg-[#FBF2E0] px-3.5 text-[11.5px] font-semibold text-[#6B4812]">
                {orderedQueue.length} Tugas · Total {totalMinutes} mnt
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-5 lg:shrink-0">
            <img
              src={pikoChecklist}
              alt="Piko membawa checklist rencana harian"
              className="hidden h-[116px] w-[116px] shrink-0 object-contain md:block"
            />

            <div className="flex w-full flex-row items-center gap-2.5 lg:w-auto lg:flex-col lg:items-end lg:gap-3">
              <button
                type="button"
                onClick={onNewCurhat}
                className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] border border-[#CBE0D8] bg-white px-4 text-[13px] font-semibold text-[#111817] shadow-[0_2px_0_#D1E2DC] transition-colors hover:bg-[#F7FAF9]"
              >
                <span className="text-[16px] font-bold leading-none text-[#356059]">+</span>
                <span>Curhat Baru</span>
              </button>

              <button
                type="button"
                onClick={handleStartDayQueue}
                disabled={orderedQueue.length === 0}
                className="inline-flex h-[46px] flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-[14px] bg-[#356059] px-5 text-[14.5px] font-bold text-white shadow-[0_3px_0_#203D38] transition-colors hover:bg-[#2A4E48] disabled:opacity-50 lg:min-w-[184px] lg:flex-none lg:px-6 lg:text-[15px]"
              >
                <svg width="13" height="14" viewBox="0 0 13 14" fill="none" aria-hidden="true">
                  <path
                    d="M2 1.8C2 1.1 2.75 0.65 3.35 1L11.2 5.65C11.8 6 11.8 6.85 11.2 7.2L3.35 11.85C2.75 12.2 2 11.75 2 11.05V1.8Z"
                    fill="#FFFFFF"
                  />
                </svg>
                <span>Mulai Hari Ini</span>
              </button>
            </div>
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

      {showInteractiveClarification && (
        <PikoClarificationPanel
          variant="inline"
          aiStatus={plan.ai_status}
          summary={plan.ai_summary}
          prompts={clarifyingPrompts}
          submitting={submittingClarification}
          onSubmitAnswers={onReplyClarification}
          onDismissInline={() => setDismissedClarificationKey(clarificationKey)}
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

      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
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
          Antrean berurutan · {mainMinutes} mnt fokus utama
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
          const badge = getMentalLoadBadgeStyle(task.mental_load);
          const sessionInfo = describeTaskSessions(task.estimated_minutes);
          const reasonLine = getTaskDescriptionLine(task, idx);
          const rankStyle =
            idx === 0
              ? { bg: '#356059', ink: '#F2D08B' }
              : idx === 1
                ? { bg: '#FBF2E0', ink: '#6B4812' }
                : { bg: '#E5F2EC', ink: '#234A42' };

          return (
            <article
              key={task.id}
              className={`group flex flex-col justify-between gap-4 rounded-[20px] bg-white px-5 py-4 transition-all sm:flex-row sm:items-center sm:px-[22px] ${
                isPrimary
                  ? 'border-[1.5px] border-[#356059] shadow-[0_4px_0_#B9D4CA]'
                  : 'border border-[#DCE8E6] shadow-[0_4px_0_#DFEBE7]'
              } ${isDone ? 'opacity-70' : ''}`}
            >
              <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
                <button
                  type="button"
                  disabled={isBusy}
                  aria-label={isDone ? `Batal selesai ${task.title}` : `Tandai selesai ${task.title}`}
                  onClick={() => void onToggleTaskDone(task)}
                  className={`mt-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] border transition-colors sm:mt-0 ${
                    isDone
                      ? 'border-[#356059] bg-[#356059]'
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

                <span
                  style={{ backgroundColor: rankStyle.bg, color: rankStyle.ink }}
                  className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[12px] text-[14px] font-bold"
                >
                  #{idx + 1}
                </span>

                <div className="min-w-0 flex-1">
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
                    <span className="text-[11.5px] font-medium text-[#566562]">
                      {sessionInfo.headerEstimate}
                    </span>
                  </div>

                  <h3
                    className={`mt-1.5 font-bold text-[#111817] ${
                      isPrimary ? 'text-[16.5px] leading-[23px]' : 'text-[15.5px] leading-[22px]'
                    } ${isDone ? 'line-through' : ''}`}
                  >
                    {task.title}
                  </h3>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                    <MentalLoadSegments level={task.mental_load} compact />
                    <span className="text-[11.5px] font-semibold text-[#234A42]">
                      {task.mental_load}/5
                    </span>
                    <span className="truncate text-[12.5px] text-[#566562]">{reasonLine}</span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between gap-2 sm:flex-col sm:items-end">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex h-8 items-center rounded-full px-4 text-[12px] font-semibold text-[#234A42] ${
                      isPrimary ? 'bg-[#E5F2EC]' : 'bg-[#F2F7F5]'
                    }`}
                  >
                    Urutan {idx + 1} · {task.estimated_minutes} mnt
                  </span>
                  <button
                    type="button"
                    disabled={isBusy}
                    aria-label={`Hapus tugas ${task.title}`}
                    onClick={() => void onDeleteTask(task.id)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#8B9B97] opacity-0 transition-opacity hover:bg-[#FBECE8] hover:text-[#7D3022] focus-visible:opacity-100 group-hover:opacity-100"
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

      <section className="mt-1 rounded-[22px] border border-[#DCE8E6] bg-[#F7FBF9] p-5 sm:p-6">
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
                      className={`mt-0.5 inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[6px] border transition-colors ${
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
                      aria-label={`Hapus ${task.title}`}
                      onClick={() => void onDeleteTask(task.id)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#8B9B97] opacity-0 transition-opacity hover:bg-[#FBECE8] hover:text-[#7D3022] focus-visible:opacity-100 group-hover:opacity-100"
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
            className="min-w-0 flex-1 bg-transparent text-[13.5px] text-[#111817] placeholder:text-[#566562] focus:outline-none"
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
          Cukup tekan Mulai Hari Ini sekali di atas, seluruh tugas berjalan berurutan sesuai durasi
          masing-masing.
        </p>
      </section>
    </div>
  );
}
