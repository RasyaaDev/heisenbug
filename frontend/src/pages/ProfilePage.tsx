import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { useAppShell } from '../layouts/AppLayout';
import { ApiClientError, updateMyProfile } from '../lib/api';
import type { AvatarId } from '../types/api';
import { formatFullIndonesianDate, getFirstName, useTodayIsoDate } from '../utils/dashboardUtils';
import {
  getTimezoneShortLabel,
  normalizeHhmm,
  normalizeRoleChoice,
  normalizeStretchFrequency,
  normalizeWorkDays,
  type OnboardingRoleChoice,
} from '../utils/onboardingUtils';
import { loadSettingsPrefs } from '../utils/settingsStorage';

const pikoSunglasses = '/profile/mascots/piko-sunglasses.webp';
const pikoGreeting = '/dashboard/mascots/piko-greeting.png';

const AVATAR_IDS: AvatarId[] = [
  'avatar-01',
  'avatar-02',
  'avatar-03',
  'avatar-04',
  'avatar-05',
  'avatar-06',
  'avatar-07',
];

const DAY_SHORT: Record<number, string> = {
  1: 'Sen',
  2: 'Sel',
  3: 'Rab',
  4: 'Kam',
  5: 'Jum',
  6: 'Sab',
  7: 'Min',
};

const ROLE_CARDS: Array<{
  id: OnboardingRoleChoice;
  title: string;
  description: string;
}> = [
  {
    id: 'worker',
    title: 'Pekerja / Profesional',
    description: 'Fokus batas jam kerja 17:00, rapat terjadwal, dan jeda stretch meja.',
  },
  {
    id: 'student',
    title: 'Mahasiswa / Pelajar',
    description: 'Bantu pecah tugas kuliah, skripsi, dan jaga ritme menjelang ujian.',
  },
  {
    id: 'hybrid',
    title: 'Kuliah sambil Kerja',
    description: 'Atur ritme ganda dengan batas beban mental yang lebih terjaga.',
  },
];

function formatWorkDaysRange(days: number[]): string {
  const sorted = normalizeWorkDays(days);
  if (sorted.length === 5 && sorted[0] === 1 && sorted[4] === 5) return 'Sen - Jum';
  if (sorted.length === 6 && sorted[0] === 1 && sorted[5] === 6) return 'Sen - Sab';
  if (sorted.length === 7) return 'Setiap hari';
  return sorted.map((d) => DAY_SHORT[d] ?? '').filter(Boolean).join(', ');
}

function getRoleBadgeLabel(role: OnboardingRoleChoice): string {
  return ROLE_CARDS.find((r) => r.id === role)?.title ?? 'Pekerja / Profesional';
}

