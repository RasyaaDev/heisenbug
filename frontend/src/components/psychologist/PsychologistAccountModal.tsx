import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiClientError, changePassword } from '../../lib/api';
import type { PublicUser } from '../../types/api';
import { getPractitionerInitials } from './psychologistHelpers';

interface PsychologistAccountModalProps {
  open: boolean;
  user: PublicUser;
  isDemo?: boolean;
  displayName: string;
  sippNumber: string;
  avatarUrl?: string;
  onClose: () => void;
  onPasswordChanged: (nextUser: PublicUser) => void;
  onResetDemo?: () => void;
  onSignOut: () => void;
}

function EyeVisibilityIcon({ visible }: { visible: boolean }) {
  if (visible) {
    return (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M3 3L21 21M10.58 10.58A2 2 0 0 0 13.42 13.42M9.88 5.09A10.94 10.94 0 0 1 12 4.9C17 4.9 20.73 8.11 22 12A12.3 12.3 0 0 1 18.62 16.62M6.23 6.23A12.38 12.38 0 0 0 2 12C3.27 15.89 7 19.1 12 19.1A10.6 10.6 0 0 0 15.82 18.4"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M2 12C3.27 8.11 7 4.9 12 4.9C17 4.9 20.73 8.11 22 12C20.73 15.89 17 19.1 12 19.1C7 19.1 3.27 15.89 2 12Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function PsychologistAccountModal({
  open,
  user,
  isDemo = false,
  displayName,
  sippNumber,
  avatarUrl = '/care/mascots/psikolog-1.png',
  onClose,
  onPasswordChanged,
  onResetDemo,
  onSignOut,
}: PsychologistAccountModalProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setCurrentPassword('');
    setNewPassword('');
    setErrorMessage(null);
    setStatusMessage(null);
    setShowCurrent(false);
    setShowNew(false);
    setAvatarLoadError(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const rafId = window.requestAnimationFrame(() => {
      if (closeButtonRef.current) {
        closeButtonRef.current.focus();
      } else {
        const container = dialogRef.current;
        const firstFocusable = container?.querySelector<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        firstFocusable?.focus();
      }
    });

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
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

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  const practitionerName = displayName || user.nama;
  const initials = getPractitionerInitials(practitionerName);
  const resolvedAvatarUrl = avatarUrl.trim();
  const showAvatarImage = resolvedAvatarUrl.length > 0 && !avatarLoadError;

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!currentPassword) {
      setErrorMessage('Masukkan kata sandi saat ini terlebih dahulu.');
      return;
    }
    if (
      newPassword.length < 8 ||
      !/[A-Za-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      setErrorMessage(
        'Kata sandi baru minimal 8 karakter serta mengandung kombinasi huruf dan angka.',
      );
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
      setShowCurrent(false);
      setShowNew(false);
      setStatusMessage(res.data.message);
    } catch (err) {
      if (err instanceof ApiClientError) {
        const fieldMessages = err.details?.fieldErrors
          ? Object.values(err.details.fieldErrors).flat().filter(Boolean)
          : [];
        setErrorMessage(fieldMessages[0] ?? err.message);
      } else {
        setErrorMessage('Gagal memperbarui kata sandi. Silakan coba lagi.');
      }
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="psy-account-modal-title"
      className="uwind-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#0F1716]/45 p-3 backdrop-blur-[2px] sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="uwind-modal-pop max-h-[92dvh] w-full max-w-[500px] overflow-y-auto rounded-[20px] border border-[#DDE7E4] bg-white shadow-[0_24px_60px_rgba(15,23,22,0.22)]"
      >
        <header className="flex items-start justify-between gap-3 border-b border-[#EAF0EE] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[14px] border border-[#D4E4DE] bg-[#E5F2EC] p-1">
              {showAvatarImage ? (
                <img
                  src={resolvedAvatarUrl}
                  alt={practitionerName}
                  onError={() => setAvatarLoadError(true)}
                  className="h-full w-full rounded-[10px] object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center font-uwind-mono text-[14px] font-bold text-[#234A42]">
                  {initials}
                </span>
              )}
            </div>

            <div className="min-w-0">
              <h2
                id="psy-account-modal-title"
                className="truncate text-[16.5px] font-bold text-[#111817]"
              >
                {practitionerName}
              </h2>
              <p className="truncate text-[12.5px] text-[#566562]">{user.email}</p>
              <span className="mt-1 inline-flex items-center rounded-full border border-[#DCE8E4] bg-[#EFF5F1] px-2.5 py-0.5 font-uwind-mono text-[11px] font-semibold text-[#234A42]">
                {sippNumber}
              </span>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan akun psikolog"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[11px] text-[#566562] transition-colors hover:bg-[#EFF5F1] hover:text-[#111817] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:h-10 sm:w-10"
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
            <div className="flex flex-col gap-3 rounded-[14px] border border-[#DCE8E4] bg-[#F7FAF9] p-4">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-[#2F5952]"
                />
                <p className="text-[14px] font-bold text-[#111817]">Mode Demo Psikolog Aktif</p>
              </div>
              <p className="text-[13px] leading-[20px] text-[#4B5B58]">
                Semua perubahan konfirmasi sesi, catatan klinis, jadwal praktik, dan profil disimpan secara lokal di browser tanpa terhubung ke database.
              </p>
              {onResetDemo && (
                <button
                  type="button"
                  onClick={onResetDemo}
                  className="inline-flex min-h-[44px] self-start items-center justify-center rounded-[11px] border border-[#D4E4DE] bg-white px-4 text-[13px] font-semibold text-[#234A42] transition-colors hover:bg-[#EFF5F1] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:h-10 sm:min-h-0"
                >
                  Reset Data Demo
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={(e) => void handleChangePassword(e)} className="flex flex-col gap-3.5">
              <div>
                <p className="text-[14px] font-bold text-[#111817]">Ubah Kata Sandi</p>
                <p className="mt-0.5 text-[12.5px] text-[#566562]">
                  Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.
                </p>
              </div>

              <div>
                <label
                  htmlFor="psy-current-password"
                  className="block text-[12.5px] font-semibold text-[#354643]"
                >
                  Kata sandi saat ini
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="psy-current-password"
                    type={showCurrent ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Masukkan kata sandi saat ini"
                    className="h-11 w-full rounded-[11px] border border-[#9DB3AE] bg-white pl-3.5 pr-12 text-[13.5px] text-[#111817] placeholder:text-[#5E6E6B] transition-colors focus:border-[#2F5952] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((prev) => !prev)}
                    aria-label={
                      showCurrent ? 'Sembunyikan kata sandi saat ini' : 'Tampilkan kata sandi saat ini'
                    }
                    aria-pressed={showCurrent}
                    className="absolute inset-y-0 right-0 my-auto inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[#566562] transition-colors hover:bg-[#EFF5F1] hover:text-[#111817] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:right-1 sm:h-9 sm:w-9"
                  >
                    <EyeVisibilityIcon visible={showCurrent} />
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="psy-new-password"
                  className="block text-[12.5px] font-semibold text-[#354643]"
                >
                  Kata sandi baru
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="psy-new-password"
                    type={showNew ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 8 karakter, huruf dan angka"
                    className="h-11 w-full rounded-[11px] border border-[#9DB3AE] bg-white pl-3.5 pr-12 text-[13.5px] text-[#111817] placeholder:text-[#5E6E6B] transition-colors focus:border-[#2F5952] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((prev) => !prev)}
                    aria-label={
                      showNew ? 'Sembunyikan kata sandi baru' : 'Tampilkan kata sandi baru'
                    }
                    aria-pressed={showNew}
                    className="absolute inset-y-0 right-0 my-auto inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[#566562] transition-colors hover:bg-[#EFF5F1] hover:text-[#111817] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:right-1 sm:h-9 sm:w-9"
                  >
                    <EyeVisibilityIcon visible={showNew} />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingPw}
                className="mt-1 inline-flex min-h-[44px] self-start items-center justify-center rounded-[11px] bg-[#2F5952] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#234A42] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 disabled:opacity-55 sm:h-10 sm:min-h-0"
              >
                {savingPw ? 'Menyimpan...' : 'Simpan Kata Sandi'}
              </button>
            </form>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-[11px] border border-[#F0D4CE] bg-[#FDF2F0] px-3.5 py-2.5 text-[12.5px] font-medium text-[#8E3522]"
            >
              {errorMessage}
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              className="rounded-[11px] border border-[#C6DFD5] bg-[#E8F3EE] px-3.5 py-2.5 text-[12.5px] font-medium text-[#234A42]"
            >
              {statusMessage}
            </div>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAF0EE] bg-[#F7FAF9] px-5 py-4 sm:px-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE8E4] bg-white px-3 py-1 text-[12px] font-semibold text-[#354643]">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#2F5952]" />
            {isDemo ? 'Psikolog Mitra · Demo' : 'Psikolog Mitra'}
          </span>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[11px] border border-[#F0D4CE] bg-[#FDF2F0] px-4 text-[13px] font-semibold text-[#8E3522] transition-colors hover:bg-[#F7DDD8] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:h-10 sm:min-h-0"
          >
            {isDemo ? 'Keluar Mode Demo' : 'Keluar'}
          </button>
        </footer>
      </div>
    </div>
  );
}
