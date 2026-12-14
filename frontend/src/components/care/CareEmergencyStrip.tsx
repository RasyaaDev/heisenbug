interface CareEmergencyStripProps {
  compact?: boolean;
}

export function CareEmergencyStrip({ compact = false }: CareEmergencyStripProps) {
  return (
    <div
      role="note"
      className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-[12px] border border-[#8E3522]/20 bg-[#FBECE8] px-4 py-3 text-center text-[12px] font-semibold text-[#7A2A19]"
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
        <path
          d="M12 9v4m0 4h.01M10.3 3.9 2.6 17.3A2 2 0 0 0 4.3 20.3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>
        {compact ? 'Bukan IGD 24 jam · Krisis darurat:' : 'Butuh bantuan darurat 24 jam? Hubungi'}
      </span>
      <a
        href="tel:119"
        className="inline-flex items-center rounded-full bg-white/85 px-2.5 py-0.5 font-uwind-mono text-[11.5px] font-bold text-[#7A2A19] underline-offset-2 hover:bg-white hover:underline"
      >
        Hotline 119 ext. 8
      </a>
      <span>atau</span>
      <a
        href="tel:112"
        className="inline-flex items-center rounded-full bg-white/85 px-2.5 py-0.5 font-uwind-mono text-[11.5px] font-bold text-[#7A2A19] underline-offset-2 hover:bg-white hover:underline"
      >
        Darurat 112
      </a>
      {!compact && <span>· Care bersifat terjadwal (bukan IGD)</span>}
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
              {idx > 0 && (
                <span
                  aria-hidden="true"
                  className={`inline-block h-px w-3 sm:w-4 ${
                    isDone || isActive ? 'bg-[#2F5952]' : 'bg-[#B8D2C8]'
                  }`}
                />
              )}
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
