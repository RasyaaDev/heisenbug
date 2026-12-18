import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FOCUS_SESSION_CHANGE_EVENT,
  getActiveFocusSessionSummary,
  type ActiveFocusSessionSummary,
} from '../../utils/timerStorage';

function formatBriefCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function useActiveFocusSession(todayIso: string): ActiveFocusSessionSummary {
  const [summary, setSummary] = useState<ActiveFocusSessionSummary>(() =>
    getActiveFocusSessionSummary(todayIso),
  );

  useEffect(() => {
    const sync = () => {
      setSummary(getActiveFocusSessionSummary(todayIso));
    };

    sync();
    window.addEventListener(FOCUS_SESSION_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);

    return () => {
      window.removeEventListener(FOCUS_SESSION_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [todayIso]);

  useEffect(() => {
    if (!summary.active || !summary.running) return;
    const id = window.setInterval(() => {
      setSummary(getActiveFocusSessionSummary(todayIso));
    }, 1000);
    return () => window.clearInterval(id);
  }, [todayIso, summary.active, summary.running]);

  return summary;
}

interface ReturnToFocusButtonProps {
  summary: ActiveFocusSessionSummary;
  variant?: 'topbar' | 'compact' | 'inline';
  className?: string;
}

export function ReturnToFocusButton({
  summary,
  variant = 'inline',
  className = '',
}: ReturnToFocusButtonProps) {
  if (!summary.active) return null;

  const phaseText =
    summary.phase === 'short_break'
      ? 'Break'
      : summary.phase === 'long_break'
        ? 'Long Break'
        : 'Fokus';

  const timeChip =
    summary.running && summary.remainingSeconds > 0
      ? formatBriefCountdown(summary.remainingSeconds)
      : null;

  if (variant === 'compact') {
    return (
      <Link
        to="/timer"
        aria-label="Kembali ke sesi fokus aktif"
        className={`inline-flex h-9 items-center gap-1.5 rounded-full border border-[#BBD8CD] bg-[#EAF4EF] px-2.5 text-[11.5px] font-semibold text-[#1D463E] transition-colors hover:bg-[#DCECE5] ${className}`}
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full bg-[#356059] ${
            summary.running ? 'animate-pulse' : ''
          }`}
        />
        <span>Fokus</span>
        {timeChip && <span className="font-uwind-mono tabular-nums">{timeChip}</span>}
      </Link>
    );
  }

  return (
    <Link
      to="/timer"
      style={variant === 'topbar' ? { height: 'var(--uwind-topbar-btn-h)' } : undefined}
      className={`inline-flex items-center gap-2 rounded-full border border-[#BBD8CD] bg-[#EAF4EF] px-3.5 text-[12px] font-semibold text-[#1D463E] transition-colors hover:bg-[#DCECE5] ${
        variant === 'inline' ? 'h-9' : ''
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 shrink-0 rounded-full bg-[#356059] ${
          summary.running ? 'animate-pulse' : ''
        }`}
      />
      <span>Kembali ke {summary.running ? phaseText : 'Fokus'}</span>
      {timeChip && (
        <span className="rounded-full bg-white/80 px-2 py-0.5 font-uwind-mono text-[11px] font-bold tabular-nums text-[#234A42]">
          {timeChip}
        </span>
      )}
    </Link>
  );
}
