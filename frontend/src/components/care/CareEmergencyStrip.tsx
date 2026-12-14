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
