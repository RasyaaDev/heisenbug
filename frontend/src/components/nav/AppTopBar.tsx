import { Link } from 'react-router-dom';
import type { OnboardingProfile, PublicUser } from '../../types/api';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import type { SettingsTabId } from '../../utils/settingsStorage';
import type { ActiveFocusSessionSummary } from '../../utils/timerStorage';
import { ReturnToFocusButton } from './ReturnToFocusButton';

interface AppTopBarProps {
  showDesktopBar: boolean;
  dateLabel: string;
  user: PublicUser;
  isDemo?: boolean;
  onboardingProfile: OnboardingProfile | null;
  activeFocus?: ActiveFocusSessionSummary | null;
  onOpenSettings: (tab?: SettingsTabId) => void;
}

const uwindMark = '/brand/uwind-mark.png';

export function AppTopBar({
  showDesktopBar,
  dateLabel,
  user,
  isDemo = false,
  onboardingProfile,
  activeFocus = null,
  onOpenSettings,
}: AppTopBarProps) {
  const tzLabel = getTimezoneShortLabel(onboardingProfile?.timezone || user.timezone || 'Asia/Jakarta');
  const workStart = onboardingProfile?.work_start ?? '09:00';
  const workEnd = onboardingProfile?.work_end ?? '17:00';
  const rhythmLabel = `${workStart}-${workEnd} ${tzLabel}`;
  const avatarSrc = `/profile/avatars/${user.avatar_id ?? 'avatar-01'}.png`;

  return (
    <>
      <div className="sticky top-0 z-30 -mx-4 mb-4 flex items-center justify-between border-b border-[#E6EFEC] bg-white px-4 py-3 lg:hidden">
        <div className="inline-flex items-center gap-2">
          <Link
            to="/dashboard?view=curhat"
            aria-label="Beranda Uwind"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#3F615C]"
          >
            <img src={uwindMark} alt="" aria-hidden="true" className="h-[22px] w-[22px] object-contain" />
          </Link>
          <span className="text-[13px] font-medium text-[#566562]">{dateLabel}</span>
        </div>

        <div className="flex items-center gap-2">
          {activeFocus?.active && (
            <ReturnToFocusButton summary={activeFocus} variant="compact" />
          )}
          {isDemo && (
            <span className="inline-flex h-9 items-center rounded-full bg-[#FBF2E0] px-2.5 text-[11px] font-bold text-[#6B4812]">
              Demo
            </span>
          )}
          <button
            type="button"
            aria-label={`Ritme kerja ${rhythmLabel}, buka pengaturan`}
            onClick={() => onOpenSettings('schedule')}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E3ECE9] bg-white px-3 text-[11.5px] font-semibold text-[#356059]"
          >
            {rhythmLabel}
          </button>
          <button
            type="button"
            aria-label="Profil dan Pengaturan"
            onClick={() => onOpenSettings('schedule')}
            className="inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[#DCE8E6] bg-[#E5F2EC]"
          >
            <img src={avatarSrc} alt={user.nama} className="h-full w-full object-cover" />
          </button>
        </div>
      </div>

      {showDesktopBar && (
        <header
          style={{
            paddingTop: 'var(--uwind-topbar-py)',
            paddingBottom: 'var(--uwind-topbar-py)',
            marginBottom: 'var(--uwind-topbar-mb)',
          }}
          className="sticky top-0 z-30 -ml-5 -mr-8 hidden items-center justify-between border-b border-[#E6EFEC] bg-white pl-6 pr-8 lg:flex"
        >
          <div
            style={{ height: 'var(--uwind-topbar-btn-h)' }}
            className="inline-flex items-center pl-1 text-[13px] font-medium text-[#566562]"
          >
            {dateLabel}
          </div>

          <div className="flex items-center gap-3">
            {activeFocus?.active && (
              <ReturnToFocusButton summary={activeFocus} variant="topbar" />
            )}
            {user.account_role === 'superadmin' && (
              <span className="inline-flex h-9 items-center rounded-full border border-[#CBE0D8] bg-[#E8F3EE] px-3 text-[12px] font-bold text-[#234A42]">
                Superadmin
              </span>
            )}
            {isDemo && (
              <span className="inline-flex h-9 items-center rounded-full border border-[#E7CE97] bg-[#FBF2E0] px-3 text-[12px] font-bold text-[#6B4812]">
                Mode Akun Demo
              </span>
            )}
            <button
              type="button"
              aria-label={`Ritme kerja ${rhythmLabel}, buka pengaturan`}
              onClick={() => onOpenSettings('schedule')}
              style={{ height: 'var(--uwind-topbar-btn-h)' }}
              className="inline-flex items-center gap-2 rounded-full border border-[#E3ECE9] bg-white px-4 text-[12px] font-semibold text-[#356059] transition-colors hover:bg-[#F7FAF9]"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="8.5" stroke="#356059" strokeWidth="1.9" />
                <path
                  d="M12 7.5V12L15 13.8"
                  stroke="#356059"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </svg>
              <span className="font-uwind-mono">{rhythmLabel}</span>
            </button>
          </div>
        </header>
      )}
    </>
  );
}
