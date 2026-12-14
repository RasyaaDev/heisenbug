import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AuthErrorAlert,
  AuthInfoAlert,
  EmailPill,
  OtpCodeInput,
  OutlineButton,
  PrimaryButton,
  TextField,
} from '../../components/auth/AuthPrimitives';
import { useAuth } from '../../context/AuthContext';
import { AuthLayout } from '../../layouts/AuthLayout';
import {
  ApiClientError,
  resendVerificationEmail,
  verifyEmailCode,
  verifyEmailToken,
} from '../../lib/api';
import { formatCountdown } from '../../utils/authHelpers';

const mascotMug = '/auth/mascots/mascot-mug.webp';

interface VerifyLocationState {
  email?: string;
  cooldownSeconds?: number;
  notice?: string;
}

export function VerifyEmailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { setAuthenticatedUser, refreshOnboarding } = useAuth();

  const state = location.state as VerifyLocationState | null;
  const tokenFromQuery = searchParams.get('token')?.trim() ?? '';
  const hasStateEmail = Boolean(state?.email?.trim());

  const [emailInput, setEmailInput] = useState(state?.email?.trim().toLowerCase() ?? '');
  const [otpCode, setOtpCode] = useState('');
  const [countdown, setCountdown] = useState(state?.cooldownSeconds ?? 45);
  const [verifying, setVerifying] = useState(Boolean(tokenFromQuery));
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(state?.notice ?? null);

  useEffect(() => {
    if (!tokenFromQuery) return;
    let active = true;

    async function runVerification() {
      setVerifying(true);
      setError(null);
      try {
        const res = await verifyEmailToken(tokenFromQuery);
        if (!active) return;
        setAuthenticatedUser(res.data.user);
        if (res.data.user.account_role === 'psychologist') {
          navigate('/psikolog', { replace: true });
          return;
        }
        const profile = await refreshOnboarding();
        if (!active) return;
        navigate(profile?.onboarding_completed ? '/dashboard' : '/onboarding', { replace: true });
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiClientError) {
          setError(err);
        } else {
          setError(new ApiClientError(0, 'NETWORK_ERROR', 'Gagal memverifikasi tautan email.'));
        }
      } finally {
        if (active) {
          setVerifying(false);
        }
      }
    }

    void runVerification();
    return () => {
      active = false;
    };
  }, [tokenFromQuery, setAuthenticatedUser, refreshOnboarding, navigate]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfoNotice(null);

    const normalizedEmail = emailInput.trim().toLowerCase();
    const cleanedCode = otpCode.replace(/\D/g, '');
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setError(new ApiClientError(400, 'VALIDATION_ERROR', 'Masukkan alamat email yang kamu daftarkan.'));
      return;
    }
    if (cleanedCode.length !== 6) {
      setError(new ApiClientError(400, 'VALIDATION_ERROR', 'Masukkan lengkap 6 digit kode verifikasi dari emailmu.'));
      return;
    }

    setVerifying(true);
    try {
      const res = await verifyEmailCode(normalizedEmail, cleanedCode);
      setAuthenticatedUser(res.data.user);
      if (res.data.user.account_role === 'psychologist') {
        navigate('/psikolog', { replace: true });
        return;
      }
      const profile = await refreshOnboarding();
      navigate(profile?.onboarding_completed ? '/dashboard' : '/onboarding', { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err);
      } else {
        setError(new ApiClientError(0, 'NETWORK_ERROR', 'Gagal terhubung ke server backend.'));
      }
    } finally {
      setVerifying(false);
    }
  }

  async function handleResend() {
    if (countdown > 0 || resending) return;
    const normalizedEmail = emailInput.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setError(new ApiClientError(400, 'VALIDATION_ERROR', 'Isi alamat email dulu untuk kirim ulang kode.'));
      return;
    }

    setError(null);
    setInfoNotice(null);
    setResending(true);

    try {
      const res = await resendVerificationEmail(normalizedEmail);
      setCountdown(res.data.cooldown_seconds);
      setInfoNotice(res.data.message);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err);
      } else {
        setError(new ApiClientError(0, 'NETWORK_ERROR', 'Gagal terhubung ke server backend.'));
      }
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthLayout
      showcaseHeadline="Satu langkah lagi sebelum mulai curhat."
      showcaseSubtitle="Verifikasi menjaga keamanan catatan pribadi dan sinkronisasi rencanamu."
      heroMascot={mascotMug}
      heroMascotAlt="Maskot kaktus Uwind memegang cangkir hangat"
      avatarMascot={mascotMug}
      heading="Masukkan kode verifikasi"
      subtitle="Kami sudah mengirim kode 6 digit dan tautan verifikasi ke alamat email di bawah ini:"
      backLabel="← Kembali ke Daftar"
      backTo="/signup"
    >
      {verifying && tokenFromQuery && <AuthInfoAlert message="Memverifikasi tautan emailmu..." />}
      {error && <AuthErrorAlert error={error} />}
      {infoNotice && <AuthInfoAlert message={infoNotice} />}

      <form onSubmit={handleVerifyOtp} className="flex flex-col gap-[18px]">
        {hasStateEmail ? (
          <EmailPill email={emailInput} />
        ) : (
          <TextField
            id="verify-email-address"
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="emailku@gmail.com"
          />
        )}

        <OtpCodeInput
          idPrefix="verify-otp"
          label="Kode Verifikasi (6 Digit)"
          value={otpCode}
          onChange={setOtpCode}
          disabled={verifying}
        />

        <PrimaryButton type="submit" disabled={verifying || otpCode.length < 6}>
          {verifying ? 'Memverifikasi...' : 'Verifikasi Kode'}
        </PrimaryButton>

        <OutlineButton
          type="button"
          aria-disabled={countdown > 0 || resending}
          onClick={() => void handleResend()}
          className={
            countdown > 0 || resending
              ? 'cursor-not-allowed bg-[#F6F9F8] text-[#697B77] opacity-65 hover:bg-[#F6F9F8]'
              : ''
          }
        >
          <span className="tabular-nums">
            {resending
              ? 'Mengirim ulang...'
              : countdown > 0
                ? `Kirim Ulang Kode (${formatCountdown(countdown)})`
                : 'Kirim Ulang Kode'}
          </span>
        </OutlineButton>

        <p className="text-[13px] font-normal leading-[20px] text-uwind-ink-muted">
          Belum menemukan emailnya? Cek folder Spam atau Promosi sebentar, ya. Kamu juga bisa klik
          langsung tautan di dalam email.
        </p>
      </form>
    </AuthLayout>
  );
}
