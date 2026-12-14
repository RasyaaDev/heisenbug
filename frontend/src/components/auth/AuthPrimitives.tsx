import { useRef, useState, type ButtonHTMLAttributes, type ClipboardEvent, type InputHTMLAttributes, type KeyboardEvent } from 'react';
import type { ApiClientError } from '../../lib/api';
import { evaluatePasswordStrength } from '../../utils/authHelpers';

const eyeClosedIcon = '/auth/icons/eye-closed.svg';
const googleIcon = '/auth/icons/google-icon.svg';

interface GoogleAuthButtonProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

export function GoogleAuthButton({ label, onClick, disabled }: GoogleAuthButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-12 w-full items-center justify-center gap-[10px] rounded-[12px] border border-uwind-border-input bg-white px-4 text-[14px] font-medium leading-[20px] text-uwind-ink transition-colors hover:bg-uwind-subtle active:bg-uwind-mint/60"
    >
      <img src={googleIcon} alt="" aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
      <span>{label}</span>
    </button>
  );
}

export function OrDivider({ className = 'my-7' }: { className?: string }) {
  return (
    <div className={`flex h-[18px] items-center gap-4 ${className}`} role="separator" aria-label="Atau">
      <span className="h-px flex-1 bg-uwind-border-subtle" />
      <span className="text-[13px] font-normal leading-[18px] text-uwind-ink-muted">Atau</span>
      <span className="h-px flex-1 bg-uwind-border-subtle" />
    </div>
  );
}

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
}

export function TextField({ id, label, className = '', ...rest }: TextFieldProps) {
  return (
    <div className="flex flex-col">
      <label
        htmlFor={id}
        className="mb-2 block text-[14px] font-medium leading-[20px] text-uwind-ink"
      >
        {label}
      </label>
      <input
        id={id}
        {...rest}
        className={`h-12 w-full rounded-[12px] border border-uwind-border-input bg-white px-4 text-[14px] font-normal leading-[20px] text-uwind-ink placeholder:text-uwind-ink-muted placeholder:opacity-100 transition-colors focus:border-uwind-primary focus:outline-none focus:ring-2 focus:ring-uwind-primary/20 ${className}`}
      />
    </div>
  );
}

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  id: string;
  label: string;
}

export function PasswordField({ id, label, className = '', ...rest }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="flex flex-col">
      <label
        htmlFor={id}
        className="mb-2 block text-[14px] font-medium leading-[20px] text-uwind-ink"
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          {...rest}
          className={`h-12 w-full rounded-[12px] border border-uwind-border-input bg-white pl-4 pr-12 text-[14px] font-normal leading-[20px] text-uwind-ink placeholder:text-uwind-ink-muted placeholder:opacity-100 transition-colors focus:border-uwind-primary focus:outline-none focus:ring-2 focus:ring-uwind-primary/20 ${className}`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
          className="absolute right-[9px] flex h-8 w-8 items-center justify-center rounded-md text-[#71717B] transition-colors hover:bg-uwind-subtle hover:text-uwind-ink"
        >
          {visible ? (
            <svg
              width="20"
              height="14"
              viewBox="0 0 20 14"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M1 7C2.9 3.4 6.1 1.5 10 1.5C13.9 1.5 17.1 3.4 19 7C17.1 10.6 13.9 12.5 10 12.5C6.1 12.5 2.9 10.6 1 7Z"
                stroke="#71717B"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="10" cy="7" r="2.5" stroke="#71717B" strokeWidth="1.8" />
            </svg>
          ) : (
            <img src={eyeClosedIcon} alt="" aria-hidden="true" className="h-[8.5px] w-[22px]" />
          )}
        </button>
      </div>
    </div>
  );
}

export function PrimaryButton({
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={`flex h-12 w-full items-center justify-center rounded-[12px] bg-uwind-primary px-4 text-[14px] font-semibold leading-[20px] text-white transition-colors hover:bg-uwind-primary-hover active:bg-[#23413C] ${className}`}
    >
      {children}
    </button>
  );
}

export function OutlineButton({
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={`flex h-12 w-full items-center justify-center rounded-[12px] border border-uwind-border-subtle bg-white px-4 text-[14px] font-medium leading-[20px] text-uwind-ink transition-colors hover:bg-uwind-subtle active:bg-uwind-mint/60 ${className}`}
    >
      {children}
    </button>
  );
}