export function ProfilePage() {
  const { user, onboardingProfile, setAuthenticatedUser, refreshOnboarding } = useAuth();
  const { setShellConfig, openSettings, showNotice } = useAppShell();

  const timezone = onboardingProfile?.timezone || user?.timezone || 'Asia/Jakarta';
  const todayIso = useTodayIsoDate(timezone);
  const todayLabel = useMemo(() => formatFullIndonesianDate(todayIso), [todayIso]);

  const [nama, setNama] = useState(user?.nama ?? '');
  const [pikoNickname, setPikoNickname] = useState(
    user?.piko_nickname ?? (user ? getFirstName(user.nama) : ''),
  );
  const [personalFocus, setPersonalFocus] = useState(user?.personal_focus ?? '');
  const [role, setRole] = useState<OnboardingRoleChoice>(() =>
    normalizeRoleChoice(user?.role ?? onboardingProfile?.role),
  );
  const [avatarId, setAvatarId] = useState<AvatarId>(user?.avatar_id ?? 'avatar-01');
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    setShellConfig({
      activeNav: null,
      showTopBar: true,
      dateLabel: todayLabel,
      onSelectNav: undefined,
    });
  }, [setShellConfig, todayLabel]);

  useEffect(() => {
    if (!user) return;
    setNama(user.nama);
    setPikoNickname(user.piko_nickname ?? getFirstName(user.nama));
    setPersonalFocus(user.personal_focus ?? '');
    setRole(normalizeRoleChoice(user.role ?? onboardingProfile?.role));
    setAvatarId(user.avatar_id ?? 'avatar-01');
  }, [user, onboardingProfile?.role]);

  if (!user) {
    return null;
  }

  const tzLabel = getTimezoneShortLabel(timezone);
  const workStart = normalizeHhmm(onboardingProfile?.work_start, '09:00');
  const workEnd = normalizeHhmm(onboardingProfile?.work_end, '17:00');
  const firstBreak = onboardingProfile?.breaks?.[0];
  const breakDisplay = firstBreak
    ? `${normalizeHhmm(firstBreak.start, '12:00')} - ${normalizeHhmm(firstBreak.end, '13:00')} ${tzLabel}`
    : 'Tidak diatur';
  const stretchMinutes = normalizeStretchFrequency(onboardingProfile?.stretch_interval_minutes);
  const workDaysLabel = formatWorkDaysRange(onboardingProfile?.work_days ?? [1, 2, 3, 4, 5]);
  const settingsPrefs = loadSettingsPrefs();
  const hasGoogle = user.auth_providers?.includes('google') ?? false;
  const effectiveNickname = pikoNickname.trim() || getFirstName(nama || user.nama);

  function handleRandomizeAvatar() {
    const others = AVATAR_IDS.filter((id) => id !== avatarId);
    const picked = others[Math.floor(Math.random() * others.length)] ?? 'avatar-01';
    setAvatarId(picked);
    setSavedMessage(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedName = nama.trim();
    if (cleanedName.length < 2) {
      setErrorMessage('Nama lengkap minimal 2 karakter ya.');
      return;
    }

    setSaving(true);
    setErrorMessage(null);
    setSavedMessage(null);

    try {
      const res = await updateMyProfile({
        nama: cleanedName,
        piko_nickname: pikoNickname.trim() || null,
        personal_focus: personalFocus.trim() || null,
        avatar_id: avatarId,
        role,
      });
      setAuthenticatedUser(res.data.user);
      await refreshOnboarding();
      setSavedMessage(res.data.message);
      showNotice('Profil berhasil diperbarui.');
    } catch (err) {
      if (err instanceof ApiClientError) {
        const fieldMessages = err.details?.fieldErrors
          ? Object.values(err.details.fieldErrors).flat().filter(Boolean)
          : [];
        setErrorMessage(fieldMessages[0] ?? err.message);
      } else {
        setErrorMessage('Gagal menyimpan profil. Coba lagi sebentar ya.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex w-full flex-col pb-8">
      <section className="relative overflow-visible">
        <div className="relative h-[142px] overflow-hidden rounded-[22px] bg-[linear-gradient(112deg,#E2F1EA_0%,#EDF7F2_52%,#F3F8EE_100%)] sm:h-[158px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-16 h-[220px] w-[280px] rounded-full bg-[#C7E3D7] opacity-65 blur-[55px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[24%] top-6 h-[130px] w-[240px] rounded-full bg-[#FBF1D9] opacity-55 blur-[55px]"
          />
          <img
            src={pikoSunglasses}
            alt="Piko memakai kacamata santai"
            className="pointer-events-none absolute -bottom-3 right-6 h-[138px] w-auto object-contain sm:right-10 sm:h-[154px]"
          />
        </div>

        <div className="relative z-10 -mt-12 flex flex-col justify-between gap-4 px-4 sm:px-7 lg:flex-row lg:items-end">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-5">
            <div className="relative h-[108px] w-[108px] shrink-0">
              <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-4 border-white bg-[#DDF0E7] shadow-[0_6px_18px_rgba(17,24,23,0.08)]">
                <img
                  src={`/profile/avatars/${avatarId}.png`}
                  alt={`Avatar ${nama || user.nama}`}
                  className="h-full w-full object-cover"
                />
              </div>
              <button
                type="button"
                title="Ganti avatar acak"
                aria-label="Ganti avatar acak"
                onClick={handleRandomizeAvatar}
                className="absolute bottom-1 right-1 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#DDE7E4] bg-white text-[#2F5952] shadow-sm transition-colors hover:bg-[#EFF5F1]"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M4 20H8L18.5 9.5C19.3 8.7 19.3 7.3 18.5 6.5L17.5 5.5C16.7 4.7 15.3 4.7 14.5 5.5L4 16V20Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>

            <div className="pb-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#111817] sm:text-[28px]">
                  {nama.trim() || user.nama}
                </h1>
                <span className="inline-flex h-7 items-center rounded-full bg-[#E5F2EC] px-3 text-[12px] font-semibold text-[#234A42]">
                  {getRoleBadgeLabel(role)}
                </span>
              </div>
              <p className="mt-1 text-[13.5px] text-[#566562]">
                {user.email} · Panggilan Piko: <span className="font-medium text-[#111817]">{effectiveNickname}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pb-1">
            <button
              type="button"
              onClick={() => openSettings('schedule')}
              className="inline-flex h-11 items-center gap-2 rounded-[12px] bg-[#2F5952] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#244741]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 7H14M18 7H20M14 5V9M4 12H8M12 12H20M8 10V14M4 17H15M19 17H20M15 15V19"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </svg>
              <span>Buka Pengaturan</span>
            </button>
          </div>
        </div>
      </section>

      <div className="mt-6 grid grid-cols-1 gap-7 px-1 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col">
          <div>
            <h2 className="text-[17px] font-bold text-[#111817]">Identitas &amp; Sapaan</h2>
            <p className="mt-1 text-[13px] text-[#566562]">
              Dipakai Piko untuk menyapa dan menyesuaikan nada curhat harianmu.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-fullname"
                  className="block text-[12.5px] font-medium text-[#4B5B58]"
                >
                  Nama Lengkap
                </label>
                <input
                  id="profile-fullname"
                  type="text"
                  maxLength={100}
                  value={nama}
                  onChange={(e) => {
                    setNama(e.target.value);
                    setSavedMessage(null);
                  }}
                  className="mt-1.5 h-11 w-full rounded-[11px] border border-[#9DB3AE] bg-white px-3.5 text-[14px] text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-nickname"
                  className="block text-[12.5px] font-medium text-[#4B5B58]"
                >
                  Nama Panggilan Piko
                </label>
                <input
                  id="profile-nickname"
                  type="text"
                  maxLength={60}
                  value={pikoNickname}
                  onChange={(e) => {
                    setPikoNickname(e.target.value);
                    setSavedMessage(null);
                  }}
                  placeholder="Contoh: Raka"
                  className="mt-1.5 h-11 w-full rounded-[11px] border border-[#9DB3AE] bg-white px-3.5 text-[14px] text-[#111817] placeholder:text-[#5C6E6A] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
                />
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="profile-focus"
                className="block text-[12.5px] font-medium text-[#4B5B58]"
              >
                Fokus Pribadi (Opsional)
              </label>
              <input
                id="profile-focus"
                type="text"
                maxLength={200}
                value={personalFocus}
                onChange={(e) => {
                  setPersonalFocus(e.target.value);
                  setSavedMessage(null);
                }}
                placeholder="Jaga batas kerja sampai jam 5 sore biar malam bisa istirahat."
                className="mt-1.5 h-11 w-full rounded-[11px] border border-[#9DB3AE] bg-white px-3.5 text-[14px] text-[#111817] placeholder:text-[#5C6E6A] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
              />
            </div>
          </div>

          <div className="my-5 h-px bg-[#EAF0EE]" />

          <div>
            <h2 className="text-[17px] font-bold text-[#111817]">Peran Harian</h2>
            <p className="mt-1 text-[13px] text-[#566562]">
              Menentukan cara Piko memecah tugas dan memberi pengingat jeda rehat.
            </p>

            <div role="radiogroup" aria-label="Peran harian" className="mt-4 flex flex-col gap-3">
              {ROLE_CARDS.map((card) => {
                const active = role === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setRole(card.id);
                      setSavedMessage(null);
                    }}
                    className={`flex items-center justify-between gap-4 rounded-[14px] px-4 py-3.5 text-left transition-colors ${
                      active
                        ? 'border-[1.6px] border-[#2F5952] bg-[#F7FBF9]'
                        : 'border border-[#DDE7E4] bg-white hover:border-[#9DB3AE]'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <span
                        className={`mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                          active ? 'border-[#2F5952]' : 'border-[#9DB3AE]'
                        }`}
                      >
                        {active && <span className="h-2.5 w-2.5 rounded-full bg-[#2F5952]" />}
                      </span>
                      <div>
                        <p className="text-[14px] font-semibold text-[#111817]">{card.title}</p>
                        <p className="mt-0.5 text-[12.5px] leading-[18px] text-[#566562]">
                          {card.description}
                        </p>
                      </div>
                    </div>

                    {active && (
                      <span className="inline-flex h-7 shrink-0 items-center rounded-full bg-[#E5F2EC] px-3 text-[11.5px] font-semibold text-[#234A42]">
                        Aktif
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 rounded-[12px] border border-[#EABEB4] bg-[#FBECE8] px-4 py-2.5 text-[13px] font-medium text-[#7D3022]"
            >
              {errorMessage}
            </div>
          )}

          {savedMessage && (
            <div
              role="status"
              className="mt-5 rounded-[12px] border border-[#CBE0D8] bg-[#EFF5F1] px-4 py-2.5 text-[13px] font-medium text-[#234A42]"
            >
              {savedMessage}
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[#2F5952] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-[#244741] disabled:opacity-55"
            >
              {saving ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
            <p className="text-[12.5px] text-[#566562]">
              Perubahan profil tersimpan di akun Uwind kamu.
            </p>
          </div>
        </form>

        <aside className="flex flex-col">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-[#111817]">Ritme Aktif</h2>
              <button
                type="button"
                onClick={() => openSettings('schedule')}
                className="text-[12.5px] font-semibold text-[#2F5952] hover:underline"
              >
                Ubah di Pengaturan
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3.5 text-[13.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#566562]">Hari kerja</span>
                <span className="font-semibold text-[#111817]">{workDaysLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#566562]">Jam aktif</span>
                <span className="font-uwind-mono font-semibold text-[#111817]">
                  {workStart} - {workEnd} {tzLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#566562]">Istirahat siang</span>
                <span className="font-uwind-mono font-semibold text-[#111817]">
                  {breakDisplay}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#566562]">Jeda stretch</span>
                <span className="font-semibold text-[#111817]">Tiap {stretchMinutes} menit</span>
              </div>
            </div>
          </div>

          <div className="my-6 h-px bg-[#EAF0EE]" />

          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-[#111817]">Privasi &amp; Keamanan</h2>
              <button
                type="button"
                onClick={() => openSettings('privacy')}
                className="text-[12.5px] font-semibold text-[#2F5952] hover:underline"
              >
                Kelola
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3.5 text-[13.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#566562]">Kunci PIN Curhat</span>
                <span
                  className={`inline-flex h-7 items-center rounded-full px-3 text-[12px] font-semibold ${
                    settingsPrefs.privacy.pinEnabled
                      ? 'bg-[#E5F2EC] text-[#234A42]'
                      : 'bg-[#F2F7F5] text-[#566562]'
                  }`}
                >
                  {settingsPrefs.privacy.pinEnabled ? 'Aktif (6 digit)' : 'Nonaktif'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#566562]">Isolasi Kanal Care</span>
                <span className="inline-flex h-7 items-center rounded-full bg-[#E5F2EC] px-3 text-[12px] font-semibold text-[#234A42]">
                  Terpisah
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#566562]">Masuk via</span>
                <span className="font-semibold text-[#111817]">
                  {hasGoogle ? 'Google Terhubung' : 'Email & Kata Sandi'}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-7 flex items-start gap-3.5 rounded-[16px] border border-[#E5EEEC] bg-[#F7FAF9] p-4">
            <img
              src={pikoGreeting}
              alt="Piko menemani pengaturanmu"
              className="h-12 w-12 shrink-0 object-contain"
            />
            <div>
              <p className="text-[13.5px] font-bold text-[#111817]">
                Sapaan Piko: Hangat &amp; Santai
              </p>
              <p className="mt-1 text-[12px] leading-[18px] text-[#566562]">
                Jadwal, notifikasi, dan privasi bisa kamu atur kapan saja lewat jendela Pengaturan
                tanpa pindah halaman.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
