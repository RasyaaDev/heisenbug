import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AuthErrorAlert,
  AuthInfoAlert,
  EmailPill,
  OtpCodeInput,
  OutlineButton,
  PrimaryButton,
  TextField,
} from '../../components/auth/AuthPrimitives';
import { AuthLayout } from '../../layouts/AuthLayout';
import { ApiClientError, requestPasswordReset, validateResetCode } from '../../lib/api';
import { formatCountdown } from '../../utils/authHelpers';

const mascotScarf = '/auth/mascots/mascot-scarf.webp';

interface CheckEmailLocationState {
  email?: string;
  cooldownSeconds?: number;
  notice?: string;
}

export function CheckEmailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as CheckEmailLocationState | null;
  const hasStateEmail = Boolean(state?.email?.trim());

  const [emailInput, setEmailInput] = useState(state?.email?.trim().toLowerCase() ?? '');
  const [otpCode, setOtpCode] = useState('');
  const [countdown, setCountdown] = useState(state?.cooldownSeconds ?? 0);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(state?.notice ?? null);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  async function handleVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfoNotice(null);

    const normalizedEmail = emailInput.trim().toLowerCase();
    const cleanedCode = otpCode.replace(/\D/g, '');
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setError(new ApiClientError(400, 'VALIDATION_ERROR', 'Masukkan alamat email yang terdaftar.'));
      return;
    }
    if (cleanedCode.length !== 6) {
      setError(new ApiClientError(400, 'VALIDATION_ERROR', 'Masukkan lengkap 6 digit kode reset dari emailmu.'));
      return;
    }

    setVerifying(true);
    try {
      const res = await validateResetCode(normalizedEmail, cleanedCode);
      if (!res.data.valid) {
        setError(
          new ApiClientError(
            400,
            'INVALID_OR_EXPIRED_OTP',
            'Kode reset tidak cocok atau sudah kedaluwarsa. Periksa kembali emailmu atau kirim ulang kode baru.',
          ),
        );
        return;
      }

      navigate('/reset-password', {
        replace: true,
        state: {
          email: normalizedEmail,
          code: cleanedCode,
        },
      });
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
      const res = await requestPasswordReset(normalizedEmail);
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
      showcaseHeadline="Kode & tautan reset sudah meluncur ke emailmu."
      showcaseSubtitle="Masukkan kode 6 digit atau buka tautan dalam 15 menit untuk membuat kata sandi baru."
      heroMascot={mascotScarf}
      heroMascotAlt="Maskot kaktus Uwind bersyal hangat"
      avatarMascot={mascotScarf}
      heading="Cek email untuk reset sandi"
      subtitle="Jika alamat tersebut terdaftar, kami baru saja mengirim kode 6 digit & tautan reset ke:"
      backLabel="← Ubah alamat email"
      backTo="/forgot-password"
      backState={{ email: emailInput }}
    >
      {error && <AuthErrorAlert error={error} />}
      {infoNotice && <AuthInfoAlert message={infoNotice} />}

      <form onSubmit={handleVerifyCode} className="flex flex-col gap-[18px]">
        {hasStateEmail ? (
          <EmailPill email={emailInput} />
        ) : (
          <TextField
            id="check-reset-email"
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
          idPrefix="reset-otp"
          label="Kode Reset Sandi (6 Digit)"
          value={otpCode}
          onChange={setOtpCode}
          disabled={verifying}
        />

        <PrimaryButton type="submit" disabled={verifying || otpCode.length < 6}>
          {verifying ? 'Memeriksa kode...' : 'Lanjut Buat Sandi Baru'}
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

        <p className="text-center text-[13px] leading-[18px] text-uwind-ink-muted">
          Sudah ingat kata sandimu?{' '}
          <Link
            to="/login"
            className="font-semibold text-uwind-ink underline underline-offset-2 transition-colors hover:text-uwind-primary"
          >
            Kembali ke Halaman Masuk.
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
