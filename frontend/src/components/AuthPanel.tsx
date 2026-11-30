import { useState, type FormEvent } from 'react';
import { ApiClientError, loginUser, registerUser } from '../lib/api';
import type { PublicUser } from '../types/api';

interface AuthPanelProps {
  onAuthenticated: (user: PublicUser) => void;
}

export function AuthPanel({ onAuthenticated }: AuthPanelProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [nama, setNama] = useState('');
  const [usn, setUsn] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await loginUser({ identifier: identifier.trim(), pw });
        onAuthenticated(res.data.user);
      } else {
        const res = await registerUser({
          nama: nama.trim(),
          usn: usn.trim().toLowerCase(),
          email: email.trim().toLowerCase(),
          pw,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta',
        });
        onAuthenticated(res.data.user);
      }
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

  function switchMode(next: 'login' | 'register') {
    setMode(next);
    setError(null);
  }

  const fieldErrorEntries = error?.details?.fieldErrors
    ? Object.entries(error.details.fieldErrors).filter(([, msgs]) => msgs.length > 0)
    : [];

  return (
    <section className="auth-wrap" aria-label="Autentikasi akun">
      <div className="card stack-md">
        <div className="stack-sm">
          <h2 className="section-heading">Masuk untuk uji AI Planner</h2>
          <p className="muted-text">
            Seluruh endpoint planner dan onboarding memakai sesi terautentikasi dari backend.
          </p>
        </div>

        <div className="tabs" role="tablist" aria-label="Pilih mode autentikasi">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`tab-btn ${mode === 'login' ? 'is-active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`tab-btn ${mode === 'register' ? 'is-active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Daftar Baru
          </button>
        </div>

        {error && (
          <div className="notice is-error stack-sm" role="alert">
            <div>
              <strong>{error.code}:</strong> {error.message}
            </div>
            {fieldErrorEntries.length > 0 && (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {fieldErrorEntries.map(([field, messages]) => (
                  <li key={field}>
                    <span className="mono">{field}</span>: {messages.join(', ')}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <form className="stack-md" onSubmit={handleSubmit}>
          {mode === 'login' ? (
            <div className="field">
              <label className="field-label" htmlFor="auth-identifier">
                Email atau Username (usn)
              </label>
              <input
                id="auth-identifier"
                className="input"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="mis. nadiaputri atau nadia@example.com"
              />
            </div>
          ) : (
            <>
              <div className="field">
                <label className="field-label" htmlFor="auth-nama">
                  Nama lengkap
                </label>
                <input
                  id="auth-nama"
                  className="input"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={100}
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Nadia Putri"
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="auth-usn">
                  Username (usn)
                </label>
                <input
                  id="auth-usn"
                  className="input"
                  type="text"
                  autoComplete="username"
                  required
                  minLength={3}
                  maxLength={30}
                  value={usn}
                  onChange={(e) => setUsn(e.target.value)}
                  placeholder="nadiaputri"
                />
                <span className="field-hint">Huruf kecil, angka, titik, underscore, atau hubung.</span>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="auth-email">
                  Email
                </label>
                <input
                  id="auth-email"
                  className="input"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nadia@example.com"
                />
              </div>
            </>
          )}

          <div className="field">
            <label className="field-label" htmlFor="auth-pw">
              Password (pw)
            </label>
            <input
              id="auth-pw"
              className="input"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={mode === 'register' ? 8 : 1}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              placeholder={mode === 'register' ? 'Minimal 8 karakter, huruf dan angka' : 'Masukkan password'}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? 'Memproses...'
              : mode === 'login'
                ? 'Masuk ke AI Lab'
                : 'Buat Akun & Masuk'}
          </button>
        </form>
      </div>
    </section>
  );
}
