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
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 font-manrope transition-colors duration-500 ${
        activity === 'eye' ? 'bg-[#0C1715]/98' : 'bg-[#1A2D2A]'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 top-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#2A4D47] opacity-40 blur-[110px]"
      />

      <div className="relative z-10 flex w-full max-w-[760px] flex-col items-center rounded-[24px] bg-[#233B37] px-6 py-10 text-center shadow-[0_24px_60px_rgba(0,0,0,0.35)] sm:px-10 sm:py-12">
        <img
          src={pikoRehat}
          alt="Piko mengajak rehat sebentar"
          className="h-[112px] w-[112px] object-contain sm:h-[120px] sm:w-[120px]"
        />

        {activity === null ? (
          <>
            <span className="mt-5 inline-flex h-[24px] items-center rounded-full bg-[#162B33] px-3.5 font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#90D0E3]">
              SESI FOKUS {sessionNumber} SELESAI · {String(sessionMinutes).padStart(2, '0')}:00
            </span>

            <h2 className="mt-3.5 text-[24px] font-bold leading-[32px] tracking-[-0.015em] text-[#EDF4F2] sm:text-[28px] sm:leading-[36px]">
              Timer habis. Waktunya rehat sebentar.
            </h2>

            <p className="mt-2 max-w-[540px] text-[14px] leading-[21px] text-[#B2CEC7]">
              Tugas {taskIndex} / {Math.max(1, totalTasks)} aman menunggu. Beri jeda sejenak untuk
              bahu dan matamu.
            </p>

            <div className="mt-8 grid w-full grid-cols-1 gap-4 text-left sm:grid-cols-2">
              <div className="flex flex-col justify-between rounded-[16px] bg-[#2C4742] p-6">
                <div>
                  <span className="inline-flex h-[22px] items-center rounded-full bg-[#162B33] px-3 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#90D0E3]">
                    DISARANKAN · 03:00
                  </span>
                  <h3 className="mt-3.5 text-[18px] font-bold text-[#EDF4F2]">Stretch Terpandu</h3>
                  <p className="mt-1.5 text-[13.5px] leading-[20px] text-[#B2CEC7]">
                    Lemasin leher, bahu, dan punggung atas tanpa berdiri jauh dari meja.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={startStretch}
                  className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-[12px] bg-[#84B597] px-4 text-[13.5px] font-bold text-[#142622] transition-opacity hover:opacity-95"
                >
                  Mulai Stretch 3 Menit
                </button>
              </div>

              <div className="flex flex-col justify-between rounded-[16px] bg-[#2C4742] p-6">
                <div>
                  <span className="inline-flex h-[22px] items-center rounded-full bg-[#162B33] px-3 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#90D0E3]">
                    MATA · 00:20
                  </span>
                  <h3 className="mt-3.5 text-[18px] font-bold text-[#EDF4F2]">
                    Rehat Mata 20-20-20
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-[20px] text-[#B2CEC7]">
                    Layar diredupkan 20 detik sambil memandang titik jauh 6 meter.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={startEyeRest}
                  className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-[12px] bg-[#233B37] px-4 text-[13.5px] font-semibold text-[#EDF4F2] transition-colors hover:bg-[#1C302D]"
                >
                  Rehat Mata 20 Detik
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onContinueNextSession}
              className="mt-8 text-[13.5px] font-medium text-[#B2CEC7] transition-colors hover:text-white"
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
