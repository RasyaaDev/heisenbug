const uwindMark = '/landing/thumbs/uwind-mark-sm.webp';

export function UwindBrandLockup() {
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <span className="relative inline-block h-9 w-9 shrink-0 rounded-full bg-uwind-badge">
        <img
          src={uwindMark}
          alt=""
          aria-hidden="true"
          width={20}
          height={20}
          decoding="async"
          className="absolute left-2 top-2 h-5 w-5 object-contain"
        />
      </span>
      <span className="font-manrope text-[20px] font-bold leading-[25px] tracking-[-0.015em] text-uwind-ink">
        wind
      </span>
    </span>
  );
}

export function DuotoneCheckIcon({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const boxClass =
    size === 'sm'
      ? 'h-6 w-6 rounded-[7px]'
      : size === 'lg'
        ? 'h-9 w-9 rounded-[11px]'
        : 'h-[30px] w-[30px] rounded-[9px]';
  const svgSize = size === 'sm' ? 16 : size === 'lg' ? 22 : 19;

  return (
    <span className={`inline-flex shrink-0 items-center justify-center bg-[#E5F2EC] ${boxClass}`}>
      <svg width={svgSize} height={svgSize} viewBox="0 0 22 22" fill="none" aria-hidden="true">
        <circle cx="11" cy="11" r="10.5" fill="#356059" />
        <path
          d="M6.8 11.2L9.6 13.9"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M9.6 13.9L15.4 8.2"
          stroke="#E5B35C"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function DuotoneShieldIcon() {
  return (
    <span className="inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[7px] bg-[#DFF0E8]">
      <svg width="13" height="15" viewBox="0 0 13 15" fill="none" aria-hidden="true">
        <path
          d="M1 2.8C1 1.8 1.8 1 2.8 1H10.2C11.2 1 12 1.8 12 2.8V7.6C12 11 9.3 13.3 6.5 14C3.7 13.3 1 11 1 7.6V2.8Z"
          fill="#356059"
        />
        <circle cx="6.5" cy="6.2" r="2.2" fill="#E5B35C" />
        <rect x="5.75" y="7.8" width="1.5" height="3.2" rx="0.75" fill="#E5B35C" />
      </svg>
    </span>
  );
}

export function DuotoneWaveIcon() {
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-[2.5px] rounded-[11px] bg-[#E5F2EC]">
      <span className="h-[10px] w-[3px] rounded-full bg-[#356059]" />
      <span className="h-[18px] w-[3px] rounded-full bg-[#D08367]" />
      <span className="h-[14px] w-[3px] rounded-full bg-[#356059]" />
      <span className="h-[9px] w-[3px] rounded-full bg-[#356059]" />
    </span>
  );
}

export function DuotonePlayIcon() {
  return (
    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#E4F3F7]">
      <svg width="29" height="29" viewBox="0 0 29 29" fill="none" aria-hidden="true">
        <circle cx="14.5" cy="14.5" r="14.5" fill="#2C6E84" />
        <path d="M11.8 9.6L20.1 14.5L11.8 19.4V9.6Z" fill="#FFFFFF" />
      </svg>
    </span>
  );
}

export function DuotoneArrowRightIcon() {
  return (
    <span className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-[19px] bg-[#E5B35C]">
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path
          d="M6 14H21M21 14L14.5 7.5M21 14L14.5 20.5"
          stroke="#1E1608"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function DuotoneMenuIcon({ open }: { open: boolean }) {
  return (
    <span className="inline-flex h-full w-full shrink-0 flex-col items-center justify-center gap-[4px] bg-[#EFF5F1]">
      {open ? (
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M5 5L15 15M15 5L5 15" stroke="#356059" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      ) : (
        <>
          <span className="h-[3px] w-[20px] rounded-full bg-[#356059]" />
          <span className="ml-[12px] h-[3px] w-[14px] self-start rounded-full bg-[#E5B35C]" />
          <span className="h-[3px] w-[20px] rounded-full bg-[#356059]" />
        </>
      )}
    </span>
  );
}

const LOAD_COLORS = ['#84B597', '#4A8276', '#D9A05B', '#D08367', '#B84A39'] as const;

export function MentalLoadBar({
  level,
  size = 'md',
}: {
  level: 1 | 2 | 3 | 4 | 5;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}) {
  const segClass =
    size === 'xs'
      ? 'h-[5px] w-[14px]'
      : size === 'sm'
        ? 'h-[5px] w-[16px]'
        : size === 'md'
          ? 'h-[7px] flex-1'
          : size === 'lg'
            ? 'h-[8px] flex-1'
            : 'h-[8px] w-[54px]';
  const gapClass =
    size === 'xs'
      ? 'gap-[3px]'
      : size === 'sm'
        ? 'gap-[4px]'
        : size === 'md'
          ? 'gap-[6px]'
          : 'gap-[8px]';

  return (
    <div
      role="img"
      className={`flex items-center ${gapClass}`}
      aria-label={`Beban mental ${level} dari 5`}
    >
      {[1, 2, 3, 4, 5].map((index) => (
        <span
          key={index}
          className={`rounded-full transition-colors duration-300 ${segClass}`}
          style={{
            backgroundColor: index <= level ? LOAD_COLORS[index - 1] : '#E2ECE9',
          }}
        />
      ))}
    </div>
  );
}

export function AppRailIcon({ kind }: { kind: 'leaf' | 'clock' | 'drop' | 'calendar' | 'shield' }) {
  if (kind === 'leaf') {
    return (
      <span className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-[#E5B35C]">
        <svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M16 4C9.2 4 4 9.2 4 16C10.8 16 16 10.8 16 4Z" fill="#1E1608" />
          <path d="M6.5 13.5L13.5 6.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </span>
    );
  }
  if (kind === 'clock') {
    return (
      <span className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-white">
        <svg width="21" height="21" viewBox="0 0 22 22" fill="none" aria-hidden="true">
          <circle cx="11" cy="11" r="9.5" stroke="#566562" strokeWidth="1.6" />
          <path d="M11 6V11" stroke="#566562" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M11 11L15 11" stroke="#84B597" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="11" cy="11" r="1.8" fill="#566562" />
        </svg>
      </span>
    );
  }
  if (kind === 'drop') {
    return (
      <span className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-white">
        <svg width="18" height="20" viewBox="0 0 18 20" fill="none" aria-hidden="true">
          <path
            d="M9 1.5C9 1.5 16 8.2 16 12.8C16 16.5 12.9 19 9 19C5.1 19 2 16.5 2 12.8C2 8.2 9 1.5 9 1.5Z"
            fill="#566562"
          />
          <ellipse cx="6.8" cy="13.2" rx="1.6" ry="2.4" fill="#2C6E84" />
        </svg>
      </span>
    );
  }
  if (kind === 'calendar') {
    return (
      <span className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-white">
        <svg width="21" height="19" viewBox="0 0 21 19" fill="none" aria-hidden="true">
          <rect x="1" y="1" width="19" height="17" rx="4" stroke="#566562" strokeWidth="1.6" />
          <path d="M1 5C1 2.8 2.8 1 5 1H16C18.2 1 20 2.8 20 5V6.5H1V5Z" fill="#566562" />
          <circle cx="7.5" cy="12" r="2" fill="#84B597" />
          <circle cx="13.5" cy="12" r="2" fill="#84B597" />
        </svg>
      </span>
    );
  }
  return (
    <span className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-white">
      <svg width="18" height="20" viewBox="0 0 18 20" fill="none" aria-hidden="true">
        <path
          d="M1.5 4C1.5 2.3 2.8 1 4.5 1H13.5C15.2 1 16.5 2.3 16.5 4V10.5C16.5 14.9 12.8 18 9 19C5.2 18 1.5 14.9 1.5 10.5V4Z"
          fill="#566562"
        />
        <circle cx="9" cy="8.5" r="2.8" fill="#2B5B5E" />
        <rect x="8.1" y="10.8" width="1.8" height="3.8" rx="0.9" fill="#2B5B5E" />
      </svg>
    </span>
  );
}
