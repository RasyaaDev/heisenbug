import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError, changePassword } from '../../lib/api';
import type { PublicUser } from '../../types/api';
import { getPractitionerInitials } from './psychologistHelpers';

interface PsychologistAccountModalProps {
  open: boolean;
  user: PublicUser;
  isDemo?: boolean;
  displayName: string;
  sippNumber: string;
  onClose: () => void;
  onPasswordChanged: (nextUser: PublicUser) => void;
  onResetDemo?: () => void;
  onSignOut: () => void;
}

export function PsychologistAccountModal({
  open,
  user,
  isDemo = false,
  displayName,
  sippNumber,
  onClose,
  onPasswordChanged,
  onResetDemo,
  onSignOut,
}: PsychologistAccountModalProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const initials = getPractitionerInitials(displayName || user.nama);

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!currentPassword || newPassword.length < 8) {
      setErrorMessage('Masukkan kata sandi saat ini dan kata sandi baru minimal 8 karakter.');
      return;
    }
    setSavingPw(true);
    try {
      const res = await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      onPasswordChanged(res.data.user);
      setCurrentPassword('');
      setNewPassword('');
      setStatusMessage(res.data.message);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Gagal memperbarui kata sandi.',
      );
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pengaturan Akun Psikolog"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B26]/45 p-3 sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[500px] overflow-hidden rounded-[12px] border border-[#E2E8EE] bg-white shadow-[0_20px_50px_rgba(15,27,38,0.2)]">
        <header className="flex items-center justify-between gap-3 border-b border-[#E2E8EE] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-[#EAF1F7] font-uwind-mono text-[13px] font-bold text-[#1E3A56]">
              {initials}
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-[16px] font-bold text-[#0F1B26]">
                {displayName || user.nama}
              </h2>
              <p className="truncate text-[12px] text-[#566778]">
                {user.email} · <span className="font-uwind-mono">{sippNumber}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup akun psikolog"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] text-[#566778] transition-colors hover:bg-[#F1F5F8] hover:text-[#0F1B26]"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M3 3L13 13M13 3L3 13"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        <div className="flex flex-col gap-5 px-5 py-5 sm:px-6">
          {isDemo ? (
            <div className="flex flex-col gap-3 rounded-[10px] border border-[#E2E8EE] bg-[#F6F8FA] p-4">
              <p className="text-[13.5px] font-bold text-[#0F1B26]">Mode Demo Psikolog Aktif</p>
              <p className="text-[13px] leading-[19px] text-[#3A4B5C]">
                Semua perubahan konfirmasi sesi, catatan klinis, jadwal praktik, dan profil disimpan secara lokal di browser tanpa terhubung ke database.
              </p>
              {onResetDemo && (
                <button
                  type="button"
                  onClick={onResetDemo}
                  className="inline-flex h-10 self-start items-center justify-center rounded-[8px] border border-[#CBD5DF] bg-white px-4 text-[13px] font-semibold text-[#1E3A56] transition-colors hover:bg-[#EAF1F7]"
                >
                  Reset Data Demo
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={(e) => void handleChangePassword(e)} className="flex flex-col gap-3">
              <p className="text-[13.5px] font-bold text-[#0F1B26]">Ubah Kata Sandi</p>
              <input
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Kata sandi saat ini"
                className="h-10 w-full rounded-[8px] border border-[#CBD5DF] px-3 text-[13.5px] text-[#0F1B26] focus:border-[#2A4B6C] focus:outline-none"
              />
              <input
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Kata sandi baru (minimal 8 karakter, huruf & angka)"
                className="h-10 w-full rounded-[8px] border border-[#CBD5DF] px-3 text-[13.5px] text-[#0F1B26] focus:border-[#2A4B6C] focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingPw}
                className="inline-flex h-10 self-start items-center justify-center rounded-[8px] bg-[#2A4B6C] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#1F3954] disabled:opacity-55"
              >
                {savingPw ? 'Menyimpan...' : 'Simpan Kata Sandi'}
              </button>
            </form>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-[8px] border border-[#E8BDB5] bg-[#FCECE9] px-3.5 py-2.5 text-[12.5px] font-medium text-[#8E2E20]"
            >
              {errorMessage}
            </div>
          )}
          {statusMessage && (
            <div
              role="status"
              className="rounded-[8px] border border-[#B9DCD0] bg-[#E8F5EF] px-3.5 py-2.5 text-[12.5px] font-medium text-[#1D5A44]"
            >
              {statusMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E2E8EE] pt-4">
            <span className="text-[12px] font-medium text-[#566778]">
              {isDemo ? 'Role aktif: Psikolog Mitra (Demo)' : 'Role aktif: Psikolog Mitra'}
            </span>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-10 items-center justify-center rounded-[8px] border border-[#E8BDB5] bg-[#FCECE9] px-4 text-[13px] font-semibold text-[#8E2E20] transition-colors hover:bg-[#F7DDD8]"
            >
              {isDemo ? 'Keluar Mode Demo' : 'Keluar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
