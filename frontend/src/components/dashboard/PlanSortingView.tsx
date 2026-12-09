import { useEffect, useState } from 'react';

interface PlanSortingViewProps {
  shortDate: string;
  workEndLabel: string;
}

const pikoSorting = '/dashboard/mascots/piko-sorting.png';

export function PlanSortingView({ shortDate, workEndLabel }: PlanSortingViewProps) {
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(2);

  useEffect(() => {
    const t1 = window.setTimeout(() => setActiveStep(2), 900);
    const t2 = window.setTimeout(() => setActiveStep(3), 2600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  const progressWidth = activeStep === 1 ? '36%' : activeStep === 2 ? '68%' : '90%';

  const steps = [
    { num: '01', title: 'Membaca ceritamu', idx: 1 },
    { num: '02', title: 'Menakar beban mental', idx: 2 },
    { num: '03', title: 'Menyusun 3 Tugas Utama', idx: 3 },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[840px] flex-1 items-center justify-center py-8">
      <div className="w-full rounded-[20px] border border-[#E3ECE9] bg-white p-5 sm:p-[25px]">
        <div className="flex flex-col items-center gap-6 rounded-[20px] bg-[#EFF5F1] px-6 py-7 sm:flex-row sm:items-center sm:px-8 sm:py-8">
          <img
            src={pikoSorting}
            alt="Piko sedang memilah rencana harianmu"
            className="h-[144px] w-[144px] shrink-0 object-contain sm:h-[180px] sm:w-[180px]"
          />

          <div className="min-w-0 flex-1">
            <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#356059]">
              MENU FOKUS · PIKO MENYUSUN PLAN · {shortDate}
            </p>
            <h1 className="mt-2 text-[22px] font-bold leading-[30px] tracking-[-0.018em] text-[#111817] sm:text-[26px] sm:leading-[34px]">
              Bentar ya, Piko pilah pelan-pelan biar harimu nggak berasa penuh.
            </h1>
            <p className="mt-2.5 text-[13.5px] leading-[21px] text-[#4B5B58]">
              Tugas berat otomatis dibatasi maksimal 3 Tugas Utama agar fokusmu aman sampai jam{' '}
              {workEndLabel}. Sisanya masuk ke daftar sampingan opsional.
            </p>

            <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-[#356059] transition-all duration-700"
                style={{ width: progressWidth }}
              />
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {steps.map((step) => {
            const isDone = step.idx < activeStep;
            const isCurrent = step.idx === activeStep;
            const bg = isDone ? '#E5F2EC' : isCurrent ? '#FBF2E0' : '#F7FAF9';
            const tagColor = isDone ? '#234A42' : isCurrent ? '#6B4812' : '#566562';
            const statusText = isDone ? 'SELESAI' : isCurrent ? 'SEDANG BERJALAN' : 'BERIKUTNYA';
            return (
              <div
                key={step.num}
                style={{ backgroundColor: bg }}
                className="flex min-h-[84px] flex-col justify-center rounded-[16px] px-4 py-3.5 transition-colors"
              >
                <p
                  className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em]"
                  style={{ color: tagColor }}
                >
                  {step.num} · {statusText}
                </p>
                <p className="mt-1.5 text-[14px] font-bold text-[#111817]">{step.title}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-4 rounded-[12px] bg-[#F7FAF9] px-4 py-3 text-[13px] text-[#566562]">
          Tugas berat dibatasi maksimal 3 Tugas Utama supaya fokusmu tetap aman.
        </div>
      </div>
    </div>
  );
}
