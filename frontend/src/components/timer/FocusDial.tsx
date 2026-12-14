import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import type { TimerPhase } from '../../utils/timerStorage';

interface FocusDialProps {
  dark: boolean;
  phase: TimerPhase;
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  allowDragWhileRunning?: boolean;
  showDrinkReminder?: boolean;
  minMinutes?: number;
  maxMinutes?: number;
  onChangeDurationMinutes: (minutes: number) => void;
}

const DIAL_SIZE = 360;
const CENTER = DIAL_SIZE / 2;
const RING_RADIUS = 138;
const RING_STROKE = 32;
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const MAX_DIAL_SECONDS = 60 * 60;

const TICK_INDICES = Array.from({ length: 120 }, (_, i) => i);

function formatMinutesSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    document.documentElement.getAttribute('data-reduce-motion') === 'true' ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  );
}

function getPhaseDialPalette(phase: TimerPhase, dark: boolean) {
  if (phase === 'short_break') {
    return {
      fillColor: dark ? '#6AC3DC' : '#2E8EAD',
      ringFocus: 'focus-visible:ring-[#6AC3DC]/70',
      unitLabel: 'MENIT',
      ariaLabel: 'Durasi break dalam menit',
    };
  }
  if (phase === 'long_break') {
    return {
      fillColor: dark ? '#A497F3' : '#6854CE',
      ringFocus: 'focus-visible:ring-[#A497F3]/70',
      unitLabel: 'MENIT',
      ariaLabel: 'Durasi long break dalam menit',
    };
  }
  return {
    fillColor: dark ? '#7AB399' : '#5D9B84',
    ringFocus: 'focus-visible:ring-[#7AB399]/70',
    unitLabel: 'MENIT',
    ariaLabel: 'Durasi timer fokus dalam menit',
  };
}

