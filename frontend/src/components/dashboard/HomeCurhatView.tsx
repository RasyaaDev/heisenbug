import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { DailyPlan, MentalLoadLevel, OnboardingProfile, TaskType } from '../../types/api';
import {
  computeDraftMentalSummary,
  estimateFinishTimeLabel,
  getMentalLoadBadgeStyle,
  getNextStretchTimeLabel,
  getTodayIsoDate,
  normalizeClarifyingPrompts,
  type ClarificationAnswerEntry,
  type DraftManualTask,
} from '../../utils/dashboardUtils';
import { shiftIsoDate } from '../../utils/kalenderStorage';
import { getTutupHariMoodLabel, loadTutupHariByDate } from '../../utils/tutupHariStorage';
import { MentalLoadSegments } from './MentalLoadSegments';
import { PikoClarificationPanel, type ClarificationTurn } from './PikoClarificationPanel';

export type HomeComposerMode = 'curhat' | 'manual';
export type MoodChipId = 'semangat' | 'agak_capek' | 'kepala_penuh';

interface HomeCurhatViewProps {
  firstName: string;
  greeting: string;
  timezone: string;
  mode: HomeComposerMode;
  onModeChange: (mode: HomeComposerMode) => void;
  curhatText: string;
  onCurhatChange: (text: string) => void;
  selectedMood: MoodChipId;
  onMoodChange: (mood: MoodChipId) => void;
  manualDrafts: DraftManualTask[];
  onManualDraftsChange: (next: DraftManualTask[]) => void;
  activePlan: DailyPlan | null;
  clarificationPlan: DailyPlan | null;
  clarificationTurns: ClarificationTurn[];
  submittingClarification: boolean;
  onboardingProfile: OnboardingProfile | null;
  hydrationCount: number;
  onHydrationChange: (count: number) => void;
  submittingManual: boolean;
  errorMessage: string | null;
  onSubmitCurhat: () => void;
  onReplyClarification: (answers: ClarificationAnswerEntry[]) => void;
  onResetClarification: () => void;
  onSubmitManualPlan: (openFokusImmediately: boolean) => void;
  onOpenFokus: () => void;
  onNotifyNotice: (msg: string) => void;
}

const pikoGreeting = '/dashboard/mascots/piko-greeting.png';

const MOOD_CHIPS: Array<{ id: MoodChipId; label: string }> = [
  { id: 'semangat', label: 'Semangat' },
  { id: 'agak_capek', label: 'Agak Capek' },
  { id: 'kepala_penuh', label: 'Kepala Penuh' },
];

