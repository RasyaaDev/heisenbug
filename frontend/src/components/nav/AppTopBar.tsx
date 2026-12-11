import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { OnboardingProfile, PublicUser } from '../../types/api';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import type { SettingsTabId } from '../../utils/settingsStorage';

interface AppTopBarProps {
  showDesktopBar: boolean;
  dateLabel: string;
  user: PublicUser;
  isDemo?: boolean;
  onboardingProfile: OnboardingProfile | null;
  onOpenSettings: (tab?: SettingsTabId) => void;
  onResetDemo?: () => void;
  onSignOut: () => void;
}

const uwindMark = '/brand/uwind-mark.png';

export function AppTopBar({
  showDesktopBar,
  dateLabel,
  user,
  isDemo = false,
  onboardingProfile,
  onOpenSettings,
  onResetDemo,
  onSignOut,
}: AppTopBarProps) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const tzLabel = getTimezoneShortLabel(onboardingProfile?.timezone || user.timezone || 'Asia/Jakarta');
  const workStart = onboardingProfile?.work_start ?? '09:00';
  const workEnd = onboardingProfile?.work_end ?? '17:00';
  const rhythmLabel = `${workStart}-${workEnd} ${tzLabel}`;
  const avatarSrc = `/profile/avatars/${user.avatar_id ?? 'avatar-01'}.png`;

  return (
    <>
      <div className="sticky top-0 z-30 -mx-4 mb-4 flex items-center justify-between border-b border-[#EAF1EE] bg-white/95 px-4 pb-3 pt-4 backdrop-blur-md lg:hidden">
        <Link to="/" className="inline-flex items-center gap-2">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#3F615C]">
            <img src={uwindMark} alt="Uwind" className="h-[22px] w-[22px] object-contain" />
          </span>
          <span className="text-[13px] font-medium text-[#566562]">{dateLabel}</span>
        </Link>

        <div className="flex items-center gap-2">
          {isDemo && (
            <span className="inline-flex h-9 items-center rounded-full bg-[#FBF2E0] px-2.5 text-[11px] font-bold text-[#6B4812]">
              Demo
            </span>
          )}
          <button
            type="button"
            onClick={() => onOpenSettings('schedule')}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E3ECE9] bg-white px-3 text-[11.5px] font-semibold text-[#356059]"
          >
            {rhythmLabel}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex h-9 items-center rounded-full border border-[#E3ECE9] bg-white px-3 text-[12px] font-semibold text-[#111817]"
          >
            {isDemo ? 'Keluar Demo' : 'Keluar'}
          </button>
        </div>
      </div>

      {showDesktopBar && (
        <header
          ref={menuRef}
          className="sticky top-0 z-30 mb-3 hidden w-full items-center justify-between bg-white/95 pb-3 pt-5 backdrop-blur-md lg:flex"
        >
          <div className="inline-flex h-11 items-center pl-1 text-[13px] font-medium text-[#566562]">
            {dateLabel}
          </div>

          <div className="relative flex items-center gap-3">
            {isDemo && (
              <span className="inline-flex h-9 items-center rounded-full border border-[#E7CE97] bg-[#FBF2E0] px-3 text-[12px] font-bold text-[#6B4812]">
                Mode Akun Demo
              </span>
            )}
            <button
              type="button"
              onClick={() => onOpenSettings('schedule')}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-[#E3ECE9] bg-white px-4 text-[12px] font-semibold text-[#356059] transition-colors hover:bg-[#F7FAF9]"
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

            <button
              type="button"
              aria-label="Notifikasi pengingat"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setProfileMenuOpen(false);
              }}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E3ECE9] bg-white text-[#111817] transition-colors hover:bg-[#F7FAF9]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M18 16V11C18 7.7 15.3 5 12 5C8.7 5 6 7.7 6 11V16L4 18H20L18 16Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M9.8 20.5C10.4 21.1 11.2 21.5 12 21.5C12.8 21.5 13.6 21.1 14.2 20.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              className="inline-flex h-11 items-center gap-2.5 rounded-full border border-[#E3ECE9] bg-white pl-[7px] pr-3.5 text-[13px] font-semibold text-[#111817] transition-colors hover:bg-[#F7FAF9]"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#E5F2EC]">
                <img src={avatarSrc} alt={user.nama} className="h-full w-full object-cover" />
              </span>
              <span className="max-w-[140px] truncate">{user.nama}</span>
              <svg width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true">
                <path
                  d="M1 1L5 5L9 1"
                  stroke="#566562"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            {notifOpen && (
              <div className="absolute right-14 top-14 z-40 w-[280px] rounded-[16px] border border-[#DCE8E6] bg-white p-4 shadow-[0_12px_28px_rgba(17,24,23,0.1)]">
                <p className="text-[12px] font-bold text-[#111817]">Pengingat Pelan</p>
                <p className="mt-1 text-[12.5px] leading-[18px] text-[#566562]">
                  {onboardingProfile?.nudges_enabled
                    ? `Aktif: jeda stretch setiap ${onboardingProfile.stretch_interval_minutes} menit selama jam kerja.`
                    : 'Pengingat lembut sedang dimatikan. Kamu bisa aktifkan kapan saja di Pengaturan Ritme.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onOpenSettings('notifications');
                  }}
                  className="mt-3 inline-flex text-[12px] font-semibold text-[#356059] hover:underline"
                >
                  Ubah preferensi pengingat
                </button>
              </div>
            )}

            {profileMenuOpen && (
              <div className="absolute right-0 top-14 z-40 w-[220px] rounded-[16px] border border-[#DCE8E6] bg-white p-2 shadow-[0_12px_28px_rgba(17,24,23,0.1)]">
                <div className="border-b border-[#EAF0EE] px-3 py-2">
                  <p className="truncate text-[13px] font-bold text-[#111817]">{user.nama}</p>
                  <p className="truncate text-[11.5px] text-[#566562]">@{user.usn}</p>
                </div>
                <Link
                  to="/profile"
                  onClick={() => setProfileMenuOpen(false)}
                  className="mt-1 flex w-full items-center rounded-[10px] px-3 py-2 text-left text-[13px] font-medium text-[#111817] hover:bg-[#F2F7F5]"
                >
                  Profil Saya
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenSettings('schedule');
                  }}
                  className="flex w-full items-center rounded-[10px] px-3 py-2 text-left text-[13px] font-medium text-[#111817] hover:bg-[#F2F7F5]"
                >
                  Pengaturan
                </button>
                <Link
                  to="/"
                  onClick={() => setProfileMenuOpen(false)}
                  className="flex w-full items-center rounded-[10px] px-3 py-2 text-left text-[13px] font-medium text-[#111817] hover:bg-[#F2F7F5]"
                >
                  Halaman Utama Publik
                </Link>
                {isDemo && onResetDemo && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onResetDemo();
                    }}
                    className="flex w-full items-center rounded-[10px] px-3 py-2 text-left text-[13px] font-medium text-[#356059] hover:bg-[#EFF5F1]"
                  >
                    Reset Data Demo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onSignOut();
                  }}
                  className="mt-1 flex w-full items-center rounded-[10px] px-3 py-2 text-left text-[13px] font-semibold text-[#7D3022] hover:bg-[#FBECE8]"
                >
                  {isDemo ? 'Keluar Mode Demo' : 'Keluar'}
                </button>
              </div>
            )}
          </div>
        </header>
      )}
    </>
  );
}
