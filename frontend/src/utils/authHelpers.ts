export function deriveUsernameFromSignup(email: string, nama: string, suffix?: string): string {
  const emailLocal = email.trim().toLowerCase().split('@')[0] ?? '';
  const source = emailLocal || nama.trim().toLowerCase();
  let base = source
    .replace(/[^a-z0-9._-]+/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '')
    .replace(/[._-]{2,}/g, '_');

  if (base.length < 3) {
    const fallbackName = nama
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '');
    base = `uwind_${fallbackName || 'user'}`;
  }

  const cleanSuffix = suffix ? suffix.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) : '';
  if (cleanSuffix) {
    const maxBase = 30 - cleanSuffix.length - 1;
    return `${base.slice(0, maxBase)}_${cleanSuffix}`;
  }

  return base.slice(0, 30);
}

export function randomUsernameSuffix(): string {
  return Math.random().toString(36).slice(2, 6);
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (password.length === 0) {
    return { score: 0, label: 'Belum diisi' };
  }

  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const hasLetter = hasLower || hasUpper;

  if (password.length < 8) {
    return { score: 1, label: 'Terlalu pendek' };
  }

  if (!hasLetter || !hasDigit) {
    return { score: 2, label: 'Perlu huruf & angka' };
  }

  const extraVariety = (hasUpper ? 1 : 0) + (hasLower ? 1 : 0) + (hasSymbol ? 1 : 0);
  if (password.length >= 10 && extraVariety >= 3) {
    return { score: 4, label: 'Kuat' };
  }
  if (password.length >= 12 && extraVariety >= 2) {
    return { score: 4, label: 'Kuat' };
  }

  return { score: 3, label: 'Cukup kuat' };
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}
