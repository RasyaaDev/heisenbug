import { useEffect, useRef, useState } from 'react';

interface BreakPromptOverlayProps {
  pomodoroEnabled: boolean;
  breakType: 'short_break' | 'long_break';
  breakMinutes: number;
  sessionMinutes: number;
  taskIndex: number;
  totalTasks: number;
  allTasksDone?: boolean;
  stretchDue: boolean;
  focusMinutesSinceStretch: number;
  stretchIntervalMinutes: number;
  onPlayChime: () => void;
  onRecordRehat: (type: 'stretch' | 'eye') => void;
  onStartBreakTimer: () => void;
  onContinueNextSession: () => void;
  onFinishSession: () => void;
}

type ActiveBreakActivity = null | 'stretch' | 'eye';

const pikoRehat = '/timer/mascots/piko-rehat.webp';

const STRETCH_CUES = [
  'Tarik napas pelan, putar bahu ke belakang 5 kali tanpa terburu-buru.',
  'Miringkan kepala ke kanan 15 detik, lalu kiri 15 detik biar leher rileks.',
  'Angkat kedua tangan ke atas, regangkan punggung atas, lalu hembuskan pelan.',
];

function formatTimer(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function BreakPromptOverlay({
  pomodoroEnabled,
  breakType,
  breakMinutes,
  sessionMinutes,
  taskIndex,
  totalTasks,
  allTasksDone = false,
  stretchDue,
  focusMinutesSinceStretch,
  stretchIntervalMinutes,
  onPlayChime,
  onRecordRehat,
  onStartBreakTimer,
  onContinueNextSession,
  onFinishSession,
}: BreakPromptOverlayProps) {
  const [activity, setActivity] = useState<ActiveBreakActivity>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [activityEndAt, setActivityEndAt] = useState<number | null>(null);
  const [activityCompleted, setActivityCompleted] = useState(false);

  const onPlayChimeRef = useRef(onPlayChime);
  const onRecordRehatRef = useRef(onRecordRehat);
  onPlayChimeRef.current = onPlayChime;
  onRecordRehatRef.current = onRecordRehat;

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (activity) {
        setActivity(null);
        setActivityEndAt(null);
        setActivityCompleted(false);
        setSecondsLeft(0);
      } else {
        onContinueNextSession();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activity, onContinueNextSession]);

  useEffect(() => {
    if (!activity || !activityEndAt || activityCompleted) return;

    const tick = () => {
      const next = Math.max(0, Math.ceil((activityEndAt - Date.now()) / 1000));
      setSecondsLeft(next);
      if (next <= 0) {
        setActivityCompleted(true);
        setActivityEndAt(null);
        onPlayChimeRef.current();
        onRecordRehatRef.current(activity);
      }
    };

    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [activity, activityEndAt, activityCompleted]);

  function startStretch() {
    setActivity('stretch');
    setSecondsLeft(180);
    setActivityCompleted(false);
    setActivityEndAt(Date.now() + 180 * 1000);
  }

  function startEyeRest() {
    setActivity('eye');
    setSecondsLeft(20);
    setActivityCompleted(false);
    setActivityEndAt(Date.now() + 20 * 1000);
  }

  function resetActivity() {
    setActivity(null);
    setActivityEndAt(null);
    setActivityCompleted(false);
    setSecondsLeft(0);
  }

  const isLongBreak = breakType === 'long_break';
  const breakTitle = isLongBreak ? 'Long Break' : 'Break';
  const cueIndex = Math.min(2, Math.floor((180 - secondsLeft) / 60));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isLongBreak ? 'Waktunya Long Break' : 'Waktunya rehat sebentar'}
      className={`uwind-modal-backdrop fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 font-manrope transition-colors duration-300 ${
        activity === 'eye' ? 'bg-[#0C1715]/98' : 'bg-[#152421]/95 backdrop-blur-sm'
      }`}
    >
      <div
        aria-hidden="true"
        className="uwind-timer-halo-breathe pointer-events-none fixed left-1/2 top-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#24423C] opacity-45 blur-[110px]"
      />

      <div className="uwind-modal-pop relative z-10 my-auto flex w-full max-w-[668px] flex-col items-center rounded-[24px] border border-[#28403B] bg-[#1E332F] px-6 py-8 text-center shadow-[0_24px_60px_rgba(0,0,0,0.4)] sm:px-9 sm:py-9">
        <img
          src={pikoRehat}
          alt="Piko mengajak rehat"
          className="uwind-piko-bob-calm h-[88px] w-[88px] object-contain sm:h-[96px] sm:w-[96px]"
        />

        {activity === null ? (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <span
                className={`inline-flex h-[24px] items-center rounded-full px-3.5 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] ${
                  pomodoroEnabled && isLongBreak
                    ? 'bg-[#2C284B] text-[#C8C0FF]'
                    : 'bg-[#152A32] text-[#8DCBE0]'
                }`}
              >
                {pomodoroEnabled
                  ? `${breakTitle.toUpperCase()} · ${breakMinutes} MENIT`
                  : `SESI FOKUS SELESAI · ${String(sessionMinutes).padStart(2, '0')}:00`}
              </span>

              {stretchDue && (
                <span className="inline-flex h-[24px] items-center rounded-full bg-[#3A311B] px-3 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#F2CA74]">
                  WAKTUNYA STRETCH ({focusMinutesSinceStretch}/{stretchIntervalMinutes}M)
                </span>
              )}
            </div>

            <h2 className="mt-3.5 text-[23px] font-bold leading-[31px] tracking-[-0.015em] text-[#EDF4F2] sm:text-[26px] sm:leading-[34px]">
              {pomodoroEnabled
                ? isLongBreak
                  ? 'Saatnya Long Break.'
                  : 'Sesi fokus selesai. Waktunya Break.'
                : 'Timer habis. Waktunya rehat sebentar.'}
            </h2>

            <p className="mt-2 max-w-[500px] text-[13.5px] leading-[20px] text-[#A8C4BC]">
              {allTasksDone
                ? 'Semua tugas hari ini sudah selesai. Kamu bisa akhiri sesi atau ambil jeda singkat dulu.'
                : pomodoroEnabled
                  ? isLongBreak
                    ? `Rangkaian fokus sudah selesai. Istirahatkan kepala ${breakMinutes} menit sebelum lanjut lagi.`
                    : `Tugas ${taskIndex} / ${Math.max(1, totalTasks)} aman menunggu. Jeda ${breakMinutes} menit menjaga fokus tetap stabil.`
                  : `Tugas ${taskIndex} / ${Math.max(1, totalTasks)} aman menunggu. Beri jeda sejenak untuk bahu dan matamu.`}
            </p>

            {(pomodoroEnabled || allTasksDone) && (
              <div className="mt-5 flex w-full flex-col items-center gap-2.5 sm:flex-row sm:justify-center">
                {allTasksDone && (
                  <button
                    type="button"
                    onClick={onFinishSession}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-[#84B597] px-6 text-[13.5px] font-bold text-[#142622] transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:w-auto"
                  >
                    Akhiri Sesi Fokus
                  </button>
                )}

                {pomodoroEnabled && (
                  <button
                    type="button"
                    onClick={onStartBreakTimer}
                    className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-[12px] px-6 text-[13.5px] font-bold transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:w-auto ${
                      isLongBreak
                        ? 'bg-[#A497F3] text-[#181430]'
                        : 'bg-[#6AC3DC] text-[#0F242B]'
                    }`}
                  >
                    <span>
                      Mulai {breakTitle} ({breakMinutes} Menit)
                    </span>
                  </button>
                )}
              </div>
            )}

            {!(pomodoroEnabled && isLongBreak) && (
              <div className="mt-5 grid w-full grid-cols-1 gap-3.5 text-left sm:grid-cols-2">
                <div
                  className={`flex flex-col justify-between rounded-[16px] border p-4.5 ${
                    stretchDue
                      ? 'border-[#84B597]/60 bg-[#233E38]'
                      : 'border-[#2F4B45] bg-[#243B37]'
                  }`}
                >
                  <div>
                    <span className="inline-flex h-[22px] items-center rounded-full bg-[#152A32] px-3 font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#8DCBE0]">
                      {stretchDue ? 'DISARANKAN · 03:00' : 'PEMULIHAN · 03:00'}
                    </span>
                    <h3 className="mt-2.5 text-[16px] font-bold text-[#EDF4F2]">Stretch Terpandu</h3>
                    <p className="mt-1 text-[12.5px] leading-[19px] text-[#A8C4BC]">
                      Lemasin leher, bahu, dan punggung atas tanpa berdiri jauh dari meja.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={startStretch}
                    className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-[11px] bg-[#84B597] px-4 text-[13px] font-bold text-[#142622] transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                  >
                    Mulai Stretch 3 Menit
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded-[16px] border border-[#2F4B45] bg-[#243B37] p-4.5">
                  <div>
                    <span className="inline-flex h-[22px] items-center rounded-full bg-[#152A32] px-3 font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#8DCBE0]">
                      MATA · 00:20
                    </span>
                    <h3 className="mt-2.5 text-[16px] font-bold text-[#EDF4F2]">
                      Rehat Mata 20-20-20
                    </h3>
                    <p className="mt-1 text-[12.5px] leading-[19px] text-[#A8C4BC]">
                      Layar diredupkan 20 detik sambil memandang titik jauh 6 meter.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={startEyeRest}
                    className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-[11px] border border-[#2E4A44] bg-[#192C28] px-4 text-[13px] font-semibold text-[#EDF4F2] transition-colors hover:bg-[#142420] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                  >
                    Rehat Mata 20 Detik
                  </button>
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {!allTasksDone && (
                <button
                  type="button"
                  onClick={onFinishSession}
                  className="inline-flex h-10 items-center justify-center rounded-full border border-[#32514A] bg-[#192C28] px-4 text-[12.5px] font-semibold text-[#D6EAE3] transition-colors hover:bg-[#223B35] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                >
                  Akhiri Sesi
                </button>
              )}
              <button
                type="button"
                onClick={onContinueNextSession}
                className="inline-flex h-10 items-center justify-center rounded-full px-4 text-[13px] font-medium text-[#9BB9B0] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
              >
                {allTasksDone
                  ? 'Lanjut Mode Bebas'
                  : pomodoroEnabled
                    ? 'Lewati break & lanjut fokus'
                    : 'Lewati dulu & lanjut sesi berikutnya'}
              </button>
            </div>
          </>
        ) : (
          <div className="mt-5 flex w-full max-w-[460px] flex-col items-center">
            <span className="inline-flex h-[24px] items-center rounded-full bg-[#162B33] px-3.5 font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#90D0E3]">
              {activity === 'stretch' ? 'STRETCH TERPANDU' : 'REHAT MATA 20-20-20'}
            </span>
            <p className="mt-4 font-uwind-mono text-[52px] font-bold leading-none tabular-nums text-[#EDF4F2]">
              {formatTimer(secondsLeft)}
            </p>
            <p className="mt-4 text-[14.5px] leading-[22px] text-[#B2CEC7]">
              {activityCompleted
                ? 'Selesai! Aktivitas rehatmu sudah tercatat ke Insight harian.'
                : activity === 'stretch'
                  ? STRETCH_CUES[cueIndex]
                  : 'Arahkan pandangan jauh sekitar 6 meter dari layar dan kedipkan mata perlahan.'}
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              {allTasksDone ? (
                <button
                  type="button"
                  onClick={onFinishSession}
                  className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[#84B597] px-5 text-[13.5px] font-bold text-[#142622] hover:opacity-95"
                >
                  Akhiri Sesi Fokus
                </button>
              ) : (
                <>
                  {pomodoroEnabled && (
                    <button
                      type="button"
                      onClick={onStartBreakTimer}
                      className={`inline-flex h-11 items-center justify-center rounded-[12px] px-5 text-[13.5px] font-bold hover:opacity-95 ${
                        isLongBreak
                          ? 'bg-[#A497F3] text-[#181430]'
                          : 'bg-[#6AC3DC] text-[#0F242B]'
                      }`}
                    >
                      Lanjut {breakTitle} ({breakMinutes}m)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onContinueNextSession}
                    className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[#84B597] px-5 text-[13.5px] font-bold text-[#142622] hover:opacity-95"
                  >
                    {activityCompleted ? 'Mulai Fokus Berikutnya' : 'Selesai & Fokus'}
                  </button>
                  <button
                    type="button"
                    onClick={onFinishSession}
                    className="inline-flex h-11 items-center justify-center rounded-[12px] border border-[#32514A] bg-[#192C28] px-4 text-[13px] font-semibold text-[#D6EAE3] hover:bg-[#223B35]"
                  >
                    Akhiri Sesi
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={resetActivity}
                className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[#2C4742] px-4 text-[13px] font-medium text-[#EDF4F2] hover:bg-[#35554F]"
              >
                Kembali
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
