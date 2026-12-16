import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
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
import { ApiClientError, getGoogleAuthUrl, loginUser, resendVerificationEmail } from '../../lib/api';

const mascotBeret = '/auth/mascots/mascot-beret.webp';
const mascotCap = '/auth/mascots/mascot-cap.webp';

interface LoginLocationState {
  notice?: string;
}

function mapOAuthErrorMessage(code: string | null): string | null {
  if (!code) return null;
  switch (code) {
    case 'google_not_configured':
      return 'Masuk dengan Google belum aktif di server saat ini. Gunakan email dan kata sandi dulu ya.';
    case 'google_cancelled':
      return 'Login dengan Google dibatalkan.';
    case 'google_email_not_verified':
      return 'Email pada akun Google kamu belum terverifikasi.';
    case 'google_oauth_invalid_state':
    case 'google_invalid_state':
      return 'Sesi otorisasi Google sudah kedaluwarsa. Klik Masuk dengan Google sekali lagi ya.';
    default:
      return 'Gagal menyelesaikan login dengan Google. Silakan coba lagi.';
  }
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { setAuthenticatedUser, refreshOnboarding, enterDemoMode } = useAuth();

  const initialNotice =
    (location.state as LoginLocationState | null)?.notice ??
    mapOAuthErrorMessage(searchParams.get('oauth_error'));

  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(initialNotice);

  function handleGoogleAction() {
    setError(null);
    setInfoNotice(null);
    window.location.assign(getGoogleAuthUrl('login'));
  }

  function handleEnterDemo(role: 'user' | 'psychologist' = 'user') {
    setError(null);
    setInfoNotice(null);
    enterDemoMode(role);
    navigate(role === 'psychologist' ? '/psikolog' : '/dashboard', { replace: true });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfoNotice(null);
    setSubmitting(true);

    try {
      const res = await loginUser({ identifier: email.trim(), pw });
      if (res.data.user.account_role === 'psychologist') {
        setAuthenticatedUser(res.data.user);
        navigate('/psikolog', { replace: true });
        return;
      }
      const profile = await refreshOnboarding();
      setAuthenticatedUser(res.data.user);
      navigate(profile?.onboarding_completed ? '/dashboard' : '/onboarding', { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === 'EMAIL_NOT_VERIFIED' && email.includes('@')) {
          const normalized = email.trim().toLowerCase();
          try {
            await resendVerificationEmail(normalized);
          } catch {
            setInfoNotice(null);
          }
          navigate('/verify-email', {
            state: {
              email: normalized,
              cooldownSeconds: 45,
              notice: 'Emailmu belum diverifikasi. Masukkan kode 6 digit yang kami kirim ke kotak masukmu ya.',
            },
          });
          return;
        }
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
      showcaseHeadline="Beresin hari tanpa kepala penuh."
      showcaseSubtitle="Curhat dulu apa adanya. Uwind bantu pilah jadi langkah kecil yang cocok sama energimu. Lengkap sama jeda rehat."
      heroMascot={mascotBeret}
      heroMascotAlt="Maskot kaktus Uwind"
      avatarMascot={mascotCap}
      heading="Selamat datang lagi!"
      subtitle="Lanjutkan curhat dan ritme harianmu hari ini"
    >
      {error && <AuthErrorAlert error={error} />}
      {infoNotice && <AuthInfoAlert message={infoNotice} />}

      <div className="pt-3">
        <GoogleAuthButton label="Masuk dengan Google" onClick={handleGoogleAction} disabled={submitting} />
      </div>

      <OrDivider className="my-7" />

      <form onSubmit={handleSubmit} className="flex flex-col">
        <div className="flex flex-col gap-[18px]">
          <TextField
            id="login-email"
            label="Email"
            type="text"
            inputMode="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="emailku@gmail.com"
          />

          <PasswordField
            id="login-pw"
            label="Kata Sandi"
            autoComplete="current-password"
            required
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder="Masukkan kata sandi"
          />

          <div className="flex h-[18px] items-center justify-end">
            <Link
              to="/forgot-password"
              className="text-[13px] font-medium leading-[18px] text-uwind-ink transition-colors hover:text-uwind-primary"
            >
              Lupa Sandi?
            </Link>
          </div>
        </div>

        <PrimaryButton type="submit" disabled={submitting} className="mt-7">
          {submitting ? 'Memproses...' : 'Masuk ke Uwind'}
        </PrimaryButton>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleEnterDemo('user')}
            className="inline-flex h-[46px] w-full items-center justify-center rounded-[12px] border border-[#CBE0D8] bg-[#EFF5F1] px-3.5 text-[13.5px] font-semibold text-[#234A42] transition-colors hover:bg-[#E1EFE8]"
          >
            Demo User (Tanpa Login)
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleEnterDemo('psychologist')}
            className="inline-flex h-[46px] w-full items-center justify-center rounded-[12px] border border-[#CBD5DF] bg-[#EAF1F7] px-3.5 text-[13.5px] font-semibold text-[#1E3A56] transition-colors hover:bg-[#DCE7F2]"
          >
            Demo Psikolog (Tanpa Login)
          </button>
        </div>

        <p className="mt-7 text-center text-[13px] leading-[18px] text-uwind-ink-muted">
          Belum punya akun?{' '}
          <Link
            to="/signup"
            className="font-semibold text-uwind-ink underline underline-offset-2 transition-colors hover:text-uwind-primary"
          >
            Daftar gratis sekarang.
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
