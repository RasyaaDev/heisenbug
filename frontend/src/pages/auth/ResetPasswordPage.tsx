import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AuthErrorAlert,
  AuthInfoAlert,
  OtpCodeInput,
  PasswordField,
  PasswordStrengthMeter,
  PrimaryButton,
  TextField,
} from '../../components/auth/AuthPrimitives';
import { AuthLayout } from '../../layouts/AuthLayout';
import {
  ApiClientError,
  confirmPasswordReset,
  confirmPasswordResetByCode,
  validateResetToken,
} from '../../lib/api';

const mascotBeret = '/auth/mascots/mascot-beret.webp';

interface ResetLocationState {
  email?: string;
  code?: string;
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';
  const state = location.state as ResetLocationState | null;

  const [emailInput, setEmailInput] = useState(state?.email?.trim().toLowerCase() ?? '');
  const [otpCode, setOtpCode] = useState(state?.code?.trim() ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

  const hasVerifiedOtpFromState = Boolean(!token && state?.email && state?.code);
  const needsInlineOtp = !token && !hasVerifiedOtpFromState;

  useEffect(() => {
    if (!token) return;
    let active = true;

    async function checkToken() {
      try {
        const res = await validateResetToken(token);
        if (active && !res.data.valid) {
          setError(
            new ApiClientError(
              400,
              'INVALID_OR_EXPIRED_TOKEN',
              'Tautan reset kata sandi tidak valid atau sudah kedaluwarsa. Minta kode baru ya.',
            ),
          );
        }
      } catch {
        return;
      }
    }

    void checkToken();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfoNotice(null);

    const normalizedEmail = emailInput.trim().toLowerCase();
    const cleanedCode = otpCode.replace(/\D/g, '');

    if (!token) {
      if (!normalizedEmail || !normalizedEmail.includes('@')) {
        setError(new ApiClientError(400, 'VALIDATION_ERROR', 'Masukkan alamat email akunmu.'));
        return;
      }
      if (cleanedCode.length !== 6) {
        setError(
          new ApiClientError(
            400,
            'VALIDATION_ERROR',
            'Masukkan lengkap 6 digit kode reset yang dikirim ke emailmu ya.',
          ),
        );
        return;
      }
    }

    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError(
        new ApiClientError(
          400,
          'VALIDATION_ERROR',
          'Kata sandi baru minimal 8 karakter dengan kombinasi huruf dan angka.',
        ),
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(
        new ApiClientError(
          400,
          'VALIDATION_ERROR',
          'Konfirmasi kata sandi baru belum sama.',
        ),
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = token
        ? await confirmPasswordReset(token, newPassword)
        : await confirmPasswordResetByCode(normalizedEmail, cleanedCode, newPassword);
      navigate('/login', {
        replace: true,
        state: { notice: res.data.message },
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
      showcaseHeadline="Satu langkah lagi biar akunmu aman kembali."
      showcaseSubtitle="Pastikan kata sandi barumu aman untuk menjaga privasi curhat dan rencanamu."
      heroMascot={mascotBeret}
      heroMascotAlt="Maskot kaktus Uwind"
      avatarMascot={mascotBeret}
      heading="Buat kata sandi baru"
      subtitle="Minimal 8 karakter dengan kombinasi huruf dan angka"
      backLabel={token ? undefined : '← Kembali ke Cek Email'}
      backTo={token ? undefined : '/check-email'}
      backState={emailInput ? { email: emailInput } : undefined}
    >
      {error && <AuthErrorAlert error={error} />}
      {infoNotice && <AuthInfoAlert message={infoNotice} />}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {needsInlineOtp && (
          <>
            <TextField
              id="reset-inline-email"
              label="Email Akun"
              type="email"
              autoComplete="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="emailku@gmail.com"
            />
            <OtpCodeInput
              idPrefix="reset-inline-otp"
              label="Kode Reset (6 Digit)"
              value={otpCode}
              onChange={setOtpCode}
              disabled={submitting}
            />
          </>
        )}

        <PasswordField
          id="reset-new-pw"
          label="Kata Sandi Baru"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Masukkan kata sandi baru"
        />

        <PasswordStrengthMeter password={newPassword} />

        <PasswordField
          id="reset-confirm-pw"
          label="Konfirmasi Kata Sandi Baru"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Ulangi kata sandi baru"
        />

        <PrimaryButton type="submit" disabled={submitting}>
          {submitting ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
        </PrimaryButton>
      </form>
    </AuthLayout>
  );
}
