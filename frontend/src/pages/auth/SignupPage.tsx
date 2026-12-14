import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AuthErrorAlert,
  AuthInfoAlert,
  GoogleAuthButton,
  OrDivider,
  PasswordField,
  PrimaryButton,
  TextField,
} from '../../components/auth/AuthPrimitives';
import { useAuth } from '../../context/AuthContext';
import { AuthLayout } from '../../layouts/AuthLayout';
import { ApiClientError, getGoogleAuthUrl, registerUser } from '../../lib/api';
import type { AccountRole, CareCategoryId } from '../../types/api';
import { deriveUsernameFromSignup, randomUsernameSuffix } from '../../utils/authHelpers';

const mascotBeret = '/auth/mascots/mascot-beret.webp';
const mascotCap = '/auth/mascots/mascot-cap.webp';

function mapOAuthErrorMessage(code: string | null): string | null {
  if (!code) return null;
  switch (code) {
    case 'google_not_configured':
      return 'Daftar dengan Google belum aktif di server saat ini. Gunakan email dan kata sandi dulu ya.';
    case 'google_cancelled':
      return 'Pendaftaran dengan Google dibatalkan.';
    case 'google_email_not_verified':
      return 'Email pada akun Google kamu belum terverifikasi.';
    default:
      return 'Gagal menyelesaikan pendaftaran dengan Google. Silakan coba lagi.';
  }
}

