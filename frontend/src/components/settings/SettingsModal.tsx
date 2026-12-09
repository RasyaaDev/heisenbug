import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  applyAppearancePreferences,
  loadSettingsPrefs,
  saveSettingsPrefs,
  type AppearancePrefs,
  type NotificationPrefs,
  type PrivacyPrefs,
  type SettingsTabId,
  type UwindSettingsPrefs,
} from '../../utils/settingsStorage';
import { SettingsAccountTab } from './SettingsAccountTab';
import { SettingsAppearanceTab } from './SettingsAppearanceTab';
import { SettingsNotificationsTab } from './SettingsNotificationsTab';
import { SettingsTabIcon } from './SettingsPrimitives';
import { SettingsPrivacyTab } from './SettingsPrivacyTab';
import { SettingsScheduleTab } from './SettingsScheduleTab';

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsTabId;
  onClose: () => void;
  onSignOut: () => void;
  onHistoryCleared?: () => void;
  onAccountDeleted: () => void;
}

const SETTINGS_TABS: Array<{ id: SettingsTabId; navLabel: string; headerTitle: string }> = [
  { id: 'schedule', navLabel: 'Jadwal & Ritme', headerTitle: 'Jadwal & Ritme' },
  { id: 'notifications', navLabel: 'Notifikasi', headerTitle: 'Notifikasi & Pengingat' },
  { id: 'appearance', navLabel: 'Tampilan', headerTitle: 'Tampilan & Mode Fokus' },
  { id: 'privacy', navLabel: 'Privasi & Data', headerTitle: 'Privasi & Data' },
  { id: 'account', navLabel: 'Akun & Keamanan', headerTitle: 'Akun & Keamanan' },
];

export function SettingsModal({
  open,
  initialTab = 'schedule',
  onClose,
  onSignOut,
  onHistoryCleared,
  onAccountDeleted,
}: SettingsModalProps) {
  const navigate = useNavigate();
  const { user, onboardingProfile, setOnboardingProfile, setAuthenticatedUser } = useAuth();
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [prefs, setPrefs] = useState<UwindSettingsPrefs>(() => loadSettingsPrefs());

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setPrefs(loadSettingsPrefs());
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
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

  function handleAppearanceApply(next: AppearancePrefs) {
    const updated: UwindSettingsPrefs = { ...prefs, appearance: next };
    setPrefs(updated);
    saveSettingsPrefs(updated);
    applyAppearancePreferences(next);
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
      <div className="flex h-[min(680px,90dvh)] w-full max-w-[920px] flex-col overflow-hidden rounded-[20px] border border-[#DDE7E4] bg-white shadow-[0_24px_60px_rgba(15,23,22,0.22)] md:flex-row">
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

          <div className="hidden border-t border-[#EAF0EE] px-3 py-3 md:block">
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/profile');
              }}
              className="flex w-full items-center gap-2.5 rounded-[10px] px-1.5 py-1 text-left transition-colors hover:bg-[#E5F2EC]/70"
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
                <p className="truncate text-[11.5px] text-[#566562]">{user.email}</p>
              </div>
            </button>
          </div>
        </aside>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-white">
          <header className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-[#EAF0EE] px-6 sm:px-7">
            <h3 className="text-[17px] font-bold leading-[24px] text-[#111817]">
              {activeMeta.headerTitle}
            </h3>

            <div className="flex items-center gap-2.5">
              <span className="hidden h-7 items-center rounded-[7px] bg-[#F2F7F5] px-2.5 font-uwind-mono text-[11px] font-semibold text-[#566562] sm:inline-flex">
                Esc
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup pengaturan"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[#4B5B58] transition-colors hover:bg-[#F2F7F5] hover:text-[#111817]"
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
            </div>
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

            {activeTab === 'appearance' && (
              <SettingsAppearanceTab
                prefs={prefs.appearance}
                onApply={handleAppearanceApply}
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
                user={user}
                onPasswordChanged={setAuthenticatedUser}
                onSignOut={onSignOut}
                onAccountDeleted={onAccountDeleted}
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
