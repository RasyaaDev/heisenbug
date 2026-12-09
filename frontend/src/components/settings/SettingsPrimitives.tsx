import type { SettingsTabId } from '../../utils/settingsStorage';

interface SettingsToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  tone?: 'default' | 'sanctuary';
  disabled?: boolean;
}

export function SettingsToggle({
  checked,
  onChange,
  ariaLabel,
  tone = 'default',
  disabled = false,
}: SettingsToggleProps) {
  const trackColor =
    tone === 'sanctuary'
      ? checked
        ? 'bg-[#74B395]'
        : 'bg-[#3C5752]'
      : checked
        ? 'bg-[#2F5952]'
        : 'bg-[#8FA09C]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[24px] w-[42px] shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059] focus-visible:ring-offset-2 disabled:opacity-50 ${trackColor}`}
    >
      <span
        className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-[21px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );
}

export function SettingsTabIcon({ id, active }: { id: SettingsTabId; active: boolean }) {
  const stroke = active ? '#2F5952' : '#566562';

  if (id === 'schedule') {
    return (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" stroke={stroke} strokeWidth="1.8" />
        <path d="M12 7.5V12L15 13.8" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (id === 'notifications') {
    return (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M18 16V11C18 7.7 15.3 5 12 5C8.7 5 6 7.7 6 11V16L4 18H20L18 16Z"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.8 20.5C10.4 21.1 11.2 21.5 12 21.5C12.8 21.5 13.6 21.1 14.2 20.5"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (id === 'appearance') {
    return (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="4" stroke={stroke} strokeWidth="1.8" />
        <path
          d="M12 3V5M12 19V21M3 12H5M19 12H21M5.6 5.6L7.1 7.1M16.9 16.9L18.4 18.4M18.4 5.6L16.9 7.1M7.1 16.9L5.6 18.4"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (id === 'privacy') {
    return (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 3.5L5.5 6.2V11.8C5.5 16.1 8.3 19.6 12 21C15.7 19.6 18.5 16.1 18.5 11.8V6.2L12 3.5Z"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M9.3 12.2L11.2 14L14.9 10.2"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8.5" r="3.5" stroke={stroke} strokeWidth="1.8" />
      <path
        d="M5.5 19.5C6.4 16.5 9 14.8 12 14.8C15 14.8 17.6 16.5 18.5 19.5"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