export function FocusDial({
  dark,
  phase,
  totalSeconds,
  remainingSeconds,
  running,
  allowDragWhileRunning = false,
  showDrinkReminder = false,
  minMinutes = 5,
  maxMinutes = 60,
  onChangeDurationMinutes,
}: FocusDialProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const [animatedSeconds, setAnimatedSeconds] = useState<number>(() =>
    prefersReducedMotion() ? remainingSeconds : 0,
  );
  const animatedSecondsRef = useRef<number>(animatedSeconds);
  const hasMountedSweepRef = useRef<boolean>(false);

  useEffect(() => {
    animatedSecondsRef.current = animatedSeconds;
  }, [animatedSeconds]);

  useEffect(() => {
    const target = Math.max(0, Math.min(MAX_DIAL_SECONDS, remainingSeconds));
    const current = animatedSecondsRef.current;

    if (dragging || prefersReducedMotion()) {
      animatedSecondsRef.current = target;
      setAnimatedSeconds(target);
      hasMountedSweepRef.current = true;
      return;
    }

    const delta = Math.abs(target - current);
    if (delta < 0.5) {
      animatedSecondsRef.current = target;
      setAnimatedSeconds(target);
      hasMountedSweepRef.current = true;
      return;
    }

    const isInitialSweep = !hasMountedSweepRef.current;
    hasMountedSweepRef.current = true;

    if (!isInitialSweep && running && delta <= 2) {
      animatedSecondsRef.current = target;
      setAnimatedSeconds(target);
      return;
    }

    const durationMs = isInitialSweep ? 680 : 380;
    const startVal = current;
    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const nextVal = startVal + (target - startVal) * eased;
      animatedSecondsRef.current = nextVal;
      setAnimatedSeconds(nextVal);
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [remainingSeconds, dragging, running]);

  const isIdle = !running && remainingSeconds === totalSeconds;
  const clampedVisualSeconds = Math.max(0, Math.min(MAX_DIAL_SECONDS, animatedSeconds));
  const fraction = clampedVisualSeconds / MAX_DIAL_SECONDS;
  const displayMinutes = Math.max(1, Math.round(totalSeconds / 60));

  const sweepDegrees = fraction * 360;
  const tipAngleRad = ((sweepDegrees - 90) * Math.PI) / 180;
  const tipX = CENTER + RING_RADIUS * Math.cos(tipAngleRad);
  const tipY = CENTER + RING_RADIUS * Math.sin(tipAngleRad);

  const canDrag = !running || allowDragWhileRunning;
  const effectiveMinMinutes = running && allowDragWhileRunning ? 1 : minMinutes;
  const palette = getPhaseDialPalette(phase, dark);

  const updateFromClientPoint = useCallback(
    (clientX: number, clientY: number, requireRingHit: boolean): boolean => {
      const svg = svgRef.current;
      if (!svg) return false;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;

      const scaleX = DIAL_SIZE / rect.width;
      const scaleY = DIAL_SIZE / rect.height;
      const x = (clientX - rect.left) * scaleX - CENTER;
      const y = (clientY - rect.top) * scaleY - CENTER;
      const dist = Math.hypot(x, y);

      if (requireRingHit && (dist < RING_RADIUS - 30 || dist > RING_RADIUS + 30)) {
        return false;
      }

      const deg = ((Math.atan2(y, x) * 180) / Math.PI + 90 + 360) % 360;
      let rawMinutes = Math.round(deg / 6);
      if (rawMinutes === 0) {
        rawMinutes = deg > 180 ? maxMinutes : effectiveMinMinutes;
      }
      const nextMinutes = Math.max(effectiveMinMinutes, Math.min(maxMinutes, rawMinutes));
      onChangeDurationMinutes(nextMinutes);
      return true;
    },
    [effectiveMinMinutes, maxMinutes, onChangeDurationMinutes],
  );

  function handlePointerDown(e: PointerEvent<SVGSVGElement>) {
    if (!canDrag) return;
    const hit = updateFromClientPoint(e.clientX, e.clientY, true);
    if (!hit) return;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: PointerEvent<SVGSVGElement>) {
    if (!dragging || !canDrag) return;
    updateFromClientPoint(e.clientX, e.clientY, false);
  }

  function handlePointerEnd(e: PointerEvent<SVGSVGElement>) {
    if (!dragging) return;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!canDrag) return;
    const currentMin = Math.max(
      effectiveMinMinutes,
      Math.min(maxMinutes, Math.round(remainingSeconds / 60)),
    );
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChangeDurationMinutes(Math.min(maxMinutes, currentMin + (e.shiftKey ? 5 : 1)));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChangeDurationMinutes(Math.max(effectiveMinMinutes, currentMin - (e.shiftKey ? 5 : 1)));
    }
  }

  const trackColor = dark ? '#203531' : '#E7F2ED';
  const tickColor = dark ? 'rgba(17, 33, 29, 0.34)' : 'rgba(18, 48, 40, 0.22)';
  const tickMajorColor = dark ? 'rgba(17, 33, 29, 0.48)' : 'rgba(18, 48, 40, 0.32)';
  const handleDotColor = dark ? '#162A26' : '#1E463A';

  const isFullCircle = fraction >= 0.999;
  const strokeDashoffset = CIRCUMFERENCE * (1 - Math.min(0.999, fraction));

  return (
    <div
      role="slider"
      tabIndex={canDrag ? 0 : -1}
      aria-label={palette.ariaLabel}
      aria-valuemin={effectiveMinMinutes}
      aria-valuemax={maxMinutes}
      aria-valuenow={Math.round(remainingSeconds / 60)}
      aria-valuetext={`${Math.round(remainingSeconds / 60)} menit`}
      onKeyDown={handleKeyDown}
      className={`uwind-timer-dial relative flex select-none items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 ${palette.ringFocus}`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-[-24px] rounded-full blur-[54px] transition-opacity duration-700 ${
          dark ? 'bg-[#458069]' : 'bg-[#94CEB7]'
        } ${
          running
            ? 'uwind-timer-halo-breathe'
            : dark
              ? 'opacity-[0.14]'
              : 'opacity-[0.22]'
        }`}
      />

      <svg
        ref={svgRef}
        viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        style={
          running
            ? {
                filter: dark
                  ? 'drop-shadow(0 0 18px rgba(122, 179, 153, 0.18))'
                  : 'drop-shadow(0 6px 20px rgba(93, 155, 132, 0.18))',
              }
            : undefined
        }
        className={`relative z-10 h-full w-full touch-none transition-[filter] duration-500 ${
          canDrag ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
        }`}
      >
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RING_RADIUS}
          fill="none"
          stroke={trackColor}
          strokeWidth={RING_STROKE}
        />

        {fraction > 0 &&
          (isFullCircle ? (
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RING_RADIUS}
              fill="none"
              stroke={palette.fillColor}
              strokeWidth={RING_STROKE}
            />
          ) : (
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RING_RADIUS}
              fill="none"
              stroke={palette.fillColor}
              strokeWidth={RING_STROKE}
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
              transform={`rotate(-90 ${CENTER} ${CENTER})`}
            />
          ))}

        {TICK_INDICES.map((idx) => {
          const deg = idx * 3;
          const withinArc = isFullCircle
            ? deg >= 6 && deg <= 354
            : deg >= 7 && deg <= sweepDegrees - 7;
          if (!withinArc) return null;

          const isMajor = idx % 10 === 0;
          const rad = ((deg - 90) * Math.PI) / 180;
          const rInner = isMajor ? RING_RADIUS - 10.5 : RING_RADIUS - 8;
          const rOuter = isMajor ? RING_RADIUS + 10.5 : RING_RADIUS + 8;

          return (
            <line
              key={idx}
              x1={CENTER + rInner * Math.cos(rad)}
              y1={CENTER + rInner * Math.sin(rad)}
              x2={CENTER + rOuter * Math.cos(rad)}
              y2={CENTER + rOuter * Math.sin(rad)}
              stroke={isMajor ? tickMajorColor : tickColor}
              strokeWidth={isMajor ? 1.5 : 1}
              strokeLinecap="round"
            />
          );
        })}

        {fraction > 0 && (
          <g>
            {dragging && (
              <circle
                cx={tipX}
                cy={tipY}
                r="13"
                fill={dark ? 'rgba(22, 42, 38, 0.28)' : 'rgba(30, 70, 58, 0.18)'}
              />
            )}
            <circle cx={tipX} cy={tipY} r={dragging ? 4 : 3.4} fill={handleDotColor} />
          </g>
        )}
      </svg>

      <div
        key={showDrinkReminder ? 'drink' : isIdle ? 'idle' : 'active'}
        className="uwind-timer-swap pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center"
      >
        {showDrinkReminder ? (
          <div className="flex flex-col items-center justify-center">
            <svg
              viewBox="0 0 64 64"
              fill="none"
              aria-hidden="true"
              className="h-[clamp(42px,18cqw,66px)] w-[clamp(42px,18cqw,66px)]"
            >
              <path
                d="M17 14H47L42.8 51.5C42.5 54 40.4 55.8 37.9 55.8H26.1C23.6 55.8 21.5 54 21.2 51.5L17 14Z"
                fill={dark ? 'rgba(106, 195, 220, 0.14)' : 'rgba(46, 142, 173, 0.12)'}
                stroke={dark ? '#9ADDF0' : '#2E8EAD'}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <path
                d="M19.8 31.5C23.4 29.2 27.6 29.4 31.8 31.5C36 33.6 40.3 33.6 44.2 31.5L42.4 50.6C42.2 52.3 40.8 53.5 39.1 53.5H24.9C23.2 53.5 21.8 52.3 21.6 50.6L19.8 31.5Z"
                fill={dark ? '#6AC3DC' : '#49AFCE'}
                fillOpacity="0.82"
              />
              <path
                d="M25.5 22.5L27 44"
                stroke={dark ? '#D6F3FB' : '#FFFFFF'}
                strokeOpacity="0.65"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
            <span
              className={`mt-[clamp(6px,2.4cqw,12px)] text-[clamp(11px,4.1cqw,14.5px)] font-semibold leading-snug ${
                dark ? 'text-[#DFF4FA]' : 'text-[#124554]'
              }`}
            >
              Jangan lupa minum
            </span>
          </div>
        ) : isIdle ? (
          <>
            <span
              className={`text-[clamp(34px,20.2cqw,var(--uwind-timer-digit-idle))] font-light leading-none tracking-[-0.04em] tabular-nums ${
                dark ? 'text-[#EDF4F2]' : 'text-[#111817]'
              }`}
            >
              {displayMinutes}
            </span>
            <span
              className={`mt-[clamp(4px,2.2cqw,10px)] text-[clamp(8.5px,3.2cqw,11px)] font-semibold uppercase tracking-[0.22em] ${
                dark ? 'text-[#7F9E96]' : 'text-[#597B72]'
              }`}
            >
              {palette.unitLabel}
            </span>
          </>
        ) : (
          <span
            className={`text-[clamp(28px,16.5cqw,var(--uwind-timer-digit-run))] font-normal leading-none tracking-[-0.025em] tabular-nums ${
              dark ? 'text-[#EDF4F2]' : 'text-[#111817]'
            }`}
          >
            {formatMinutesSeconds(remainingSeconds)}
          </span>
        )}
      </div>
    </div>
  );
}
