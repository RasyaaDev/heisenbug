import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  loadSettingsPrefs,
  saveSettingsPrefs,
  type NotificationPrefs,
  type PrivacyPrefs,
  type SettingsTabId,
  type UwindSettingsPrefs,
} from '../../utils/settingsStorage';
import { SettingsAccountTab } from './SettingsAccountTab';
import { SettingsNotificationsTab } from './SettingsNotificationsTab';
import { SettingsTabIcon } from './SettingsPrimitives';
import { SettingsPrivacyTab } from './SettingsPrivacyTab';
import { SettingsScheduleTab } from './SettingsScheduleTab';

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsTabId;
  isDemo?: boolean;
  onClose: () => void;
  onResetDemo?: () => void;
  onSignOut: () => void;
  onHistoryCleared?: () => void;
  onAccountDeleted: () => void;
}

const SETTINGS_TABS: Array<{ id: SettingsTabId; navLabel: string; headerTitle: string }> = [
  { id: 'schedule', navLabel: 'Jadwal & Ritme', headerTitle: 'Jadwal & Ritme' },
  { id: 'notifications', navLabel: 'Notifikasi', headerTitle: 'Notifikasi & Pengingat' },
  { id: 'privacy', navLabel: 'Privasi & Data', headerTitle: 'Privasi & Data' },
  { id: 'account', navLabel: 'Akun & Keamanan', headerTitle: 'Akun & Keamanan' },
];

export function SettingsModal({
  open,
  initialTab = 'schedule',
  isDemo = false,
  onClose,
  onResetDemo,
  onSignOut,
  onHistoryCleared,
  onAccountDeleted,
}: SettingsModalProps) {
  const navigate = useNavigate();
  const { user, onboardingProfile, setOnboardingProfile, setAuthenticatedUser } = useAuth();
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [prefs, setPrefs] = useState<UwindSettingsPrefs>(() => loadSettingsPrefs());
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setPrefs(loadSettingsPrefs());
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const rafId = window.requestAnimationFrame(() => {
      const container = dialogRef.current;
      if (!container) return;
      const focusables = container.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      focusables[0]?.focus();
    });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const container = dialogRef.current;
      if (!container) return;
      const focusables = Array.from(
        container.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open || !user) {
    return null;
  }

  const activeMeta =
    SETTINGS_TABS.find((tab) => tab.id === activeTab) ?? SETTINGS_TABS[0]!;

  function handleNotificationsChange(next: NotificationPrefs) {
    const updated: UwindSettingsPrefs = { ...prefs, notifications: next };
    setPrefs(updated);
    saveSettingsPrefs(updated);
  }

  function handlePrivacyChange(next: PrivacyPrefs) {
    const updated: UwindSettingsPrefs = { ...prefs, privacy: next };
    setPrefs(updated);
    saveSettingsPrefs(updated);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pengaturan Uwind"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1716]/45 p-3 backdrop-blur-[2px] sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="flex h-[min(var(--uwind-settings-modal-h),90dvh)] w-full max-w-[920px] flex-col overflow-hidden rounded-[20px] border border-[#DDE7E4] bg-white shadow-[0_24px_60px_rgba(15,23,22,0.22)] md:flex-row"
      >
        <aside className="flex shrink-0 flex-col justify-between border-b border-[#EAF0EE] bg-[#F7FAF9] md:w-[236px] md:border-b-0 md:border-r">
          <div className="px-4 pb-3 pt-5 md:px-3 md:pb-4">
            <div className="px-2">
              <h2 className="text-[17px] font-bold leading-[24px] text-[#111817]">Pengaturan</h2>
              <p className="mt-0.5 text-[12px] text-[#566562]">Preferensi akun &amp; ritme</p>
            </div>

            <nav
              aria-label="Kategori pengaturan"
              className="mt-4 flex gap-1 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0"
            >
              {SETTINGS_TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex h-10 shrink-0 items-center gap-2.5 rounded-[10px] px-3 text-[13px] transition-colors md:h-[44px] md:w-full ${
                      active
                        ? 'bg-[#E5F2EC] font-semibold text-[#111817]'
                        : 'font-medium text-[#4B5B58] hover:bg-[#EDF4F1] hover:text-[#111817]'
                    }`}
                  >
                    <SettingsTabIcon id={tab.id} active={active} />
                    <span className="whitespace-nowrap">{tab.navLabel}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-col gap-2 border-t border-[#EAF0EE] px-3 py-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/profile');
              }}
              className="flex w-full items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-left transition-colors hover:bg-[#E5F2EC]/70"
            >
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#E5F2EC]">
                <img
                  src={`/profile/avatars/${user.avatar_id ?? 'avatar-01'}.png`}
                  alt={user.nama}
                  className="h-full w-full object-cover"
                />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-[#111817]">{user.nama}</p>
                <p className="truncate text-[11.5px] text-[#356059]">Lihat Profil Saya</p>
              </div>
            </button>

            {isDemo && onResetDemo && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onResetDemo();
                }}
                className="flex h-9 w-full items-center justify-center rounded-[10px] border border-[#CBE0D8] bg-white px-3 text-[12.5px] font-semibold text-[#356059] transition-colors hover:bg-[#EFF5F1]"
              >
                Reset Data Demo
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-[10px] border border-[#F0D4CE] bg-[#FDF2F0] px-3 text-[13px] font-semibold text-[#8C2D19] transition-colors hover:bg-[#FBE4DF]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M14 4H6.5C5.67 4 5 4.67 5 5.5V18.5C5 19.33 5.67 20 6.5 20H14M10 12H20M20 12L16.5 8.5M20 12L16.5 15.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{isDemo ? 'Keluar Mode Demo' : 'Keluar'}</span>
            </button>
          </div>
        </aside>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-white">
          <header className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-[#EAF0EE] px-6 sm:px-7">
            <h3 className="text-[17px] font-bold leading-[24px] text-[#111817]">
              {activeMeta.headerTitle}
            </h3>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pengaturan"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-[#4B5B58] transition-colors hover:bg-[#F2F7F5] hover:text-[#111817]"
            >
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M3 3L13 13M13 3L3 13"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </header>

          <div className="min-h-0 flex-1">
            {activeTab === 'schedule' && (
              <SettingsScheduleTab
                profile={onboardingProfile}
                fallbackTimezone={user.timezone}
                onProfileSaved={setOnboardingProfile}
              />
            )}

            {activeTab === 'notifications' && (
              <SettingsNotificationsTab
                profile={onboardingProfile}
                fallbackTimezone={user.timezone}
                prefs={prefs.notifications}
                onChangePrefs={handleNotificationsChange}
                onProfileSynced={setOnboardingProfile}
              />
            )}

            {activeTab === 'privacy' && (
              <SettingsPrivacyTab
                prefs={prefs.privacy}
                onChangePrefs={handlePrivacyChange}
                onHistoryCleared={() => {
                  onHistoryCleared?.();
                }}
              />
            )}

            {activeTab === 'account' && (
              <SettingsAccountTab
                onPasswordChanged={setAuthenticatedUser}
                onAccountDeleted={onAccountDeleted}
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
