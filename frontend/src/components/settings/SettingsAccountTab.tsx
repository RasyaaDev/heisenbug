import { useState, type FormEvent } from 'react';
import { ApiClientError, changePassword, deleteMyAccount } from '../../lib/api';
import type { PublicUser } from '../../types/api';
import { clearLocalCurhatAndBrainDump } from '../../utils/settingsStorage';

interface SettingsAccountTabProps {
  onPasswordChanged: (nextUser: PublicUser) => void;
  onAccountDeleted: () => void;
}

export function SettingsAccountTab({
  onPasswordChanged,
  onAccountDeleted,
}: SettingsAccountTabProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function handleSavePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!currentPassword) {
      setErrorMessage('Masukkan kata sandi saat ini terlebih dahulu.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setErrorMessage('Kata sandi baru minimal 8 karakter dan menggabungkan huruf serta angka.');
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
      if (err instanceof ApiClientError) {
        const fieldMessages = err.details?.fieldErrors
          ? Object.values(err.details.fieldErrors).flat().filter(Boolean)
          : [];
        setErrorMessage(fieldMessages[0] ?? err.message);
      } else {
        setErrorMessage('Gagal memperbarui kata sandi. Coba lagi sebentar ya.');
      }
    } finally {
      setSavingPw(false);
    }
  }

  async function handleDeleteAccount() {
    setDeletingAccount(true);
    setErrorMessage(null);
    try {
      await deleteMyAccount();
      clearLocalCurhatAndBrainDump();
      onAccountDeleted();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Gagal menghapus akun. Coba lagi ya.',
      );
      setDeletingAccount(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto px-6 py-5 sm:px-7">
        <form onSubmit={(e) => void handleSavePassword(e)} className="border-b border-[#EAF0EE] pb-5">
          <p className="text-[14px] font-semibold text-[#111817]">Ubah Kata Sandi</p>

          <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-current-pw"
                className="block text-[12.5px] font-medium text-[#4B5B58]"
              >
                Kata Sandi Saat Ini
              </label>
              <input
                id="settings-current-pw"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Masukkan kata sandi saat ini..."
                className="mt-1.5 h-11 w-full rounded-[11px] border border-[#9DB3AE] bg-white px-3.5 text-[13.5px] text-[#111817] placeholder:text-[#5C6E6A] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
              />
            </div>

            <div>
              <label
                htmlFor="settings-new-pw"
                className="block text-[12.5px] font-medium text-[#4B5B58]"
              >
                Kata Sandi Baru (Min. 8 Karakter)
              </label>
              <input
                id="settings-new-pw"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Masukkan kata sandi baru..."
                className="mt-1.5 h-11 w-full rounded-[11px] border border-[#9DB3AE] bg-white px-3.5 text-[13.5px] text-[#111817] placeholder:text-[#5C6E6A] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPw}
            className="mt-3.5 inline-flex h-10 items-center justify-center rounded-[10px] bg-[#2F5952] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#244741] disabled:opacity-55"
          >
            {savingPw ? 'Menyimpan...' : 'Simpan Kata Sandi'}
          </button>
        </form>

        <div className="mt-5 rounded-[14px] border border-[#F2D5CF] bg-[#FDF2F0] px-5 py-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#8C2D19]">Hapus Akun Permanen</p>
              <p className="mt-0.5 text-[12.5px] text-[#A44835]">
                Seluruh data, curhat, dan jadwal akan dihapus permanen tanpa retensi.
              </p>
            </div>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(true);
                  setErrorMessage(null);
                  setStatusMessage(null);
                }}
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-[10px] bg-[#BD4B37] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#A13D2B]"
              >
                Hapus Akun
              </button>
            ) : (
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => void handleDeleteAccount()}
                  className="inline-flex h-9 items-center justify-center rounded-[9px] bg-[#BD4B37] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#A13D2B] disabled:opacity-55"
                >
                  {deletingAccount ? 'Menghapus...' : 'Ya, Hapus Akun'}
                </button>
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setConfirmDelete(false)}
                  className="inline-flex h-9 items-center justify-center rounded-[9px] border border-[#E6C5BE] bg-white px-3 text-[12.5px] font-semibold text-[#7D3022] hover:bg-[#FBECE8]"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-[12px] border border-[#EABEB4] bg-[#FBECE8] px-3.5 py-2.5 text-[12.5px] font-medium text-[#7D3022]"
          >
            {errorMessage}
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            className="mt-4 rounded-[12px] border border-[#CBE0D8] bg-[#EFF5F1] px-3.5 py-2.5 text-[12.5px] font-medium text-[#234A42]"
          >
            {statusMessage}
          </div>
        )}
      </div>

      <div className="flex h-[68px] shrink-0 items-center border-t border-[#EAF0EE] bg-white px-6 sm:px-7">
        <p className="text-[12.5px] text-[#566562]">
          Keamanan sesi dipantau langsung dari akun Uwind kamu.
        </p>
      </div>
    </div>
  );
}
