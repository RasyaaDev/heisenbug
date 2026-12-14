import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AuthErrorAlert,
  PrimaryButton,
  TextField,
} from '../../components/auth/AuthPrimitives';
import { AuthLayout } from '../../layouts/AuthLayout';
import { ApiClientError, requestPasswordReset } from '../../lib/api';

const mascotScarf = '/auth/mascots/mascot-scarf.webp';

interface ForgotLocationState {
  email?: string;
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialEmail = (location.state as ForgotLocationState | null)?.email ?? '';

  const [email, setEmail] = useState(initialEmail);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError(new ApiClientError(400, 'VALIDATION_ERROR', 'Masukkan alamat email terdaftar terlebih dahulu.'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await requestPasswordReset(normalizedEmail);
      navigate('/check-email', {
        state: {
          email: normalizedEmail,
          cooldownSeconds: res.data.cooldown_seconds,
        },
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
      showcaseHeadline="Tenang, akses akunmu aman dipulihkan."
      showcaseSubtitle="Cukup masukkan email terdaftar, kami kirim tautan reset sandi tanpa ribet."
      heroMascot={mascotScarf}
      heroMascotAlt="Maskot kaktus Uwind bersyal hangat"
      avatarMascot={mascotScarf}
      heading="Lupa kata sandi?"
      subtitle="Masukkan email akun Uwind-mu untuk menerima tautan penggantian sandi"
      backLabel="← Kembali ke Masuk"
      backTo="/login"
    >
      {error && <AuthErrorAlert error={error} />}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <TextField
          id="forgot-email"
          label="Email Terdaftar"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="emailku@gmail.com"
        />

        <PrimaryButton type="submit" disabled={submitting}>
          {submitting ? 'Mengirim...' : 'Kirim Tautan Reset'}
        </PrimaryButton>
      </form>
    </AuthLayout>
  );
}
