import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { DailyPlan, MentalLoadLevel, TaskType } from '../../types/api';
import {
  computeDraftMentalSummary,
  estimateFinishTimeLabel,
  getMentalLoadBadgeStyle,
  useTodayIsoDate,
  normalizeClarifyingPrompts,
  type ClarificationAnswerEntry,
  type DraftManualTask,
} from '../../utils/dashboardUtils';
import { shiftIsoDate } from '../../utils/kalenderStorage';
import { getTutupHariMoodLabel, loadTutupHariByDate } from '../../utils/tutupHariStorage';
import { MentalLoadSegments } from './MentalLoadSegments';
import { PikoClarificationPanel, type ClarificationTurn } from './PikoClarificationPanel';

export type HomeComposerMode = 'curhat' | 'manual';

interface HomeCurhatViewProps {
  firstName: string;
  greeting: string;
  timezone: string;
  mode: HomeComposerMode;
  onModeChange: (mode: HomeComposerMode) => void;
  curhatText: string;
  onCurhatChange: (text: string) => void;
  manualDrafts: DraftManualTask[];
  onManualDraftsChange: (next: DraftManualTask[]) => void;
  activePlan: DailyPlan | null;
  clarificationPlan: DailyPlan | null;
  clarificationTurns: ClarificationTurn[];
  submittingClarification: boolean;
  submittingManual: boolean;
  errorMessage: string | null;
  onSubmitCurhat: () => void;
  onReplyClarification: (answers: ClarificationAnswerEntry[]) => void;
  onResetClarification: () => void;
  onSubmitManualPlan: (openFokusImmediately: boolean) => void;
}

const pikoGreeting = '/dashboard/mascots/piko-greeting.png';

