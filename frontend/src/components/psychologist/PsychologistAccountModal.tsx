import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError, changePassword } from '../../lib/api';
import type { PublicUser } from '../../types/api';

interface PsychologistAccountModalProps {
  open: boolean;
  user: PublicUser;
  sippNumber: string;
  onClose: () => void;
  onPasswordChanged: (nextUser: PublicUser) => void;
  onSignOut: () => void;
}

export function PsychologistAccountModal({
  open,
  user,
  sippNumber,
  onClose,
  onPasswordChanged,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1716]/45 p-3 backdrop-blur-[2px] sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[540px] overflow-hidden rounded-[18px] border border-[#DDE7E4] bg-white shadow-[0_24px_60px_rgba(15,23,22,0.22)]">
        <header className="flex items-center justify-between border-b border-[#EAF0EE] px-6 py-4">
          <div>
            <h2 className="text-[17px] font-bold text-[#111817]">Akun Psikolog Mitra</h2>
            <p className="text-[12px] text-[#566562]">
              {user.email} · {sippNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup akun psikolog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] text-[#4B5B58] hover:bg-[#F2F7F5]"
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

        <div className="flex flex-col gap-5 px-6 py-5">
          <form onSubmit={(e) => void handleChangePassword(e)} className="flex flex-col gap-3">
            <p className="text-[14px] font-semibold text-[#111817]">Ubah Kata Sandi</p>
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Kata sandi saat ini"
              className="h-10 w-full rounded-[11px] border border-[#9DB3AE] px-3.5 text-[13.5px] text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
            />
            <input
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Kata sandi baru (minimal 8 karakter, huruf & angka)"
              className="h-10 w-full rounded-[11px] border border-[#9DB3AE] px-3.5 text-[13.5px] text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
            />
            <button
              type="submit"
              disabled={savingPw}
              className="inline-flex h-10 self-start items-center justify-center rounded-[11px] bg-[#2F5952] px-5 text-[13px] font-semibold text-white hover:bg-[#244741] disabled:opacity-55"
            >
              {savingPw ? 'Menyimpan...' : 'Simpan Kata Sandi'}
            </button>
          </form>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-[11px] border border-[#EABEB4] bg-[#FBECE8] px-3.5 py-2.5 text-[12.5px] font-medium text-[#7D3022]"
            >
              {errorMessage}
            </div>
          )}
          {statusMessage && (
            <div
              role="status"
              className="rounded-[11px] border border-[#CBE0D8] bg-[#EFF5F1] px-3.5 py-2.5 text-[12.5px] font-medium text-[#234A42]"
            >
              {statusMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#EAF0EE] pt-4">
            <span className="text-[12px] text-[#566562]">Role aktif: Psikolog Mitra</span>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-10 items-center justify-center rounded-[11px] border border-[#F0D4CE] bg-[#FDF2F0] px-5 text-[13px] font-semibold text-[#8C2D19] hover:bg-[#FBE4DF]"
            >
              Keluar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
