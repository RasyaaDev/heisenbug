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
  loadCustomCalendarEvents,
  minutesToHhmm,
  shiftIsoDate,
  upsertCustomCalendarEvent,
} from '../utils/kalenderStorage';
import { getTimezoneShortLabel, normalizeHhmm } from '../utils/onboardingUtils';
import { formatCurrentClock } from '../utils/rehatStorage';
import { loadBrainDumpNotes, loadFocusSessions } from '../utils/timerStorage';
import {
  TUTUP_HARI_MOOD_OPTIONS,
  getTutupHariMoodLabel,
  loadTutupHariByDate,
  saveTutupHariRecord,
  type TutupHariMoodId,
  type TutupHariRecord,
} from '../utils/tutupHariStorage';

const pikoGoodnight = '/tutup-hari/mascots/piko-goodnight.png';

const MOOD_AFFIRMATIONS: Record<TutupHariMoodId, string> = {
  senang: 'Senang harimu berjalan hangat. Bawa rasa cukup ini ke waktu istirahatmu malam ini.',
  lega: 'Satu hari lagi berhasil kamu lewati dengan tenang. Kepalamu boleh beristirahat sekarang.',
  biasa: 'Hari yang stabil juga berarti. Kamu sudah menjaga ritmemu tanpa memaksakan diri.',
  capek: 'Wajar merasa lelah setelah seharian beraktivitas. Lepaskan dulu pekerjaanmu, biar tubuhmu pulih.',
  jenuh: 'Kalau hari ini terasa berat, cukup sampai di sini dulu. Besok bisa dimulai pelan dari awal.',
};

function SmallCalendarIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M8 3.2V6.5M16 3.2V6.5M3.5 9.8H20.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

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
  const [calendarRevision, setCalendarRevision] = useState(0);

  useEffect(() => {
    const existing = loadTutupHariByDate(todayIso);
    setSavedRecord(existing);
    setEditing(existing === null);
    if (existing) {
      setSelectedMood(existing.mood);
    }
  }, [todayIso]);

  useEffect(() => {
    setShellConfig({
      activeNav: 'tutup-hari',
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

  const carriedTomorrowTitles = useMemo(() => {
    void calendarRevision;
    return loadCustomCalendarEvents()
      .filter((evt) => evt.date === tomorrowIso && evt.subtitleTag === 'Pindahan Kemarin')
      .map((evt) => evt.title);
  }, [tomorrowIso, calendarRevision]);

  const todayBrainDumpNotes = useMemo(() => loadBrainDumpNotes(todayIso), [todayIso]);
  const todayFocusSummary = useMemo(() => {
    const focusLogs = loadFocusSessions().filter(
      (s) => s.date === todayIso && s.phase === 'focus',
    );
    return {
      count: focusLogs.length,
      minutes: focusLogs.reduce((acc, s) => acc + s.durationMinutes, 0),
    };
  }, [todayIso]);

  if (!user) {
    return null;
  }

  const firstName = user.piko_nickname?.trim() || getFirstName(user.nama);
  const allTasks: PlanTask[] = todayPlan
    ? [...todayPlan.main_tasks, ...todayPlan.side_tasks]
    : [];
  const completedCount = allTasks.filter((t) => t.status === 'done').length;
  const remainingTasks = allTasks.filter((t) => t.status !== 'done');
  const carriedTitleSet = new Set(carriedTomorrowTitles);
  const pendingCarryTasks = remainingTasks.filter((t) => !carriedTitleSet.has(t.title));
  const movedTomorrowCount = carriedTomorrowTitles.length + pendingCarryTasks.length;

  function handleSaveShutdown() {
    if (loadingPlan) return;
    const baseStartM = hhmmToMinutes(workStart) + 30;
    const breakWindows = (onboardingProfile?.breaks ?? []).map((b) => ({
      start: hhmmToMinutes(normalizeHhmm(b.start, '12:00')),
      end: hhmmToMinutes(normalizeHhmm(b.end, '13:00')),
    }));

    let cursorM = baseStartM;
    pendingCarryTasks.forEach((task) => {
      const duration = Math.max(25, Math.min(90, task.estimated_minutes));
      for (const bw of breakWindows) {
        if (cursorM < bw.end && cursorM + duration > bw.start) {
          cursorM = bw.end + 10;
        }
      }
      upsertCustomCalendarEvent({
        title: task.title,
        date: tomorrowIso,
        startTime: minutesToHhmm(cursorM),
        endTime: minutesToHhmm(cursorM + duration),
        category: 'fokus',
        mentalLoad: task.mental_load,
        note: `Dipindahkan tenang dari Ritual Tutup Hari ${formatDdMmYyyy(todayIso)}.`,
        subtitleTag: 'Pindahan Kemarin',
      });
      cursorM += duration + 15;
    });

    if (pendingCarryTasks.length > 0) {
      setCalendarRevision((prev) => prev + 1);
    }

    const movedTitles = Array.from(
      new Set([...carriedTomorrowTitles, ...pendingCarryTasks.map((t) => t.title)]),
    );
    const clock = formatCurrentClock(timezone);
    const record = saveTutupHariRecord({
      date: todayIso,
      mood: selectedMood,
      reflection: '',
      completedAt: new Date().toISOString(),
      completedTimeLabel: clock,
      movedTaskTitles: movedTitles,
    });
    setSavedRecord(record);
    setEditing(false);
    showNotice('Ritual Tutup Hari tersimpan dan disinkronkan ke Insight.');
  }

  const summaryBar = (
    <div className="inline-flex flex-wrap items-center justify-center gap-2.5 rounded-[14px] border border-[#E5EEEC] bg-[#FAFDFC] px-4 py-2">
      <div className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#E5F2EC] px-3 py-1 text-[12.5px] font-semibold text-[#234A42]">
        <span className="font-uwind-mono font-bold">{loadingPlan ? '–' : completedCount}</span>
        <span>Tugas Selesai</span>
      </div>

      {todayFocusSummary.count > 0 && (
        <>
          <span aria-hidden="true" className="hidden h-4 w-px bg-[#DCE8E4] sm:inline-block" />
          <div className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#EAF2F6] px-3 py-1 text-[12.5px] font-semibold text-[#204C5E]">
            <span className="font-uwind-mono font-bold">{todayFocusSummary.count}x</span>
            <span>Fokus ({todayFocusSummary.minutes}m)</span>
          </div>
        </>
      )}

      <span aria-hidden="true" className="hidden h-4 w-px bg-[#DCE8E4] sm:inline-block" />

      <div className="inline-flex items-center gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#FBF2DE] px-3 py-1 text-[12.5px] font-semibold text-[#7A5216]">
          <span className="font-uwind-mono font-bold tabular-nums">
            {loadingPlan ? '–' : movedTomorrowCount}
          </span>
          <span>
            {!editing && savedRecord ? 'Dipindahkan ke Besok' : 'Akan Dipindah ke Besok'}
          </span>
        </div>

        <Link
          to="/kalender"
          aria-label="Buka halaman Kalender"
          title="Buka Kalender"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#DCE8E4] bg-white text-[#356059] transition-colors hover:border-[#2F5952] hover:bg-[#EFF5F1]"
        >
          <SmallCalendarIcon />
        </Link>
      </div>
    </div>
  );

  if (!editing && savedRecord) {
    const moodOption =
      TUTUP_HARI_MOOD_OPTIONS.find((item) => item.id === savedRecord.mood) ??
      TUTUP_HARI_MOOD_OPTIONS[1]!;
    const moodLabel = getTutupHariMoodLabel(savedRecord.mood);

    return (
      <div className="mx-auto flex w-full max-w-[780px] flex-1 flex-col items-center justify-center py-4">
        <div className="text-center">
          <h1 className="text-[22px] font-bold leading-[1.25] tracking-[-0.015em] text-[#111817] sm:text-[length:var(--uwind-page-h1-size)]">
            Tutup Hari
          </h1>
          <p className="mt-1 font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[#2F5952]">
            MODE SENYAP AKTIF SAMPAI {workStart} {tzLabel}
          </p>
        </div>

        <div className="mt-4">{summaryBar}</div>

        <section className="mt-5 flex w-full flex-col items-center justify-center rounded-[24px] bg-[#EEF5F0] px-6 py-10 text-center sm:px-10">
          <img
            src={pikoGoodnight}
            alt="Piko beristirahat dengan minuman hangat"
            className="h-[168px] w-[168px] object-contain"
          />

          <p className="mt-4 font-uwind-mono text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#2F5952]">
            HARI INI SELESAI · {savedRecord.completedTimeLabel} {tzLabel}
          </p>

          <h2 className="mt-2.5 text-[30px] font-bold leading-[38px] tracking-[-0.02em] text-[#111817] sm:text-[36px] sm:leading-[44px]">
            Sampai besok, {firstName}.
          </h2>

          <div className="mt-5 inline-flex items-center gap-3 rounded-[14px] border border-[#DCE8E4] bg-white px-4 py-2.5">
            <span
              style={{ backgroundColor: moodOption.stageBg }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]"
            >
              <img src={moodOption.mascot} alt={moodLabel} className="h-8 w-8 object-contain" />
            </span>
            <div className="text-left">
              <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#2F5952]">
                PERASAAN HARI INI
              </p>
              <p className="text-[14px] font-bold text-[#111817]">{moodLabel}</p>
            </div>
          </div>

          <p className="mt-4 max-w-[520px] text-[14px] leading-[22px] text-[#4E605C]">
            {MOOD_AFFIRMATIONS[savedRecord.mood]}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex h-10 items-center justify-center rounded-[11px] border border-[#CFE0D9] bg-white px-4 text-[13px] font-semibold text-[#234A42] transition-colors hover:bg-[#F7FAF9]"
            >
              Ubah Perasaan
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
    <div className="mx-auto flex w-full max-w-[780px] flex-1 flex-col items-center justify-center py-4">
      <div className="text-center">
        <h1 className="text-[22px] font-bold leading-[1.25] tracking-[-0.015em] text-[#111817] sm:text-[length:var(--uwind-page-h1-size)]">
          Ritual Tutup Hari
        </h1>
        <p className="mt-1 font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[#2F5952]">
          {workEnd} {tzLabel} · BATAS KERJA SELESAI
        </p>
      </div>

      <div className="mt-4">{summaryBar}</div>

      <section className="mt-5 w-full rounded-[22px] border border-[#E5EEEC] bg-white p-6 sm:p-8">
        <div className="text-center">
          <h2 className="text-[19px] font-bold leading-[26px] tracking-[-0.01em] text-[#111817] sm:text-[21px]">
            Gimana perasaanmu hari ini?
          </h2>
          <p className="mt-1 text-[13px] text-[#5E6E6B]">
            Pilih satu ekspresi Piko sebelum menutup harimu.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {TUTUP_HARI_MOOD_OPTIONS.map((opt, idx) => {
            const active = selectedMood === opt.id;
            const spanLastOnMobile = idx === TUTUP_HARI_MOOD_OPTIONS.length - 1;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedMood(opt.id)}
                className={`relative flex flex-col items-center rounded-[16px] border px-3 py-4 text-center transition-colors ${
                  spanLastOnMobile ? 'col-span-2 sm:col-span-1' : ''
                } ${
                  active
                    ? 'border-[#2F5952] bg-[#EAF4EF]'
                    : 'border-[#E6EFEC] bg-[#FAFDFC] hover:border-[#CBE0D8] hover:bg-white'
                }`}
              >
                <div
                  style={{ backgroundColor: opt.stageBg }}
                  className="flex h-[68px] w-[68px] items-center justify-center rounded-[14px]"
                >
                  <img src={opt.mascot} alt={opt.label} className="h-14 w-14 object-contain" />
                </div>

                <p className="mt-3 text-[14px] font-bold leading-[18px] text-[#111817]">
                  {opt.label}
                </p>
                <p className="mt-1 text-[11.5px] leading-[15px] text-[#5E6E6B]">{opt.desc}</p>

                {active && (
                  <span className="absolute right-2.5 top-2.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#2F5952] text-[10px] font-bold text-white">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-6 rounded-[14px] bg-[#F5F8F7] px-5 py-3.5 text-center">
          <p className="text-[13.5px] font-medium leading-[21px] text-[#223531]">
            {MOOD_AFFIRMATIONS[selectedMood]}
          </p>
        </div>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            disabled={loadingPlan}
            onClick={handleSaveShutdown}
            className="inline-flex h-12 min-w-[240px] items-center justify-center rounded-full bg-[#2F5952] px-8 text-[14px] font-semibold text-white transition-colors hover:bg-[#244741] disabled:cursor-not-allowed disabled:opacity-55"
          >
            {loadingPlan ? 'Memuat Rencana...' : 'Simpan & Istirahatlah'}
          </button>
        </div>
      </section>

      {todayBrainDumpNotes.length > 0 && (
        <section className="mt-4 w-full rounded-[20px] border border-[#E5EEEC] bg-[#FAFDFC] p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-bold text-[#111817]">
                Catatan Brain Dump Hari Ini
              </h3>
              <p className="mt-0.5 text-[12px] text-[#5E6E6B]">
                Pikiran yang kamu titipkan di Ruang Fokus supaya tetap tenang.
              </p>
            </div>
            <span className="inline-flex h-6 items-center rounded-full bg-[#E5F2EC] px-2.5 font-uwind-mono text-[11px] font-bold text-[#234A42]">
              {todayBrainDumpNotes.length} catatan
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {todayBrainDumpNotes.map((note) => (
              <div
                key={note.id}
                className="rounded-[14px] border border-[#E3EEEA] bg-white px-3.5 py-3 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-uwind-mono text-[10.5px] font-semibold text-[#6A817B]">
                      {note.timeLabel}
                    </span>
                    <span className="inline-flex h-5 items-center rounded-full bg-[#E9F3EE] px-2 text-[10.5px] font-semibold text-[#285149]">
                      {note.tag}
                    </span>
                  </div>
                  {note.promoted && (
                    <span className="text-[10.5px] font-semibold text-[#2F6456]">
                      ✓ Masuk tugas
                    </span>
                  )}
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-[12.5px] leading-[18px] text-[#182623]">
                  {note.text}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