export function HomeCurhatView({
  firstName,
  greeting,
  timezone,
  mode,
  onModeChange,
  curhatText,
  onCurhatChange,
  manualDrafts,
  onManualDraftsChange,
  activePlan,
  clarificationPlan,
  clarificationTurns,
  submittingClarification,
  submittingManual,
  errorMessage,
  onSubmitCurhat,
  onReplyClarification,
  onResetClarification,
  onSubmitManualPlan,
}: HomeCurhatViewProps) {
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskMinutes, setNewTaskMinutes] = useState<number>(25);
  const [newTaskLoad, setNewTaskLoad] = useState<MentalLoadLevel>(3);
  const [newTaskType, setNewTaskType] = useState<TaskType>('main');

  const manualInputRef = useRef<HTMLInputElement>(null);

  const mainDrafts = manualDrafts.filter((t) => t.task_type === 'main');
  const sideDrafts = manualDrafts.filter((t) => t.task_type === 'side');
  const draftSummary = computeDraftMentalSummary(manualDrafts);
  const finishTimeLabel = estimateFinishTimeLabel(
    draftSummary.totalMinutes,
    manualDrafts.length,
    timezone,
  );

  const totalActiveTasks = activePlan
    ? activePlan.main_tasks.length + activePlan.side_tasks.length
    : 0;

  function handleAddManualTask() {
    const trimmed = newTaskTitle.trim();
    if (trimmed.length < 2) {
      manualInputRef.current?.focus();
      return;
    }
    const targetType: TaskType =
      newTaskType === 'main' && mainDrafts.length >= 3 ? 'side' : newTaskType;
    const created: DraftManualTask = {
      id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: trimmed,
      task_type: targetType,
      mental_load: newTaskLoad,
      estimated_minutes: newTaskMinutes,
    };
    onManualDraftsChange([...manualDrafts, created]);
    setNewTaskTitle('');
    if (targetType === 'main' && mainDrafts.length + 1 >= 3) {
      setNewTaskType('side');
    }
    manualInputRef.current?.focus();
  }

  function handleRemoveManualTask(id: string) {
    const remaining = manualDrafts.filter((item) => item.id !== id);
    onManualDraftsChange(remaining);
    if (remaining.filter((item) => item.task_type === 'main').length < 3) {
      setNewTaskType('main');
    }
  }

  const todayIso = useTodayIsoDate(timezone);
  const yesterdayShutdown = useMemo(
    () => loadTutupHariByDate(shiftIsoDate(todayIso, -1)),
    [todayIso],
  );
  const yesterdayMoodText = yesterdayShutdown
    ? getTutupHariMoodLabel(yesterdayShutdown.mood)
    : 'Belum dicatat';

  const showingClarification = mode === 'curhat' && clarificationPlan !== null;

  const modeSwitcher = (
    <div
      role="tablist"
      aria-label="Mode susun rencana"
      className="inline-flex h-10 shrink-0 items-center rounded-[12px] border border-[#D4E4DE] bg-white p-1"
    >
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'curhat'}
        onClick={() => onModeChange('curhat')}
        className={`inline-flex h-8 items-center rounded-[9px] px-3.5 text-[12.5px] font-semibold transition-colors ${
          mode === 'curhat'
            ? 'bg-[#356059] text-white'
            : 'text-[#4B5B58] hover:text-[#111817]'
        }`}
      >
        Curhat ke Piko
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'manual'}
        onClick={() => onModeChange('manual')}
        className={`inline-flex h-8 items-center rounded-[9px] px-3.5 text-[12.5px] font-semibold transition-colors ${
          mode === 'manual'
            ? 'bg-[#356059] text-white'
            : 'text-[#4B5B58] hover:text-[#111817]'
        }`}
      >
        Langsung Buat Plan
      </button>
    </div>
  );

  return (
    <div className="flex w-full flex-1 flex-col items-center px-1 pb-6 pt-2">
      <div
        className={`my-auto flex w-full flex-col items-center transition-all ${
          mode === 'manual'
            ? 'max-w-[var(--uwind-curhat-manual-max-w)]'
            : 'max-w-[var(--uwind-curhat-max-w)]'
        }`}
      >
        <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
          <img
            src={pikoGreeting}
            alt="Piko menyapa"
            className="h-11 w-11 shrink-0 object-contain"
          />
          <span className="inline-flex h-8 items-center rounded-[12px] bg-[#E8F3EE] px-3 text-[12.5px] font-semibold text-[#234A42]">
            {greeting}, {firstName}
          </span>
          <Link
            to="/tutup-hari"
            className="inline-flex h-8 items-center rounded-[12px] bg-[#F4F8F6] px-3 text-[12px] font-medium text-[#4B5B58] transition-colors hover:bg-[#E5F2EC] hover:text-[#234A42]"
          >
            Kemarin: {yesterdayMoodText}
          </Link>
          {mode === 'manual' ? (
            <span className="inline-flex h-8 items-center rounded-[12px] bg-[#F4F8F6] px-3 text-[12px] font-medium text-[#4B5B58]">
              Draft: {manualDrafts.length} tugas · {draftSummary.totalMinutes} mnt
            </span>
          ) : totalActiveTasks > 0 ? (
            <Link
              to="/fokus"
              className="inline-flex h-8 items-center rounded-[12px] bg-[#E8F3EE] px-3 text-[12px] font-semibold text-[#234A42] transition-colors hover:bg-[#D6EAE1]"
            >
              Plan hari ini: {totalActiveTasks} tugas →
            </Link>
          ) : (
            <span className="inline-flex h-8 items-center rounded-[12px] bg-[#F4F8F6] px-3 text-[12px] font-medium text-[#4B5B58]">
              Plan hari ini: Belum ada
            </span>
          )}
        </div>

        <h1 className="text-center text-[28px] font-bold leading-[1.24] tracking-[-0.025em] text-[#111817] sm:text-[length:var(--uwind-hero-h1-size)]">
          {mode === 'curhat'
            ? 'Kepala lagi penuh apa hari ini?'
            : 'Susun tugasmu langsung hari ini'}
        </h1>

        <p className="mt-2 max-w-[540px] text-center text-[14px] leading-[21px] text-[#566562]">
          {mode === 'curhat'
            ? 'Cerita apa adanya ke Piko. Piko pilahkan jadi 3 Tugas Utama.'
            : 'Tulis hingga 3 Tugas Utama dan durasinya, siap mulai berurutan di Ruang Fokus.'}
        </p>

        <div className="mt-5 flex justify-center">{modeSwitcher}</div>

        {mode === 'curhat' ? (
          showingClarification && clarificationPlan ? (
            <section className="mt-6 w-full rounded-[16px] border border-[#D4E4DE] bg-[#F5FAF7] p-5 shadow-[0_12px_34px_rgba(23,54,48,0.06)] sm:p-6">
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#356059]">
                  Klarifikasi Piko
                </span>
              </div>

              <PikoClarificationPanel
                variant="blocking"
                aiStatus={clarificationPlan.ai_status}
                summary={clarificationPlan.ai_summary}
                prompts={normalizeClarifyingPrompts(clarificationPlan)}
                turns={clarificationTurns}
                submitting={submittingClarification}
                onSubmitAnswers={onReplyClarification}
                onReset={onResetClarification}
                onSwitchManual={() => {
                  onResetClarification();
                  onModeChange('manual');
                }}
              />

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-4 rounded-[12px] border border-[#EABEB4] bg-[#FBECE8] px-4 py-2.5 text-[13px] font-medium text-[#7D3022]"
                >
                  {errorMessage}
                </div>
              )}
            </section>
          ) : (
            <section className="mt-7 w-full rounded-[16px] border border-[#D4E4DE] bg-[#F6FAF8] p-4 shadow-[0_12px_36px_rgba(23,54,48,0.06)] transition-all focus-within:border-[#356059] focus-within:bg-white focus-within:shadow-[0_16px_42px_rgba(23,54,48,0.09)] sm:p-5">
              <textarea
                value={curhatText}
                onChange={(e) => onCurhatChange(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && curhatText.trim().length >= 5) {
                    e.preventDefault();
                    onSubmitCurhat();
                  }
                }}
                maxLength={4000}
                rows={4}
                placeholder="Ceritain apa saja yang lagi memenuhi kepalamu hari ini, bebas pakai bahasa santai..."
                className="min-h-[var(--uwind-curhat-textarea-min-h)] w-full resize-none border-0 bg-transparent p-0 text-[15.5px] leading-[26px] text-[#111817] placeholder:text-[#5C6E6A] shadow-none outline-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 sm:text-[16px] sm:leading-[27px]"
              />

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-3 rounded-[12px] border border-[#EABEB4] bg-[#FBECE8] px-3.5 py-2.5 text-[13px] font-medium text-[#7D3022]"
                >
                  {errorMessage}
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-end gap-3 border-t border-[#E3ECE9] pt-3.5">
                <button
                  type="button"
                  onClick={onSubmitCurhat}
                  disabled={curhatText.trim().length < 5}
                  className="inline-flex h-10 items-center justify-center rounded-[12px] bg-[#356059] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#284C46] disabled:opacity-45"
                >
                  Ubah Jadi Plan →
                </button>
              </div>
            </section>
          )
        ) : (
          <section className="mt-7 w-full rounded-[16px] border border-[#D4E4DE] bg-[#F6FAF8] p-4 shadow-[0_12px_34px_rgba(23,54,48,0.06)] sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12.5px] font-medium text-[#566562]">
                {mainDrafts.length} / 3 Tugas Utama · batas tenang harian
              </span>
              <button
                type="button"
                onClick={() => {
                  setNewTaskType((prev) =>
                    prev === 'side' && mainDrafts.length < 3 ? 'main' : 'side',
                  );
                  manualInputRef.current?.focus();
                }}
                className={`inline-flex h-8 items-center rounded-[10px] px-3 text-[12px] font-semibold transition-colors ${
                  newTaskType === 'side'
                    ? 'border border-[#356059] bg-[#E5F2EC] text-[#234A42]'
                    : 'border border-[#D4E4DE] bg-white text-[#111817] hover:bg-[#F7FAF9]'
                }`}
              >
                {newTaskType === 'side' ? 'Mode: Tugas Sampingan' : '+ Tugas Sampingan'}
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddManualTask();
              }}
              className="flex flex-wrap items-center gap-2 rounded-[14px] border border-[#C9DED7] bg-white px-3 py-2 transition-colors focus-within:border-[#356059] sm:flex-nowrap"
            >
              <input
                ref={manualInputRef}
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder={
                  newTaskType === 'side'
                    ? '+ Tambah tugas sampingan (opsional)...'
                    : '+ Tambah tugas baru (cth: Review materi presentasi tim)...'
                }
                className="min-w-0 flex-1 border-0 bg-transparent px-1.5 py-1.5 text-[13.5px] text-[#111817] placeholder:text-[#5C6E6A] outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0"
              />

              <select
                aria-label="Durasi tugas"
                value={newTaskMinutes}
                onChange={(e) => setNewTaskMinutes(Number(e.target.value))}
                className="h-9 rounded-[10px] bg-[#F2F7F5] px-2.5 text-[12px] font-semibold text-[#234A42] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]"
              >
                <option value={15}>15 mnt</option>
                <option value={25}>25 mnt</option>
                <option value={35}>35 mnt</option>
                <option value={50}>50 mnt</option>
                <option value={60}>60 mnt</option>
                <option value={90}>90 mnt</option>
              </select>

              <select
                aria-label="Beban mental tugas"
                value={newTaskLoad}
                onChange={(e) => setNewTaskLoad(Number(e.target.value) as MentalLoadLevel)}
                className="h-9 rounded-[10px] bg-[#FBF2E0] px-2.5 text-[12px] font-semibold text-[#6B4812] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]"
              >
                <option value={2}>Ringan</option>
                <option value={3}>Sedang</option>
                <option value={4}>Berat</option>
              </select>

              <button
                type="submit"
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E5F2EC] px-3.5 text-[12.5px] font-semibold text-[#234A42] transition-colors hover:bg-[#D5EAE0]"
              >
                + Tambah
              </button>
            </form>

            <div className="mt-3 flex flex-col gap-2.5">
              {mainDrafts.length === 0 && sideDrafts.length === 0 && (
                <div className="rounded-[14px] border border-dashed border-[#C7DDD6] bg-white/75 px-4 py-6 text-center text-[13.5px] text-[#566562]">
                  Belum ada tugas di draft. Ketik tugas pertamamu di kolom atas lalu tekan{' '}
                  <span className="font-semibold text-[#234A42]">+ Tambah</span>.
                </div>
              )}

              {mainDrafts.map((task, idx) => {
                const badge = getMentalLoadBadgeStyle(task.mental_load);
                const rankBg = idx === 0 ? '#2E564F' : idx === 1 ? '#FBF2E0' : '#E5F2EC';
                const rankInk = idx === 0 ? '#F2D08B' : idx === 1 ? '#6B4812' : '#234A42';
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 rounded-[14px] border border-[#DCE8E6] bg-white px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        style={{ backgroundColor: rankBg, color: rankInk }}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-[12.5px] font-bold"
                      >
                        #{idx + 1}
                      </span>
                      <span className="truncate text-[14px] font-semibold text-[#111817]">
                        {task.title}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        style={{ backgroundColor: badge.bg, color: badge.color }}
                        className="inline-flex h-7 items-center rounded-[10px] px-2.5 text-[11.5px] font-semibold"
                      >
                        {task.mental_load >= 4 ? 'Berat' : badge.label}
                      </span>
                      <span className="inline-flex h-7 items-center rounded-[10px] bg-[#E5F2EC] px-2.5 font-uwind-mono text-[11.5px] font-semibold text-[#234A42]">
                        {task.estimated_minutes} mnt
                      </span>
                      <button
                        type="button"
                        aria-label={`Hapus ${task.title}`}
                        onClick={() => handleRemoveManualTask(task.id)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-[#566562] hover:bg-[#F2F7F5] hover:text-[#111817] sm:h-8 sm:w-8"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                );
              })}

              {sideDrafts.map((task, idx) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 rounded-[14px] border border-[#E6EFEC] bg-white/85 px-3.5 py-2"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-7 items-center rounded-[8px] bg-[#F2F7F5] px-2 text-[11px] font-semibold text-[#566562]">
                      Sampingan {idx + 1}
                    </span>
                    <span className="truncate text-[13.5px] font-medium text-[#111817]">
                      {task.title}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="inline-flex h-6 items-center rounded-[8px] bg-[#F2F7F5] px-2.5 font-uwind-mono text-[11px] font-semibold text-[#234A42]">
                      {task.estimated_minutes} mnt
                    </span>
                    <button
                      type="button"
                      aria-label={`Hapus ${task.title}`}
                      onClick={() => handleRemoveManualTask(task.id)}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-[#566562] hover:bg-[#F2F7F5] sm:h-8 sm:w-8"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {manualDrafts.length > 0 && (
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-[12px] border border-[#E2ECE9] bg-white px-3.5 py-3">
                  <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-[#566562]">
                    Total Durasi Fokus
                  </p>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="text-[18px] font-bold text-[#111817]">
                      {draftSummary.totalMinutes} mnt
                    </span>
                    <span className="font-uwind-mono text-[11px] font-semibold text-[#234A42]">
                      {finishTimeLabel}
                    </span>
                  </div>
                </div>

                <div className="rounded-[12px] border border-[#E2ECE9] bg-white px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-[#566562]">
                      Beban Mental
                    </p>
                    <span className="text-[11.5px] font-semibold text-[#111817]">
                      {draftSummary.label} · {draftSummary.avgLevel}/5
                    </span>
                  </div>
                  <div className="mt-2">
                    <MentalLoadSegments level={draftSummary.avgLevel} />
                  </div>
                </div>

                <div className="rounded-[12px] border border-[#E2ECE9] bg-white px-3.5 py-3">
                  <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-[#566562]">
                    Catatan Piko
                  </p>
                  <p className="mt-1 line-clamp-2 text-[12px] leading-[17px] text-[#354643]">
                    {draftSummary.note}
                  </p>
                </div>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="mt-3 rounded-[12px] border border-[#EABEB4] bg-[#FBECE8] px-4 py-2.5 text-[13px] font-medium text-[#7D3022]"
              >
                {errorMessage}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-end gap-3 border-t border-[#E3ECE9] pt-3.5">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={manualDrafts.length === 0 || submittingManual}
                  onClick={() => onSubmitManualPlan(false)}
                  className="inline-flex h-10 items-center justify-center rounded-[12px] border border-[#C9DED7] bg-white px-4 text-[13px] font-semibold text-[#111817] transition-colors hover:bg-[#F7FAF9] disabled:opacity-50"
                >
                  {submittingManual ? 'Menyimpan...' : 'Simpan Plan'}
                </button>
                <button
                  type="button"
                  disabled={manualDrafts.length === 0 || submittingManual}
                  onClick={() => onSubmitManualPlan(true)}
                  className="inline-flex h-10 items-center justify-center rounded-[12px] bg-[#356059] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#284C46] disabled:opacity-50"
                >
                  Simpan &amp; Mulai →
                </button>
              </div>
            </div>
          </section>
        )}

        <p className="mt-3.5 text-center text-[12px] text-[#697B77]">
          {mode === 'curhat'
            ? 'Tersimpan otomatis dan privat di perangkatmu. Tekan Ctrl+Enter untuk langsung kirim.'
            : 'Langsung masuk antrean Ruang Fokus tanpa proses AI.'}
        </p>
      </div>
    </div>
  );
}