export function SignupPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setAuthenticatedUser, enterDemoMode } = useAuth();

  const [accountRole, setAccountRole] = useState<AccountRole>('user');
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [sippNumber, setSippNumber] = useState('');
  const [specialty, setSpecialty] = useState<CareCategoryId>('stres_kerja');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(
    mapOAuthErrorMessage(searchParams.get('oauth_error')),
  );

  function handleGoogleAction() {
    setError(null);
    setInfoNotice(null);
    window.location.assign(getGoogleAuthUrl('signup'));
  }

  function handleEnterDemo() {
    setError(null);
    setInfoNotice(null);
    const targetRole = accountRole === 'psychologist' ? 'psychologist' : 'user';
    enterDemoMode(targetRole);
    navigate(targetRole === 'psychologist' ? '/psikolog' : '/dashboard', { replace: true });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfoNotice(null);

    if (accountRole === 'psychologist' && sippNumber.trim().length < 4) {
      setError(
        new ApiClientError(
          400,
          'VALIDATION_ERROR',
          'Nomor SIPP minimal 4 karakter wajib diisi untuk mendaftar sebagai Psikolog Mitra.',
        ),
      );
      return;
    }

    if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) {
      setError(
        new ApiClientError(
          400,
          'VALIDATION_ERROR',
          'Kata sandi harus minimal 8 karakter dengan kombinasi huruf dan angka.',
        ),
      );
      return;
    }

    setSubmitting(true);
    const trimmedNama = nama.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';
    const psychologistMeta =
      accountRole === 'psychologist'
        ? { sipp_number: sippNumber.trim(), category: specialty }
        : undefined;

    try {
      const initialUsn = deriveUsernameFromSignup(normalizedEmail, trimmedNama);
      let res;
      try {
        res = await registerUser({
          nama: trimmedNama,
          usn: initialUsn,
          email: normalizedEmail,
          pw,
          timezone,
          account_role: accountRole,
          psychologist_profile: psychologistMeta,
        });
      } catch (firstErr) {
        if (firstErr instanceof ApiClientError && firstErr.code === 'USERNAME_TAKEN') {
          const retryUsn = deriveUsernameFromSignup(
            normalizedEmail,
            trimmedNama,
            randomUsernameSuffix(),
          );
          res = await registerUser({
            nama: trimmedNama,
            usn: retryUsn,
            email: normalizedEmail,
            pw,
            timezone,
            account_role: accountRole,
            psychologist_profile: psychologistMeta,
          });
        } else {
          throw firstErr;
        }
      }

      if (res.data.verification_required || !res.data.access_token) {
        navigate('/verify-email', {
          replace: true,
          state: {
            email: normalizedEmail,
            cooldownSeconds: res.data.cooldown_seconds ?? 45,
          },
        });
        return;
      }

      setAuthenticatedUser(res.data.user);
      navigate(res.data.user.account_role === 'psychologist' ? '/psikolog' : '/onboarding', {
        replace: true,
      });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err);
      } else {
        setError(new ApiClientError(0, 'NETWORK_ERROR', 'Gagal terhubung ke server backend.'));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      showcaseHeadline="Mulai ritme hari yang lebih ramah."
      showcaseSubtitle="Buat akun sebentar, lalu atur jam kerja dan jeda rehatmu sesuai energimu."
      heroMascot={mascotBeret}
      heroMascotAlt="Maskot kaktus Uwind"
      avatarMascot={mascotCap}
      heading="Kenalan dulu, yuk!"
      subtitle="Buat akun gratis untuk simpan curhat dan rencanamu"
    >
      {error && <AuthErrorAlert error={error} />}
      {infoNotice && <AuthInfoAlert message={infoNotice} />}

      <div
        role="tablist"
        aria-label="Pilih peran akun"
        className="mt-2 grid grid-cols-2 gap-1.5 rounded-[12px] border border-[#D4E4DE] bg-[#F4F8F6] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={accountRole === 'user'}
          onClick={() => {
            setAccountRole('user');
            setError(null);
          }}
          className={`inline-flex h-9 items-center justify-center rounded-[9px] text-[13px] font-semibold transition-colors ${
            accountRole === 'user'
              ? 'bg-[#2F5952] text-white'
              : 'text-[#4B5B58] hover:text-[#111817]'
          }`}
        >
          Pengguna Uwind
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={accountRole === 'psychologist'}
          onClick={() => {
            setAccountRole('psychologist');
            setError(null);
          }}
          className={`inline-flex h-9 items-center justify-center rounded-[9px] text-[13px] font-semibold transition-colors ${
            accountRole === 'psychologist'
              ? 'bg-[#2F5952] text-white'
              : 'text-[#4B5B58] hover:text-[#111817]'
          }`}
        >
          Psikolog Mitra
        </button>
      </div>

      {accountRole === 'user' && (
        <>
          <div className="pt-4">
            <GoogleAuthButton label="Daftar dengan Google" onClick={handleGoogleAction} disabled={submitting} />
          </div>

          <OrDivider className="my-5" />
        </>
      )}

      <form onSubmit={handleSubmit} className={`flex flex-col ${accountRole === 'psychologist' ? 'mt-4' : ''}`}>
        <div className="flex flex-col gap-4">
          <TextField
            id="signup-nama"
            label={accountRole === 'psychologist' ? 'Nama Lengkap & Gelar' : 'Nama Panggilan'}
            type="text"
            autoComplete="name"
            required
            minLength={2}
            maxLength={100}
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder={
              accountRole === 'psychologist'
                ? 'Misal: Dr. Nadia Larasati, M.Psi.'
                : 'Uwind manggil kamu siapa? (Misal: Raka)'
            }
          />

          {accountRole === 'psychologist' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField
                id="signup-sipp"
                label="Nomor SIPP"
                type="text"
                required
                minLength={4}
                maxLength={64}
                value={sippNumber}
                onChange={(e) => setSippNumber(e.target.value)}
                placeholder="SIPP 0482-19-2-1"
              />
              <div className="flex flex-col">
                <label
                  htmlFor="signup-specialty"
                  className="mb-2 block text-[14px] font-medium leading-[20px] text-uwind-ink"
                >
                  Spesialisasi Utama
                </label>
                <select
                  id="signup-specialty"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value as CareCategoryId)}
                  className="h-12 w-full rounded-[12px] border border-uwind-border-input bg-white px-4 text-[14px] font-normal leading-[20px] text-uwind-ink transition-colors focus:border-uwind-primary focus:outline-none focus:ring-2 focus:ring-uwind-primary/20"
                >
                  <option value="stres_kerja">Stres Kerja</option>
                  <option value="burnout">Burnout</option>
                  <option value="akademik">Akademik</option>
                  <option value="cemas_tidur">Cemas &amp; Tidur</option>
                </select>
              </div>
            </div>
          )}

          <TextField
            id="signup-email"
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="emailku@gmail.com"
          />

          <PasswordField
            id="signup-pw"
            label="Kata Sandi"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder="Minimal 8 karakter"
          />
        </div>

        <PrimaryButton type="submit" disabled={submitting} className="mt-6">
          {submitting
            ? 'Membuat akun...'
            : accountRole === 'psychologist'
              ? 'Daftar sebagai Psikolog Mitra'
              : 'Buat Akun Uwind'}
        </PrimaryButton>

        <button
          type="button"
          disabled={submitting}
          onClick={handleEnterDemo}
          className={`mt-3 inline-flex h-[46px] w-full items-center justify-center rounded-[12px] border px-4 text-[14px] font-semibold transition-colors ${
            accountRole === 'psychologist'
              ? 'border-[#CBD5DF] bg-[#EAF1F7] text-[#1E3A56] hover:bg-[#DCE7F2]'
              : 'border-[#CBE0D8] bg-[#EFF5F1] text-[#234A42] hover:bg-[#E1EFE8]'
          }`}
        >
          {accountRole === 'psychologist'
            ? 'Coba Demo Psikolog tanpa daftar'
            : 'Coba Akun Demo tanpa daftar'}
        </button>

        <p className="mt-6 text-center text-[13px] leading-[18px] text-uwind-ink-muted">
          Sudah punya akun?{' '}
          <Link
            to="/login"
            className="font-semibold text-uwind-ink underline underline-offset-2 transition-colors hover:text-uwind-primary"
          >
            Masuk di sini.
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