export function EmailPill({ email }: { email: string }) {
  return (
    <div className="flex h-12 w-full items-center rounded-[12px] border border-uwind-border-subtle bg-uwind-subtle px-4 text-[14px] font-semibold leading-[20px] text-uwind-ink">
      <span className="truncate">{email}</span>
    </div>
  );
}

interface OtpCodeInputProps {
  idPrefix: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
}

export function OtpCodeInput({
  idPrefix,
  label,
  value,
  onChange,
  disabled = false,
}: OtpCodeInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, idx) => value[idx] ?? '');

  function updateAt(index: number, rawDigit: string) {
    let clean = rawDigit.replace(/\D/g, '');
    if (!clean) {
      const next = digits.slice();
      next[index] = '';
      onChange(next.join(''));
      return;
    }

    // When a single digit is typed into an already-occupied cell, keep only the newly entered digit.
    const existing = digits[index];
    if (existing && clean.length === 2) {
      clean = clean[0] === existing ? clean[1]! : clean[1] === existing ? clean[0]! : clean[clean.length - 1]!;
    }

    const next = digits.slice();
    for (let i = 0; i < clean.length && index + i < 6; i += 1) {
      next[index + i] = clean[i] ?? '';
    }
    const joined = next.join('');
    onChange(joined);
    const focusIdx = Math.min(5, index + clean.length);
    inputRefs.current[focusIdx]?.focus();
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace') {
      if (digits[index]) {
        const next = digits.slice();
        next[index] = '';
        onChange(next.join(''));
      } else if (index > 0) {
        const next = digits.slice();
        next[index - 1] = '';
        onChange(next.join(''));
        inputRefs.current[index - 1]?.focus();
      }
      event.preventDefault();
      return;
    }
    if (event.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
      event.preventDefault();
    } else if (event.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
      event.preventDefault();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    onChange(pasted);
    const focusIdx = Math.min(5, pasted.length);
    inputRefs.current[focusIdx]?.focus();
  }

  return (
    <div className="flex flex-col">
      <label
        htmlFor={`${idPrefix}-0`}
        className="mb-2 block text-[14px] font-medium leading-[20px] text-uwind-ink"
      >
        {label}
      </label>
      <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            id={`${idPrefix}-${index}`}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={6}
            disabled={disabled}
            aria-label={`Digit ${index + 1} dari 6`}
            value={digit}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => updateAt(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={handlePaste}
            className="h-12 w-full rounded-[12px] border border-uwind-border-input bg-white text-center font-uwind-mono text-[18px] font-bold text-uwind-ink transition-colors focus:border-uwind-primary focus:outline-none focus:ring-2 focus:ring-uwind-primary/20"
          />
        ))}
      </div>
    </div>
  );
}

export function PasswordStrengthMeter({ password }: { password: string }) {
  const { score, label } = evaluatePasswordStrength(password);

  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-4 gap-[6px]">
        {[1, 2, 3, 4].map((segment) => {
          const active = score >= segment;
          const colorClass = !active
            ? 'bg-uwind-strength-idle'
            : score === 1
              ? 'bg-[#D97757]'
              : 'bg-uwind-strength-active';
          return <span key={segment} className={`h-1 rounded-full transition-colors ${colorClass}`} />;
        })}
      </div>
      <p className="mt-[6px] text-[12px] font-medium leading-[16px] text-uwind-primary">
        Kekuatan sandi: {label}
      </p>
    </div>
  );
}

export function AuthErrorAlert({ error }: { error: ApiClientError }) {
  const fieldErrorEntries = error.details?.fieldErrors
    ? Object.entries(error.details.fieldErrors).filter(([, msgs]) => msgs.length > 0)
    : [];

  return (
    <div
      role="alert"
      className="mb-4 rounded-[12px] border border-[#E0B8AF] bg-[#F9EBE8] px-4 py-3 text-[13px] leading-[19px] text-[#723226]"
    >
      <p className="font-medium">{error.message}</p>
      {fieldErrorEntries.length > 0 && (
        <ul className="mt-1.5 list-disc pl-4 text-[12px]">
          {fieldErrorEntries.map(([field, messages]) => (
            <li key={field}>
              <span className="font-semibold">{field}</span>: {messages.join(', ')}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AuthInfoAlert({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="mb-4 rounded-[12px] border border-uwind-border-subtle bg-uwind-subtle px-4 py-3 text-[13px] leading-[19px] text-uwind-ink-body"
    >
      {message}
    </div>
  );
}