const QUICK_PROMPTS = [
  {
    label: 'Kerjaan dan tugas lagi numpuk',
    text: 'Hari ini kegiatanku lagi numpuk banget dan bingung mulai dari mana, bantu pilihkan prioritas utamanya ya.',
  },
  {
    label: 'Butuh fokus ke satu hal dulu',
    text: 'Hari ini aku pengen fokus beresin satu hal paling penting dulu tanpa terdistraksi urusan lain.',
  },
  {
    label: 'Energi hari ini lagi agak rendah',
    text: 'Sebenarnya aku lagi agak capek dari semalam, jadi bantu pilihkan 2 tugas paling penting saja hari ini dengan ritme yang tenang.',
  },
];

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function HomeCurhatView({
  firstName,
  greeting,
  timezone,
  mode,
  onModeChange,
  curhatText,
  onCurhatChange,
  selectedMood,
  onMoodChange,
  manualDrafts,
  onManualDraftsChange,
  activePlan,
  clarificationPlan,
  clarificationTurns,
  submittingClarification,
  onboardingProfile,
  hydrationCount,
  onHydrationChange,
  submittingManual,
  errorMessage,
  onSubmitCurhat,
  onReplyClarification,
  onResetClarification,
  onSubmitManualPlan,
  onOpenFokus,
  onNotifyNotice,
}: HomeCurhatViewProps) {
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskMinutes, setNewTaskMinutes] = useState<number>(25);
  const [newTaskLoad, setNewTaskLoad] = useState<MentalLoadLevel>(3);
  const [newTaskType, setNewTaskType] = useState<TaskType>('main');
  const [recording, setRecording] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const manualInputRef = useRef<HTMLInputElement>(null);
  const curhatRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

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

  const agendaRows: Array<{ time: string; label: string; tone: 'sky' | 'amber' }> = [];
  if (onboardingProfile?.breaks && onboardingProfile.breaks.length > 0) {
    for (const br of onboardingProfile.breaks.slice(0, 2)) {
      agendaRows.push({ time: br.start, label: br.label || 'Istirahat', tone: 'sky' });
    }
  } else {
    agendaRows.push({ time: '12:00', label: 'Istirahat Siang', tone: 'sky' });
  }
  if (activePlan) {
    const timedTask = [...activePlan.main_tasks, ...activePlan.side_tasks].find(
      (t) => t.scheduled_start || t.time_hint.fixed_start || t.time_hint.deadline,
    );
    if (timedTask && agendaRows.length < 2) {
      agendaRows.push({
        time: timedTask.scheduled_start || timedTask.time_hint.fixed_start || timedTask.time_hint.deadline || '14:00',
        label: timedTask.title,
        tone: 'amber',
      });
    }
  }
  if (agendaRows.length < 2) {
    agendaRows.push({
      time: onboardingProfile?.work_end ?? '17:00',
      label: 'Tutup Hari & Jeda Sore',
      tone: 'amber',
    });
  }

  const nextStretchLabel = getNextStretchTimeLabel(
    onboardingProfile?.stretch_interval_minutes ?? 60,
    timezone,
  );

  function handleVoiceToggle() {
    if (recording) {
      recognitionRef.current?.stop();
      setRecording(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      onNotifyNotice('Browser ini belum mendukung Rekam Suara otomatis. Kamu tetap bisa mengetik langsung di sini.');
      return;
    }

    const rec = new Ctor();
    rec.lang = 'id-ID';
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const segment = event.results[i]?.[0]?.transcript ?? '';
        transcript += `${segment} `;
      }
      const cleaned = transcript.trim();
      if (cleaned) {
        const nextText = curhatText.trim() ? `${curhatText.trim()} ${cleaned}` : cleaned;
        onCurhatChange(nextText);
      }
    };
    rec.onerror = () => {
      setRecording(false);
      onNotifyNotice('Gagal menangkap suara. Pastikan izin mikrofon aktif lalu coba lagi ya.');
    };
    rec.onend = () => {
      setRecording(false);
    };

    recognitionRef.current = rec;
    setRecording(true);
    rec.start();
  }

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

  function handleQuickPrompt(text: string) {
    if (clarificationPlan) {
      onResetClarification();
    }
    onCurhatChange(text);
    setTimeout(() => {
      curhatRef.current?.focus();
    }, 0);
  }

  const yesterdayShutdown = loadTutupHariByDate(shiftIsoDate(getTodayIsoDate(timezone), -1));
  const yesterdayMoodText = yesterdayShutdown
    ? getTutupHariMoodLabel(yesterdayShutdown.mood)
    : 'Belum dicatat';

  const showingClarification = mode === 'curhat' && clarificationPlan !== null;

  return (
    <div className="flex w-full flex-col">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <img
            src={pikoGreeting}
            alt="Piko menyapa"
            className="h-14 w-14 shrink-0 object-contain"
          />
          <div>
            <h1 className="text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#111817] sm:text-[28px] sm:leading-[38px]">
              {greeting}, {firstName}
            </h1>
            <p className="mt-0.5 text-[14px] leading-[22px] text-[#566562]">
              {mode === 'curhat'
                ? 'Cerita apa adanya ke Piko, atau langsung susun tugasmu sendiri untuk hari ini.'
                : 'Sudah tahu mau ngerjain apa? Tulis tugas dan durasinya langsung, siap mulai berurutan di Fokus.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/tutup-hari"
            className="inline-flex h-[34px] items-center rounded-full bg-[#E5F2EC] px-4 text-[12px] font-semibold text-[#234A42] transition-colors hover:bg-[#D5EAE0]"
          >
            Kemarin: {yesterdayMoodText}
          </Link>
          {mode === 'manual' ? (
            <span className="inline-flex h-[34px] items-center rounded-full bg-[#E5F2EC] px-4 text-[12px] font-semibold text-[#234A42]">
              Draft: {manualDrafts.length} tugas · {draftSummary.totalMinutes} mnt
            </span>
          ) : (
            <span className="inline-flex h-[34px] items-center rounded-full bg-[#F2F7F5] px-4 text-[12px] font-semibold text-[#111817]">
              Plan hari ini: {totalActiveTasks > 0 ? `${totalActiveTasks} tugas` : 'Belum ada'}
            </span>
          )}
        </div>
      </div>

      <div className="my-5 h-px w-full bg-[#EAF0EE]" />

      <section className="relative overflow-hidden rounded-[24px] bg-[#EFF5F1] p-5 sm:p-8 lg:px-10 lg:py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-20 h-[280px] w-[380px] rounded-full bg-[#C7E2DD] opacity-55 blur-[70px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 top-36 h-[260px] w-[320px] rounded-full bg-[#E0EFEA] opacity-65 blur-[70px]"
        />

        <div className="relative z-10 grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_1px_340px] lg:gap-8">
          <div className="flex min-w-0 flex-col justify-between">
            <div>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <h2 className="text-[20px] font-bold leading-[28px] tracking-[-0.015em] text-[#111817] sm:text-[22px] sm:leading-[30px]">
                    {mode === 'curhat'
                      ? 'Kepala lagi penuh apa hari ini?'
                      : 'Susun tugasmu langsung hari ini'}
                  </h2>
                  <p className="mt-1 text-[14px] leading-[20px] text-[#4B5B58]">
                    {mode === 'curhat'
                      ? 'Tulis bebas atau rekam suara. Piko pilahkan jadi 3 Tugas Utama.'
                      : 'Tulis hingga 3 Tugas Utama & durasinya. Langsung siap jalan berurutan.'}
                  </p>
                </div>

                <div
                  role="tablist"
                  aria-label="Mode susun rencana"
                  className="inline-flex h-10 shrink-0 items-center rounded-[12px] border border-[#D2E2DC] bg-white p-1"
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
              </div>

              {mode === 'curhat' ? (
                showingClarification && clarificationPlan ? (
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
                ) : (
                  <div className="mt-6">
                    <textarea
                      ref={curhatRef}
                      value={curhatText}
                      onChange={(e) => onCurhatChange(e.target.value)}
                      maxLength={4000}
                      rows={7}
                      placeholder="Ceritain apa saja yang lagi memenuhi kepalamu hari ini, bebas pakai bahasa santai..."
                      className="min-h-[196px] w-full resize-none bg-transparent text-[16px] leading-[27px] text-[#111817] placeholder:text-[#697B77] focus:outline-none sm:text-[17px] sm:leading-[29px]"
                    />
                  </div>
                )
              ) : (
                <div className="mt-5 flex flex-col gap-3">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddManualTask();
                    }}
                    className="flex flex-wrap items-center gap-2 rounded-[14px] border border-[#C9DED7] bg-white px-3 py-2 sm:flex-nowrap"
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
                      className="min-w-0 flex-1 bg-transparent px-1.5 py-1.5 text-[13.5px] text-[#111817] placeholder:text-[#6D7E7A] focus:outline-none"
                    />

                    <select
                      aria-label="Durasi tugas"
                      value={newTaskMinutes}
                      onChange={(e) => setNewTaskMinutes(Number(e.target.value))}
                      className="h-9 rounded-[10px] bg-[#F2F7F5] px-2.5 text-[12px] font-semibold text-[#234A42] focus:outline-none"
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
                      className="h-9 rounded-[10px] bg-[#FBF2E0] px-2.5 text-[12px] font-semibold text-[#6B4812] focus:outline-none"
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

                  <div className="flex flex-col gap-2.5">
                    {mainDrafts.length === 0 && sideDrafts.length === 0 && (
                      <div className="rounded-[14px] border border-dashed border-[#C7DDD6] bg-white/70 px-4 py-7 text-center text-[13.5px] text-[#566562]">
                        Belum ada tugas di draft. Ketik tugas pertamamu di kolom atas lalu tekan{' '}
                        <span className="font-semibold text-[#234A42]">+ Tambah</span>.
                      </div>
                    )}

                    {mainDrafts.map((task, idx) => {
                      const badge = getMentalLoadBadgeStyle(task.mental_load);
                      const rankBg =
                        idx === 0 ? '#2E564F' : idx === 1 ? '#FBF2E0' : '#E5F2EC';
                      const rankInk =
                        idx === 0 ? '#F2D08B' : idx === 1 ? '#6B4812' : '#234A42';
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
                              className="inline-flex h-7 items-center rounded-full px-3 text-[11.5px] font-semibold"
                            >
                              {task.mental_load >= 4 ? 'Berat' : badge.label}
                            </span>
                            <span className="inline-flex h-7 items-center rounded-full bg-[#E5F2EC] px-3 font-uwind-mono text-[11.5px] font-semibold text-[#234A42]">
                              {task.estimated_minutes} mnt
                            </span>
                            <button
                              type="button"
                              aria-label={`Hapus ${task.title}`}
                              onClick={() => handleRemoveManualTask(task.id)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#566562] hover:bg-[#F2F7F5] hover:text-[#111817]"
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
                          <span className="inline-flex h-6 items-center rounded-full bg-[#F2F7F5] px-2.5 font-uwind-mono text-[11px] font-semibold text-[#234A42]">
                            {task.estimated_minutes} mnt
                          </span>
                          <button
                            type="button"
                            aria-label={`Hapus ${task.title}`}
                            onClick={() => handleRemoveManualTask(task.id)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#566562] hover:bg-[#F2F7F5]"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mt-4 rounded-[12px] border border-[#EABEB4] bg-[#FBECE8] px-4 py-2.5 text-[13px] font-medium text-[#7D3022]"
              >
                {errorMessage}
              </div>
            )}

            {!showingClarification && (
            <div className="mt-6 border-t border-[#D2E2DC] pt-4">
              {mode === 'curhat' ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleVoiceToggle}
                      className={`inline-flex h-11 items-center gap-2 rounded-[12px] px-4 text-[13px] font-semibold transition-colors ${
                        recording
                          ? 'bg-[#FBECE8] text-[#7D3022]'
                          : 'bg-white text-[#111817] hover:bg-[#F7FAF9]'
                      }`}
                    >
                      {recording ? 'Berhenti Rekam' : 'Rekam Suara'}
                    </button>

                    {MOOD_CHIPS.map((chip) => {
                      const active = selectedMood === chip.id;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          onClick={() => onMoodChange(chip.id)}
                          className={`inline-flex h-9 items-center rounded-full px-3.5 text-[12.5px] font-semibold transition-colors ${
                            active
                              ? 'bg-[#FBF2E0] text-[#6B4812]'
                              : 'bg-white text-[#4B5B58] hover:text-[#111817]'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={onSubmitCurhat}
                    disabled={curhatText.trim().length < 5}
                    className="inline-flex h-12 items-center justify-center rounded-[12px] bg-[#356059] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-[#284C46] disabled:opacity-50"
                  >
                    Ubah Jadi Plan →
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setNewTaskType((prev) => (prev === 'side' && mainDrafts.length < 3 ? 'main' : 'side'));
                        manualInputRef.current?.focus();
                      }}
                      className={`inline-flex h-11 items-center rounded-[12px] px-4 text-[13px] font-semibold transition-colors ${
                        newTaskType === 'side'
                          ? 'border border-[#356059] bg-[#E5F2EC] text-[#234A42]'
                          : 'bg-white text-[#111817] hover:bg-[#F7FAF9]'
                      }`}
                    >
                      {newTaskType === 'side' ? 'Mode: Tugas Sampingan' : '+ Tugas Sampingan'}
                    </button>

                    <span className="text-[12.5px] text-[#566562]">
                      {mainDrafts.length} / 3 Tugas Utama · batas tenang harian
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={manualDrafts.length === 0 || submittingManual}
                      onClick={() => onSubmitManualPlan(false)}
                      className="inline-flex h-11 items-center justify-center rounded-[12px] border border-[#C9DED7] bg-white px-5 text-[13.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F7FAF9] disabled:opacity-50"
                    >
                      {submittingManual ? 'Menyimpan...' : 'Simpan Plan'}
                    </button>
                    <button
                      type="button"
                      disabled={manualDrafts.length === 0 || submittingManual}
                      onClick={() => onSubmitManualPlan(true)}
                      className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[#356059] px-6 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#284C46] disabled:opacity-50"
                    >
                      Simpan &amp; Mulai →
                    </button>
                  </div>
                </div>
              )}
            </div>
            )}
          </div>

          <div className="hidden w-px bg-[#D2E2DC] lg:block" />

          {mode === 'curhat' ? (
            <div className="flex flex-col justify-between gap-6">
              <div>
                {showingClarification ? (
                  <>
                    <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#356059]">
                      TIPS JAWAB KE PIKO
                    </p>
                    <p className="mt-1.5 text-[13px] leading-[20px] text-[#4B5B58]">
                      Sebutkan 1-3 nama kegiatan singkat supaya Piko bisa menakar beban mental dan menyusun prioritas tanpa menebak-nebak.
                    </p>

                    <div className="mt-4 rounded-[14px] border border-[#D4E4DE] bg-white p-3.5 text-[12.5px] leading-[19px] text-[#354643]">
                      <p className="font-semibold text-[#111817]">Pilih saran Piko atau ketik bebas</p>
                      <p className="mt-1">
                        Piko menyesuaikan saran jawaban berdasarkan ceritamu. Kamu bisa klik chip atau langsung tulis versimu sendiri.
                      </p>
                    </div>

                    <p className="mt-5 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#566562]">
                      ATAU COBA CONTOH CURHAT:
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#356059]">
                      BUTUH PEMANTIK?
                    </p>
                    <p className="mt-1.5 text-[13px] text-[#4B5B58]">
                      Pilih satu topik cepat untuk mulai menulis:
                    </p>
                  </>
                )}

                <div className="mt-3.5 flex flex-col gap-3">
                  {QUICK_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleQuickPrompt(item.text)}
                      className="flex min-h-[52px] w-full items-center rounded-[12px] bg-white px-4 py-3 text-left text-[13.5px] font-medium text-[#111817] transition-colors hover:bg-[#F7FAF9]"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-[12px] text-[#4B5B58]">
                Tersimpan otomatis dan privat di perangkatmu.
              </p>
            </div>
          ) : (
            <div className="flex flex-col justify-between gap-4">
              <div>
                <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#356059]">
                  RINGKASAN ANTREAN
                </p>
                <p className="mt-1 text-[13px] text-[#4B5B58]">
                  Estimasi alur fokus berurutan hari ini:
                </p>

                <div className="mt-3.5 flex flex-col gap-3">
                  <div className="flex items-center justify-between rounded-[16px] bg-white p-4">
                    <div>
                      <p className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#566562]">
                        TOTAL DURASI FOKUS
                      </p>
                      <p className="mt-1 text-[24px] font-bold leading-[30px] text-[#111817]">
                        {draftSummary.totalMinutes} mnt
                      </p>
                    </div>
                    <span className="inline-flex h-8 items-center rounded-full bg-[#E5F2EC] px-3 font-uwind-mono text-[11.5px] font-semibold text-[#234A42]">
                      {finishTimeLabel}
                    </span>
                  </div>

                  <div className="rounded-[16px] bg-white p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#566562]">
                        BEBAN MENTAL HARI INI
                      </p>
                      <span className="text-[12px] font-semibold text-[#111817]">
                        {draftSummary.label} · {draftSummary.avgLevel}/5
                      </span>
                    </div>
                    <div className="mt-2.5">
                      <MentalLoadSegments level={draftSummary.avgLevel} />
                    </div>
                    <p className="mt-2.5 text-[12px] text-[#566562]">
                      Sudah termasuk jeda rehat 5 mnt antar sesi.
                    </p>
                  </div>

                  <div className="rounded-[16px] bg-white p-4">
                    <p className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#566562]">
                      CATATAN PIKO
                    </p>
                    <p className="mt-1.5 text-[13px] leading-[20px] text-[#111817]">
                      {draftSummary.note}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-[12px] text-[#4B5B58]">
                Langsung masuk antrean Fokus tanpa proses AI.
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1px_1fr_1px_1fr] lg:gap-7">
        <div className="flex flex-col justify-between py-1">
          <div>
            <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#356059]">
              MENU FOKUS
            </p>
            <h3 className="mt-2 text-[18px] font-bold leading-[24px] text-[#111817]">
              {mode === 'manual' && manualDrafts.length > 0
                ? `${manualDrafts.length} tugas siap dijalankan`
                : totalActiveTasks > 0
                  ? `${totalActiveTasks} tugas aktif hari ini`
                  : 'Belum ada plan aktif'}
            </h3>
            <p className="mt-2 text-[14px] leading-[22px] text-[#566562]">
              {mode === 'manual' && manualDrafts.length > 0
                ? 'Tekan Simpan & Mulai di atas untuk langsung masuk ke antrean Fokus berurutan.'
                : totalActiveTasks > 0
                  ? 'Buka Menu Fokus untuk melihat 3 Tugas Utama dan mulai jalankan satu per satu.'
                  : 'Kirim curhat atau buat tugas langsung di atas untuk menyusun 3 Tugas Utama hari ini.'}
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenFokus}
              className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#F2F7F5] px-4 text-[13px] font-semibold text-[#111817] transition-colors hover:bg-[#E5F2EC]"
            >
              Buka Menu Fokus
            </button>
            {mode === 'curhat' && (
              <button
                type="button"
                onClick={() => onModeChange('manual')}
                className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#DDE7E4] bg-white px-4 text-[13px] font-semibold text-[#111817] transition-colors hover:bg-[#F7FAF9]"
              >
                + Buat Plan Langsung
              </button>
            )}
          </div>
        </div>

        <div className="hidden w-px bg-[#EAF0EE] lg:block" />

        <div className="flex flex-col justify-between py-1">
          <div>
            <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6B4812]">
              AGENDA HARI INI
            </p>
            <h3 className="mt-2 text-[18px] font-bold leading-[24px] text-[#111817]">
              {agendaRows.length} jadwal tersisa
            </h3>

            <div className="mt-3 flex flex-col gap-2">
              {agendaRows.map((row) => (
                <div key={`${row.time}-${row.label}`} className="flex items-center gap-2.5">
                  <span
                    className={`inline-flex h-6 shrink-0 items-center rounded-[6px] px-2 font-uwind-mono text-[11.5px] font-semibold ${
                      row.tone === 'sky'
                        ? 'bg-[#E4F3F7] text-[#1B4F61]'
                        : 'bg-[#FBF2E0] text-[#6B4812]'
                    }`}
                  >
                    {row.time}
                  </span>
                  <span className="truncate text-[13.5px] font-medium text-[#111817]">
                    {row.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5">
            <Link
              to="/kalender"
              className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#F2F7F5] px-4 text-[13px] font-semibold text-[#111817] transition-colors hover:bg-[#E5F2EC]"
            >
              Buka Kalender
            </Link>
          </div>
        </div>

        <div className="hidden w-px bg-[#EAF0EE] lg:block" />

        <div className="flex flex-col justify-between py-1">
          <div>
            <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#1B4F61]">
              REHAT &amp; HIDRASI
            </p>
            <h3 className="mt-2 text-[18px] font-bold leading-[24px] text-[#111817]">
              {hydrationCount} / 6 gelas air hari ini
            </h3>

            <div className="mt-3.5 grid grid-cols-6 gap-2" role="group" aria-label="Catat gelas air hari ini">
              {[1, 2, 3, 4, 5, 6].map((glass) => {
                const filled = glass <= hydrationCount;
                return (
                  <button
                    key={glass}
                    type="button"
                    aria-label={`${glass} gelas air`}
                    onClick={() => onHydrationChange(glass === hydrationCount ? glass - 1 : glass)}
                    className={`h-2 rounded-full transition-colors ${
                      filled ? 'bg-[#2C6E84]' : 'bg-[#DCE8E6] hover:bg-[#C1D8DF]'
                    }`}
                  />
                );
              })}
            </div>

            <p className="mt-3 text-[13.5px] leading-[21px] text-[#566562]">
              Jeda stretch berikutnya pukul {nextStretchLabel}.
            </p>
          </div>

          <div className="mt-5">
            <Link
              to="/rehat"
              className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#F2F7F5] px-4 text-[13px] font-semibold text-[#111817] transition-colors hover:bg-[#E5F2EC]"
            >
              Ruang Rehat
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
