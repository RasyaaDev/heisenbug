import { useState } from 'react';
import { saveOnboarding } from '../../lib/api';
import type { OnboardingProfile } from '../../types/api';
import {
  getTimezoneShortLabel,
  normalizeHhmm,
  normalizeRoleChoice,
  normalizeStretchFrequency,
  normalizeWorkDays,
} from '../../utils/onboardingUtils';
import type { NotificationPrefs } from '../../utils/settingsStorage';
import { SettingsToggle } from './SettingsPrimitives';

interface SettingsNotificationsTabProps {
  profile: OnboardingProfile | null;
  fallbackTimezone: string;
  prefs: NotificationPrefs;
  onChangePrefs: (next: NotificationPrefs) => void;
  onProfileSynced: (next: OnboardingProfile) => void;
}

const DAY_NAMES: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
};

export function SettingsNotificationsTab({
  profile,
  fallbackTimezone,
  prefs,
  onChangePrefs,
  onProfileSynced,
}: SettingsNotificationsTabProps) {
  const [syncing, setSyncing] = useState(false);

  const timezone = profile?.timezone || fallbackTimezone || 'Asia/Jakarta';
  const tzLabel = getTimezoneShortLabel(timezone);
  const workStart = normalizeHhmm(profile?.work_start, '09:00');
  const workEnd = normalizeHhmm(profile?.work_end, '17:00');
  const stretchMinutes = normalizeStretchFrequency(profile?.stretch_interval_minutes);
  const activeDays = normalizeWorkDays(profile?.work_days);
  const offDays = [1, 2, 3, 4, 5, 6, 7]
    .filter((id) => !activeDays.includes(id))
    .map((id) => DAY_NAMES[id]);
  const offDaysText =
    offDays.length > 0 ? `hari ${offDays.join(' dan ')}` : 'hari libur yang kamu pilih';

  async function handleToggle(key: keyof NotificationPrefs, nextValue: boolean) {
    const updated: NotificationPrefs = {
      ...prefs,
      [key]: nextValue,
    };
    onChangePrefs(updated);

    if (!profile?.onboarding_completed) return;
    const anyWorkNudgeOn =
      updated.morningCurhat ||
      updated.stretchReminder ||
      updated.eyeAndHydration ||
      updated.closeDayAlarm;

    if (anyWorkNudgeOn === profile.nudges_enabled) return;

    setSyncing(true);
    try {
      const res = await saveOnboarding({
        work_start: workStart,
        work_end: workEnd,
        breaks: profile.breaks,
        work_days: activeDays,
        stretch_interval_minutes: stretchMinutes,
        role: normalizeRoleChoice(profile.role),
        timezone,
        nudges_enabled: anyWorkNudgeOn,
      });
      onProfileSynced(res.data.profile);
    } catch {
      return;
    } finally {
      setSyncing(false);
    }
  }

  const rows: Array<{
    key: keyof NotificationPrefs;
    title: string;
    description: string;
  }> = [
    {
      key: 'morningCurhat',
      title: `Sapaan Curhat Pagi (${workStart} ${tzLabel})`,
      description: 'Pengingat hangat untuk menulis curhat dan menyusun 3 Tugas Utama.',
    },
    {
      key: 'stretchReminder',
      title: `Pengingat Stretch Fisik Tiap ${stretchMinutes} Menit`,
      description: 'Ajak peregangan bahu dan leher 3 menit di sela kerja tanpa suara keras.',
    },
    {
      key: 'eyeAndHydration',
      title: 'Rehat Mata 20-20-20 & Hidrasi Air Putih',
      description: 'Tawarkan jeda layar 20 detik dan minum segelas air setelah sesi fokus selesai.',
    },
    {
      key: 'closeDayAlarm',
      title: `Alarm Ramah Tutup Laptop (${workEnd} ${tzLabel})`,
      description: 'Buka ritual 1 menit untuk merapikan sisa tugas ke besok dan menyenyapkan notifikasi.',
    },
    {
      key: 'quietOnDaysOff',
      title: 'Mode Senyap Otomatis di Hari Libur',
      description: `Matikan seluruh pengingat kerja pada ${offDaysText}.`,
    },
    {
      key: 'weeklyInsightEmail',
      title: 'Ringkasan Insight Mingguan via Email',
      description: 'Kirim rekap singkat pola beban mental tiap Jumat sore tanpa teks curhat asli.',
    },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto px-6 py-2 sm:px-7">
        {rows.map((row, idx) => (
          <div
            key={row.key}
            className={`flex items-center justify-between gap-4 py-4 ${
              idx < rows.length - 1 ? 'border-b border-[#EAF0EE]' : ''
            }`}
          >
            <div className="min-w-0 pr-2">
              <p className="text-[14px] font-semibold text-[#111817]">{row.title}</p>
              <p className="mt-0.5 text-[12.5px] leading-[19px] text-[#566562]">
                {row.description}
              </p>
            </div>
            <SettingsToggle
              checked={prefs[row.key]}
              onChange={(val) => void handleToggle(row.key, val)}
              ariaLabel={row.title}
            />
          </div>
        ))}
      </div>

      <div className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-t border-[#EAF0EE] bg-white px-6 sm:px-7">
        <p className="text-[12.5px] text-[#566562]">
          {syncing
            ? 'Menyinkronkan preferensi pengingat...'
            : 'Perubahan toggle notifikasi langsung tersimpan.'}
        </p>
      </div>
    </div>
  );
}
