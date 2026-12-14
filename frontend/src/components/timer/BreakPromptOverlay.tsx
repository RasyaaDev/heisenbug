import { useEffect, useState } from 'react';

interface BreakPromptOverlayProps {
  sessionNumber: number;
  sessionMinutes: number;
  taskIndex: number;
  totalTasks: number;
  onContinueNextSession: () => void;
}

type ActiveBreakActivity = null | 'stretch' | 'eye';

const pikoRehat = '/timer/mascots/piko-rehat.png';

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
  sessionNumber,
  sessionMinutes,
  taskIndex,
  totalTasks,
  onContinueNextSession,
}: BreakPromptOverlayProps) {
  const [activity, setActivity] = useState<ActiveBreakActivity>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!activity) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activity]);

  function startStretch() {
    setActivity('stretch');
    setSecondsLeft(180);
  }

  function startEyeRest() {
    setActivity('eye');
    setSecondsLeft(20);
  }

  const cueIndex = Math.min(2, Math.floor((180 - secondsLeft) / 60));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Waktunya rehat sebentar"
      className={`uwind-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 font-manrope transition-colors duration-500 ${
        activity === 'eye' ? 'bg-[#0C1715]/98' : 'bg-[#152421]'
      }`}
    >
      <div
        aria-hidden="true"
        className="uwind-timer-halo-breathe pointer-events-none fixed left-1/2 top-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#24423C] opacity-45 blur-[110px]"
      />

      <div className="uwind-modal-pop relative z-10 flex w-full max-w-[668px] flex-col items-center rounded-[24px] border border-[#28403B] bg-[#1E332F] px-6 py-9 text-center shadow-[0_24px_60px_rgba(0,0,0,0.4)] sm:px-9 sm:py-10">
        <img
          src={pikoRehat}
          alt="Piko mengajak rehat sebentar"
          className="uwind-piko-bob-calm h-[96px] w-[96px] object-contain sm:h-[104px] sm:w-[104px]"
        />

        {activity === null ? (
          <>
            <span className="mt-5 inline-flex h-[24px] items-center rounded-full bg-[#152A32] px-3.5 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#8DCBE0]">
              SESI FOKUS {sessionNumber} SELESAI · {String(sessionMinutes).padStart(2, '0')}:00
            </span>

            <h2 className="mt-3.5 text-[23px] font-bold leading-[31px] tracking-[-0.015em] text-[#EDF4F2] sm:text-[26px] sm:leading-[34px]">
              Timer habis. Waktunya rehat sebentar.
            </h2>

            <p className="mt-2 max-w-[490px] text-[13.5px] leading-[20px] text-[#A8C4BC]">
              Tugas {taskIndex} / {Math.max(1, totalTasks)} aman menunggu. Beri jeda sejenak untuk
              bahu dan matamu.
            </p>

            <div className="mt-7 grid w-full grid-cols-1 gap-4 text-left sm:grid-cols-2">
              <div className="flex flex-col justify-between rounded-[16px] border border-[#2F4B45] bg-[#243B37] p-5">
                <div>
                  <span className="inline-flex h-[22px] items-center rounded-full bg-[#152A32] px-3 font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#8DCBE0]">
                    DISARANKAN · 03:00
                  </span>
                  <h3 className="mt-3 text-[17px] font-bold text-[#EDF4F2]">Stretch Terpandu</h3>
                  <p className="mt-1.5 text-[13px] leading-[19.5px] text-[#A8C4BC]">
                    Lemasin leher, bahu, dan punggung atas tanpa berdiri jauh dari meja.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={startStretch}
                  className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-[12px] bg-[#84B597] px-4 text-[13px] font-bold text-[#142622] transition-opacity hover:opacity-95"
                >
                  Mulai Stretch 3 Menit
                </button>
              </div>

              <div className="flex flex-col justify-between rounded-[16px] border border-[#2F4B45] bg-[#243B37] p-5">
                <div>
                  <span className="inline-flex h-[22px] items-center rounded-full bg-[#152A32] px-3 font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#8DCBE0]">
                    MATA · 00:20
                  </span>
                  <h3 className="mt-3 text-[17px] font-bold text-[#EDF4F2]">
                    Rehat Mata 20-20-20
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-[19.5px] text-[#A8C4BC]">
                    Layar diredupkan 20 detik sambil memandang titik jauh 6 meter.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={startEyeRest}
                  className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-[12px] border border-[#2E4A44] bg-[#192C28] px-4 text-[13px] font-semibold text-[#EDF4F2] transition-colors hover:bg-[#142420]"
                >
                  Rehat Mata 20 Detik
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onContinueNextSession}
              className="mt-7 text-[13px] font-medium text-[#9BB9B0] transition-colors hover:text-white"
            >
              Lewati dulu &amp; lanjut sesi berikutnya
            </button>
          </>
        ) : (
          <div className="mt-5 flex w-full max-w-[460px] flex-col items-center">
            <span className="inline-flex h-[24px] items-center rounded-full bg-[#162B33] px-3.5 font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#90D0E3]">
              {activity === 'stretch' ? 'STRETCH TERPANDU' : 'REHAT MATA 20-20-20'}
            </span>
            <p className="mt-4 font-uwind-mono text-[52px] font-bold leading-none tabular text-[#EDF4F2]">
              {formatTimer(secondsLeft)}
            </p>
            <p className="mt-4 text-[14.5px] leading-[22px] text-[#B2CEC7]">
              {activity === 'stretch'
                ? STRETCH_CUES[cueIndex]
                : 'Arahkan pandangan jauh sekitar 6 meter dari layar dan kedipkan mata perlahan.'}
            </p>
            <div className="mt-7 flex items-center gap-3">
              <button
                type="button"
                onClick={onContinueNextSession}
                className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[#84B597] px-6 text-[13.5px] font-bold text-[#142622] hover:opacity-95"
              >
                {secondsLeft === 0 ? 'Lanjut Sesi Berikutnya' : 'Selesai Rehat'}
              </button>
              <button
                type="button"
                onClick={() => setActivity(null)}
                className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[#2C4742] px-4 text-[13px] font-medium text-[#EDF4F2] hover:bg-[#35554F]"
              >
                Pilih Rehat Lain
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
