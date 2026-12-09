import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useAppShell } from '../layouts/AppLayout';
import { ApiClientError, getPlanByDate } from '../lib/api';
import type { DailyPlan, PlanTask } from '../types/api';
import {
  formatFullIndonesianDate,
  getFirstName,
  getTodayIsoDate,
} from '../utils/dashboardUtils';
import {
  formatDdMmYyyy,
  hhmmToMinutes,
  minutesToHhmm,
  shiftIsoDate,
  upsertCustomCalendarEvent,
} from '../utils/kalenderStorage';
import { getTimezoneShortLabel, normalizeHhmm } from '../utils/onboardingUtils';
import { formatCurrentClock } from '../utils/rehatStorage';
import {
  TUTUP_HARI_MOOD_OPTIONS,
  getTutupHariMoodLabel,
  loadTutupHariByDate,
  saveTutupHariRecord,
  type TutupHariMoodId,
  type TutupHariRecord,
} from '../utils/tutupHariStorage';

const pikoGoodnight = '/tutup-hari/mascots/piko-goodnight.png';

export function TutupHariPage() {
  const { user, onboardingProfile } = useAuth();
  const { setShellConfig, showNotice } = useAppShell();

  const timezone = onboardingProfile?.timezone || user?.timezone || 'Asia/Jakarta';
  const todayIso = useMemo(() => getTodayIsoDate(timezone), [timezone]);
  const tomorrowIso = useMemo(() => shiftIsoDate(todayIso, 1), [todayIso]);
  const fullDateLabel = useMemo(() => formatFullIndonesianDate(todayIso), [todayIso]);
  const tzLabel = getTimezoneShortLabel(timezone);
  const workStart = normalizeHhmm(onboardingProfile?.work_start, '09:00');
  const workEnd = normalizeHhmm(onboardingProfile?.work_end, '17:00');

  const [loadingPlan, setLoadingPlan] = useState(true);
  const [todayPlan, setTodayPlan] = useState<DailyPlan | null>(null);
  const [savedRecord, setSavedRecord] = useState<TutupHariRecord | null>(() =>
    loadTutupHariByDate(todayIso),
  );
  const [editing, setEditing] = useState<boolean>(() => loadTutupHariByDate(todayIso) === null);
  const [selectedMood, setSelectedMood] = useState<TutupHariMoodId>(
    () => loadTutupHariByDate(todayIso)?.mood ?? 'lega',
  );
  const [reflection, setReflection] = useState<string>(
    () => loadTutupHariByDate(todayIso)?.reflection ?? '',
  );
  const [movedIds, setMovedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const existing = loadTutupHariByDate(todayIso);
    setSavedRecord(existing);
    setEditing(existing === null);
    if (existing) {
      setSelectedMood(existing.mood);
      setReflection(existing.reflection);
    }
  }, [todayIso]);

  useEffect(() => {
    setShellConfig({
      activeNav: null,
      showTopBar: true,
      dateLabel: fullDateLabel,
      onSelectNav: undefined,
    });
  }, [setShellConfig, fullDateLabel]);

  useEffect(() => {
    let active = true;
    async function fetchTodayPlan() {
      setLoadingPlan(true);
      try {
        const res = await getPlanByDate(todayIso);
        if (active) setTodayPlan(res.data.plan);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 404) {
          setTodayPlan(null);
        } else {
          setTodayPlan(null);
        }
      } finally {
        if (active) setLoadingPlan(false);
      }
    }
    void fetchTodayPlan();
    return () => {
      active = false;
    };
  }, [todayIso]);

  if (!user) {
    return null;
  }

  const firstName = user.piko_nickname?.trim() || getFirstName(user.nama);
  const mainTasks = todayPlan?.main_tasks ?? [];
  const sideTasks = todayPlan?.side_tasks ?? [];
  const allTasks: PlanTask[] = [...mainTasks, ...sideTasks];
  const completedMainTasks = mainTasks.filter((t) => t.status === 'done');
  const completedAnyTasks = allTasks.filter((t) => t.status === 'done');
  const remainingTasks = allTasks.filter((t) => t.status !== 'done');
  const displayCompleted = completedMainTasks.length > 0 ? completedMainTasks : completedAnyTasks;

  const carryStartLabel = minutesToHhmm(hhmmToMinutes(workStart) + 30);

  function handleMoveTaskToTomorrow(task: PlanTask, indexOffset: number) {
    if (movedIds[task.id]) return;
    const baseStartM = hhmmToMinutes(workStart) + 30 + indexOffset * 60;
    const duration = Math.max(25, Math.min(90, task.estimated_minutes));
    upsertCustomCalendarEvent({
      title: task.title,
      date: tomorrowIso,
      startTime: minutesToHhmm(baseStartM),
      endTime: minutesToHhmm(baseStartM + duration),
      category: 'fokus',
      mentalLoad: task.mental_load,
      note: `Dipindahkan tenang dari Ritual Tutup Hari ${formatDdMmYyyy(todayIso)}.`,
      subtitleTag: 'Pindahan Kemarin',
    });
    setMovedIds((prev) => ({ ...prev, [task.id]: true }));
    showNotice(`"${task.title}" aman dipindahkan ke Kalender besok (${formatDdMmYyyy(tomorrowIso)}).`);
  }

  function handleSaveShutdown() {
    const movedTitles = remainingTasks
      .filter((t) => movedIds[t.id])
      .map((t) => t.title);
    const clock = formatCurrentClock(timezone);
    const record = saveTutupHariRecord({
      date: todayIso,
      mood: selectedMood,
      reflection: reflection.trim(),
      completedAt: new Date().toISOString(),
      completedTimeLabel: clock,
      movedTaskTitles: movedTitles,
    });
    setSavedRecord(record);
    setEditing(false);
    showNotice('Ritual Tutup Hari tersimpan. Ekspresi & refleksimu sudah disinkronkan ke Insight.');
  }

  if (!editing && savedRecord) {
    const moodLabel = getTutupHariMoodLabel(savedRecord.mood);
    return (
      <div className="mx-auto flex w-full max-w-[1120px] flex-col">
        <div>
          <h1 className="text-[24px] font-bold leading-[30px] tracking-[-0.015em] text-[#111817]">
            Tutup Hari
          </h1>
          <p className="mt-1 font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[#2F5952]">
            MODE SENYAP AKTIF SAMPAI {workStart} {tzLabel}
          </p>
        </div>

        <section className="mt-5 flex min-h-[640px] flex-col items-center justify-center rounded-[24px] bg-[#EEF5F0] px-6 py-14 text-center sm:px-10">
          <img
            src={pikoGoodnight}
            alt="Piko beristirahat dengan minuman hangat"
            className="h-[188px] w-[188px] object-contain"
          />

          <p className="mt-4 font-uwind-mono text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#2F5952]">
            HARI INI SELESAI · {savedRecord.completedTimeLabel} {tzLabel}
          </p>

          <h2 className="mt-3 text-[32px] font-bold leading-[40px] tracking-[-0.02em] text-[#111817] sm:text-[38px] sm:leading-[46px]">
            Sampai besok, {firstName}.
          </h2>

          <p className="mt-3 max-w-[540px] text-[14.5px] leading-[23px] text-[#4E605C]">
            Terima kasih sudah menjaga ritme fokus dan memberi waktu istirahat buat dirimu sendiri hari ini.
          </p>

          <div className="mt-8 w-full max-w-[660px] rounded-[16px] border border-[#E0ECE7] bg-white px-6 py-5 text-left shadow-xs">
            <p className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#2F5952]">
              YANG BIKIN LEGA HARI INI · PERASAAN: {moodLabel.toUpperCase()}
            </p>
            <p className="mt-2 text-[14.5px] leading-[23px] text-[#111817]">
              {savedRecord.reflection
                ? `"${savedRecord.reflection}"`
                : `Hari ini ditutup dengan rasa ${moodLabel.toLowerCase()}. Waktunya lepas sejenak dari layar dan memulihkan energi.`}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex h-10 items-center justify-center rounded-[11px] border border-[#CFE0D9] bg-white px-4 text-[13px] font-semibold text-[#234A42] transition-colors hover:bg-[#F7FAF9]"
            >
              Ubah Catatan Tutup Hari
            </button>
            <Link
              to="/insight"
              className="inline-flex h-10 items-center justify-center rounded-[11px] bg-[#2F5952] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#244741]"
            >
              Lihat Insight Mingguan
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col">
      <div>
        <h1 className="text-[24px] font-bold leading-[30px] tracking-[-0.015em] text-[#111817]">
          Ritual Tutup Hari
        </h1>
        <p className="mt-1 font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[#2F5952]">
          {workEnd} {tzLabel} · BATAS KERJA SELESAI
        </p>
      </div>

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_236px]">
        <section className="flex flex-col gap-4 rounded-[22px] border border-[#E5EEEC] bg-white p-5 sm:p-6">
          <div className="rounded-[16px] bg-[#E5F2EC] px-5 py-4">
            <p className="font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#234A42]">
              1 · YANG BERES HARI INI ({displayCompleted.length} TUGAS)
            </p>
            {loadingPlan ? (
              <p className="mt-2 text-[13.5px] text-[#4E605C]">Memuat daftar tugas hari ini...</p>
            ) : displayCompleted.length === 0 ? (
              <p className="mt-2 text-[14px] font-medium text-[#223531]">
                Belum ada tugas yang ditandai selesai hari ini. Tetap apresiasi usahamu untuk sampai di sore ini ya.
              </p>
            ) : (
              <ul className="mt-2.5 flex flex-col gap-1.5">
                {displayCompleted.map((task) => (
                  <li key={task.id} className="text-[14.5px] font-bold leading-[22px] text-[#111817]">
                    {task.title} ·{' '}
                    <span className="font-semibold text-[#234A42]">
                      Selesai ({task.estimated_minutes} mnt fokus)
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-[16px] bg-[#FBF2DE] px-5 py-4">
            <p className="font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#7A5216]">
              2 · PINDAHKAN SISA KE BESOK (TANPA RASA BERSALAH)
            </p>
            {remainingTasks.length === 0 ? (
              <p className="mt-2 text-[14px] font-semibold text-[#6B4812]">
                Semua tugas hari ini sudah beres rapi. Nggak ada tanggungan yang perlu dipindah ke besok!
              </p>
            ) : (
              <div className="mt-2.5 flex flex-col gap-3">
                {remainingTasks.slice(0, 3).map((task, idx) => {
                  const isMoved = Boolean(movedIds[task.id]);
                  return (
                    <div
                      key={task.id}
                      className="flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[14.5px] font-bold text-[#111817]">
                          {task.title} · Beban {task.mental_load_label} {task.mental_load}/5 · Est.{' '}
                          {task.estimated_minutes} mnt
                        </p>
                        <p className="mt-0.5 text-[12.5px] text-[#7A5216]">
                          Sudah cukup untuk hari ini. Tugas ini aman dijadwalkan ke{' '}
                          {formatDdMmYyyy(tomorrowIso)} pukul {carryStartLabel} {tzLabel}.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleMoveTaskToTomorrow(task, idx)}
                        disabled={isMoved}
                        className={`inline-flex h-10 shrink-0 items-center justify-center rounded-[11px] px-4 text-[12.5px] font-bold transition-colors ${
                          isMoved
                            ? 'bg-[#E5F2EC] text-[#234A42]'
                            : 'bg-white text-[#C48224] shadow-xs hover:bg-[#FFFDF8]'
                        }`}
                      >
                        {isMoved ? 'Dipindah ✓' : 'Dipindah ke Besok'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-[16px] bg-[#F5F8F7] p-5">
            <label
              htmlFor="tutup-hari-reflection"
              className="block font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#4B5B58]"
            >
              3 · SATU HAL KECIL YANG BIKIN LEGA HARI INI (OPSIONAL)
            </label>
            <textarea
              id="tutup-hari-reflection"
              rows={8}
              maxLength={600}
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="Misal: Akhirnya deck presentasi kelar tepat waktu, terus sore masih sempat stretch bahu sebentar sebelum tutup laptop."
              className="mt-3 min-h-[240px] w-full resize-none rounded-[14px] border border-[#E3ECEA] bg-white p-4 text-[14.5px] leading-[24px] text-[#111817] placeholder:text-[#7A8A87] focus:border-[#2F5952] focus:outline-none"
            />
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          <div className="rounded-[20px] border border-[#E5EEEC] bg-white p-4">
            <h2 className="text-[15.5px] font-bold leading-[21px] text-[#111817]">
              Gimana perasaanmu hari ini?
            </h2>
            <p className="mt-1 text-[12px] text-[#5E6E6B]">Pilih 1 ekspresi Piko</p>

            <div className="mt-3.5 flex flex-col gap-2.5">
              {TUTUP_HARI_MOOD_OPTIONS.map((opt) => {
                const active = selectedMood === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedMood(opt.id)}
                    className={`relative flex items-center gap-3 rounded-[14px] border p-2.5 text-left transition-colors ${
                      active
                        ? 'border-[#2F5952] bg-[#EAF4EF]'
                        : 'border-[#E6EFEC] bg-white hover:bg-[#F7FAF9]'
                    }`}
                  >
                    <div
                      style={{ backgroundColor: opt.stageBg }}
                      className="flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-[12px]"
                    >
                      <img src={opt.mascot} alt={opt.label} className="h-12 w-12 object-contain" />
                    </div>
                    <div className="min-w-0 pr-3">
                      <p className="text-[13.5px] font-bold leading-[18px] text-[#111817]">
                        {opt.label}
                      </p>
                      <p className="mt-0.5 text-[11.5px] leading-[15px] text-[#5E6E6B]">
                        {opt.desc}
                      </p>
                    </div>
                    {active && (
                      <span className="absolute right-2 top-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#2F5952] text-[10px] font-bold text-white">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveShutdown}
            className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#2F5952] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#244741]"
          >
            Simpan &amp; Istirahatlah
          </button>
        </aside>
      </div>
    </div>
  );
}
