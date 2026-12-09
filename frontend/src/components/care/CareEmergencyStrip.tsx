interface CareEmergencyStripProps {
  compact?: boolean;
}

export function CareEmergencyStrip({ compact = false }: CareEmergencyStripProps) {
  return (
    <div className="mt-4 rounded-[12px] bg-[#FBECE8] px-4 py-3 text-center text-[12px] font-semibold text-[#8E3522]">
      {compact
        ? 'Bukan IGD 24 jam · Krisis darurat: Hotline 119 ext. 8 / 112'
        : 'Butuh bantuan darurat 24 jam? Hubungi Hotline 119 ext. 8 atau Darurat Umum 112 · Care bersifat terjadwal (bukan IGD)'}
    </div>
  );
}

interface CareStepHeaderProps {
  backLabel: string;
  onBack: () => void;
  activeStep: 1 | 2 | 3;
  badgeText?: string;
}

export function CareStepHeader({
  backLabel,
  onBack,
  activeStep,
  badgeText,
}: CareStepHeaderProps) {
  const steps = [
    { num: 1 as const, label: 'Pilih Psikolog' },
    { num: 2 as const, label: 'Jadwal & Format' },
    { num: 3 as const, label: 'Konfirmasi' },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#DCEAE4] bg-[#EBF5F0] px-4 py-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#D4E4DE] bg-white px-3.5 text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F7FAF9]"
        >
          <span>&larr;</span>
          <span>{backLabel}</span>
        </button>

        {badgeText && (
          <span className="inline-flex h-8 items-center rounded-full border border-[#D4E4DE] bg-white px-3.5 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#356059]">
            {badgeText}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {steps.map((step, idx) => {
          const isDone = step.num < activeStep;
          const isActive = step.num === activeStep;
          return (
            <div key={step.num} className="flex items-center gap-2">
              {idx > 0 && <span className="hidden h-px w-4 bg-[#B8D2C8] sm:inline-block" />}
              <span className="inline-flex items-center gap-1.5 text-[12px]">
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10.5px] font-bold ${
                    isActive
                      ? 'bg-[#2F5952] text-white'
                      : isDone
                        ? 'bg-white text-[#2F5952] ring-1 ring-[#2F5952]/30'
                        : 'bg-[#DAE8E2] text-[#697B77]'
                  }`}
                >
                  {isDone ? '✓' : step.num}
                </span>
                <span
                  className={
                    isActive
                      ? 'font-bold text-[#111817]'
                      : isDone
                        ? 'font-semibold text-[#234A42]'
                        : 'font-medium text-[#6A7B77]'
                  }
                >
                  {step.label}
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
