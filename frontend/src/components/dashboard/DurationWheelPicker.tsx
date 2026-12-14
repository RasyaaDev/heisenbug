import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { BotanicalAmbientEngine } from '../../utils/ambientAudio';

interface PhysicsWheelColumnProps {
  id: string;
  label: string;
  unitLabel: string;
  values: readonly number[];
  selectedValue: number;
  maxAllowedIndex?: number;
  padZero?: boolean;
  columnWidthClass?: string;
  rolloverPulseKey?: number;
  onChange: (nextValue: number) => void;
  onTick: (direction: 1 | -1) => void;
  onBoundaryHit: () => void;
  onInteractStart: () => void;
}

const WHEEL_HEIGHT = 204;
const ROW_STEP_PX = 36;
const CYLINDER_RADIUS = 96;
const ANGLE_PER_STEP_DEG = 22.5;
const SPRING_STIFFNESS = 250;
const SPRING_DAMPING = 27;
const COAST_FRICTION = 4.6;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function PhysicsWheelColumn({
  id,
  label,
  unitLabel,
  values,
  selectedValue,
  maxAllowedIndex,
  padZero = false,
  columnWidthClass = 'w-[48px]',
  rolloverPulseKey = 0,
  onChange,
  onTick,
  onBoundaryHit,
  onInteractStart,
}: PhysicsWheelColumnProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const selectedIndex = Math.max(0, values.indexOf(selectedValue));
  const maxIdx = values.length - 1;
  const effectiveMaxIdx =
    maxAllowedIndex !== undefined ? clamp(maxAllowedIndex, 0, maxIdx) : maxIdx;

  const [renderPos, setRenderPos] = useState(selectedIndex);
  const [dragging, setDragging] = useState(false);

  const posRef = useRef(selectedIndex);
  const velRef = useRef(0);
  const targetRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef(0);
  const lastReportedIdxRef = useRef(selectedIndex);
  const prevRolloverKeyRef = useRef(rolloverPulseKey);
  const lastWheelAtRef = useRef(0);
  const wheelStreakRef = useRef(0);
  const suppressClickRef = useRef(false);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startY: number;
    startPos: number;
    lastY: number;
    lastTime: number;
    velocity: number;
    moved: boolean;
    hitBoundary: boolean;
  } | null>(null);

  const valuesRef = useRef(values);
  const effectiveMaxRef = useRef(effectiveMaxIdx);
  const onChangeRef = useRef(onChange);
  const onTickRef = useRef(onTick);
  const onBoundaryHitRef = useRef(onBoundaryHit);
  const onInteractStartRef = useRef(onInteractStart);

  valuesRef.current = values;
  effectiveMaxRef.current = effectiveMaxIdx;
  onChangeRef.current = onChange;
  onTickRef.current = onTick;
  onBoundaryHitRef.current = onBoundaryHit;
  onInteractStartRef.current = onInteractStart;

  const reportIndexIfChanged = useCallback((rawPos: number, emitAudio: boolean) => {
    const list = valuesRef.current;
    const clampedIdx = clamp(Math.round(rawPos), 0, list.length - 1);
    if (clampedIdx !== lastReportedIdxRef.current) {
      const dir: 1 | -1 = clampedIdx > lastReportedIdxRef.current ? 1 : -1;
      lastReportedIdxRef.current = clampedIdx;
      if (emitAudio) {
        onTickRef.current(dir);
      }
      const nextVal = list[clampedIdx];
      if (nextVal !== undefined) {
        onChangeRef.current(nextVal);
      }
    }
  }, []);

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    lastFrameRef.current = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameRef.current) / 1000));
      lastFrameRef.current = now;

      if (dragRef.current?.active) {
        rafRef.current = null;
        return;
      }

      const boundMax = effectiveMaxRef.current;
      let pos = posRef.current;
      let vel = velRef.current;
      const target = targetRef.current;

      if (target !== null) {
        const clampedTarget = clamp(target, 0, boundMax);
        const displacement = clampedTarget - pos;
        const accel = displacement * SPRING_STIFFNESS - vel * SPRING_DAMPING;
        vel += accel * dt;
        pos += vel * dt;

        if (Math.abs(displacement) < 0.004 && Math.abs(vel) < 0.025) {
          pos = clampedTarget;
          vel = 0;
          targetRef.current = null;
          posRef.current = pos;
          velRef.current = vel;
          setRenderPos(pos);
          reportIndexIfChanged(pos, true);
          rafRef.current = null;
          return;
        }
      } else {
        pos += vel * dt;
        vel *= Math.exp(-COAST_FRICTION * dt);

        if (pos < 0) {
          pos = 0;
          vel = 0;
          targetRef.current = 0;
          onBoundaryHitRef.current();
        } else if (pos > boundMax) {
          pos = boundMax;
          vel = 0;
          targetRef.current = boundMax;
          onBoundaryHitRef.current();
        } else if (Math.abs(vel) < 2.1) {
          const projected = clamp(Math.round(pos + vel * 0.14), 0, boundMax);
          targetRef.current = projected;
        }
      }

      posRef.current = pos;
      velRef.current = vel;
      setRenderPos(pos);
      reportIndexIfChanged(pos, true);

      rafRef.current = window.requestAnimationFrame(step);
    };

    rafRef.current = window.requestAnimationFrame(step);
  }, [reportIndexIfChanged]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (rolloverPulseKey !== prevRolloverKeyRef.current) {
      prevRolloverKeyRef.current = rolloverPulseKey;
      dragRef.current = null;
      setDragging(false);
      lastReportedIdxRef.current = selectedIndex;
      posRef.current = -1.15;
      velRef.current = 7.5;
      targetRef.current = selectedIndex;
      setRenderPos(-1.15);
      startLoop();
      return;
    }

    if (dragRef.current?.active) return;
    if (selectedIndex === lastReportedIdxRef.current) return;

    const currentTarget = targetRef.current ?? posRef.current;
    if (Math.abs(currentTarget - selectedIndex) > 0.01) {
      const dist = Math.abs(posRef.current - selectedIndex);
      lastReportedIdxRef.current = selectedIndex;
      if (dist > 14) {
        posRef.current = selectedIndex;
        velRef.current = 0;
        targetRef.current = null;
        setRenderPos(selectedIndex);
      } else {
        targetRef.current = selectedIndex;
        startLoop();
      }
    }
  }, [selectedIndex, rolloverPulseKey, startLoop]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    function handleWheel(event: WheelEvent) {
      event.preventDefault();
      onInteractStartRef.current();

      const boundMax = effectiveMaxRef.current;
      const now = performance.now();
      const absDelta = Math.abs(event.deltaY);

      if (absDelta < 34) {
        const fractional = event.deltaY / 42;
        const base = targetRef.current ?? posRef.current;
        const nextPos = clamp(base + fractional, 0, boundMax);
        if (
          (base <= 0.01 && event.deltaY < 0) ||
          (base >= boundMax - 0.01 && event.deltaY > 0)
        ) {
          onBoundaryHitRef.current();
        }
        targetRef.current = Math.round(nextPos);
        posRef.current = nextPos;
        velRef.current = fractional * 6;
        setRenderPos(nextPos);
        reportIndexIfChanged(nextPos, true);
        startLoop();
        return;
      }

      const dir: 1 | -1 = event.deltaY > 0 ? 1 : -1;
      const elapsed = now - lastWheelAtRef.current;
      lastWheelAtRef.current = now;

      if (elapsed < 95) {
        wheelStreakRef.current = Math.min(4, wheelStreakRef.current + 1);
      } else if (elapsed > 220) {
        wheelStreakRef.current = 0;
      }

      const stepSize = valuesRef.current.length > 20 && wheelStreakRef.current >= 3 ? 3 : 1;
      const anchor = Math.round(targetRef.current ?? posRef.current);
      const nextTarget = clamp(anchor + dir * stepSize, 0, boundMax);

      if (nextTarget === anchor) {
        posRef.current = anchor + dir * 0.22;
        velRef.current = 0;
        targetRef.current = anchor;
        setRenderPos(posRef.current);
        onBoundaryHitRef.current();
        startLoop();
        return;
      }

      targetRef.current = nextTarget;
      startLoop();
    }

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [reportIndexIfChanged, startLoop]);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const el = containerRef.current;
    if (!el) return;
    onInteractStartRef.current();

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    targetRef.current = null;
    velRef.current = 0;
    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startY: event.clientY,
      startPos: posRef.current,
      lastY: event.clientY,
      lastTime: performance.now(),
      velocity: 0,
      moved: false,
      hitBoundary: false,
    };
    setDragging(true);
    el.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag?.active) return;

    const now = performance.now();
    const dyFromStart = event.clientY - drag.startY;
    if (Math.abs(dyFromStart) > 4) {
      drag.moved = true;
    }

    const dt = Math.max(0.004, (now - drag.lastTime) / 1000);
    const dyStep = event.clientY - drag.lastY;
    const instantVel = -dyStep / ROW_STEP_PX / dt;
    drag.velocity = drag.velocity * 0.6 + clamp(instantVel, -42, 42) * 0.4;
    drag.lastY = event.clientY;
    drag.lastTime = now;

    const boundMax = effectiveMaxRef.current;
    const rawPos = drag.startPos - dyFromStart / ROW_STEP_PX;
    let nextPos = rawPos;
    if (rawPos < 0) {
      nextPos = rawPos * 0.3;
      if (!drag.hitBoundary) {
        drag.hitBoundary = true;
        onBoundaryHitRef.current();
      }
    } else if (rawPos > boundMax) {
      nextPos = boundMax + (rawPos - boundMax) * 0.3;
      if (!drag.hitBoundary) {
        drag.hitBoundary = true;
        onBoundaryHitRef.current();
      }
    } else {
      drag.hitBoundary = false;
    }

    posRef.current = nextPos;
    setRenderPos(nextPos);
    reportIndexIfChanged(nextPos, true);
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const el = containerRef.current;
    if (!drag?.active || !el) return;

    const wasMoved = drag.moved;
    const releaseVel = drag.velocity;
    dragRef.current = null;
    setDragging(false);

    if (el.hasPointerCapture(event.pointerId)) {
      el.releasePointerCapture(event.pointerId);
    }

    if (wasMoved) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 65);
    }

    const boundMax = effectiveMaxRef.current;
    if (posRef.current < 0) {
      velRef.current = 0;
      targetRef.current = 0;
      startLoop();
      return;
    }
    if (posRef.current > boundMax) {
      velRef.current = 0;
      targetRef.current = boundMax;
      startLoop();
      return;
    }

    if (Math.abs(releaseVel) > 2.2) {
      velRef.current = releaseVel;
      targetRef.current = null;
      startLoop();
    } else {
      velRef.current = 0;
      targetRef.current = clamp(Math.round(posRef.current), 0, boundMax);
      startLoop();
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const boundMax = effectiveMaxRef.current;
    const base = Math.round(targetRef.current ?? posRef.current);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      onInteractStartRef.current();
      targetRef.current = clamp(base + 1, 0, boundMax);
      startLoop();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      onInteractStartRef.current();
      targetRef.current = clamp(base - 1, 0, boundMax);
      startLoop();
    } else if (event.key === 'PageDown') {
      event.preventDefault();
      onInteractStartRef.current();
      targetRef.current = clamp(base + 5, 0, boundMax);
      startLoop();
    } else if (event.key === 'PageUp') {
      event.preventDefault();
      onInteractStartRef.current();
      targetRef.current = clamp(base - 5, 0, boundMax);
      startLoop();
    } else if (event.key === 'Home') {
      event.preventDefault();
      onInteractStartRef.current();
      targetRef.current = 0;
      startLoop();
    } else if (event.key === 'End') {
      event.preventDefault();
      onInteractStartRef.current();
      targetRef.current = boundMax;
      startLoop();
    }
  }

  const centerIdx = Math.round(renderPos);
  const startIdx = Math.max(0, centerIdx - 3);
  const endIdx = Math.min(values.length - 1, centerIdx + 3);
  const visibleIndices: number[] = [];
  for (let i = startIdx; i <= endIdx; i += 1) {
    visibleIndices.push(i);
  }

  return (
    <div className="relative flex items-center justify-center">
      <div
        id={id}
        ref={containerRef}
        role="listbox"
        tabIndex={0}
        aria-label={label}
        aria-activedescendant={`${id}-opt-${selectedValue}`}
        data-wheel-column={id}
        data-wheel-value={selectedValue}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        style={{
          height: `${WHEEL_HEIGHT}px`,
          perspective: '520px',
          touchAction: 'none',
        }}
        className={`relative ${columnWidthClass} select-none overflow-hidden rounded-[10px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5952]/50 ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {visibleIndices.map((idx) => {
          const val = values[idx]!;
          const offset = idx - renderPos;
          const absOffset = Math.abs(offset);
          const angleDeg = clamp(offset * ANGLE_PER_STEP_DEG, -82, 82);
          const angleRad = (angleDeg * Math.PI) / 180;
          const translateY = Math.sin(angleRad) * CYLINDER_RADIUS;
          const scale = Math.max(0.76, Math.cos(angleRad));
          const isOverLimit = idx > effectiveMaxIdx;
          const opacity =
            Math.max(0, Math.pow(Math.max(0, Math.cos(angleRad)), 1.55)) *
            (isOverLimit ? 0.35 : 1);
          const isCenter = absOffset < 0.45;
          const display = padZero ? String(val).padStart(2, '0') : String(val);

          return (
            <button
              key={val}
              id={`${id}-opt-${val}`}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={val === selectedValue}
              aria-disabled={isOverLimit}
              onClick={() => {
                if (suppressClickRef.current) return;
                onInteractStartRef.current();
                if (isOverLimit) {
                  onBoundaryHitRef.current();
                  targetRef.current = effectiveMaxRef.current;
                  startLoop();
                  return;
                }
                targetRef.current = idx;
                startLoop();
              }}
              style={{
                height: `${ROW_STEP_PX}px`,
                transform: `translate3d(0, calc(-50% + ${translateY.toFixed(2)}px), 0) rotateX(${(-angleDeg).toFixed(1)}deg) scale(${scale.toFixed(3)})`,
                opacity: Number(opacity.toFixed(3)),
                willChange: 'transform, opacity',
              }}
              className={`absolute inset-x-0 top-1/2 flex items-center justify-end pr-1 font-uwind-mono tabular-nums ${
                isCenter
                  ? 'text-[23px] font-bold text-[#111817]'
                  : 'text-[19px] font-medium text-[#566562]'
              }`}
            >
              {display}
            </button>
          );
        })}
      </div>

      <span className="pointer-events-none select-none pl-1 text-[13.5px] font-bold tracking-[-0.01em] text-[#2F5952]">
        {unitLabel}
      </span>
    </div>
  );
}

interface DurationWheelPickerProps {
  hours: number;
  minutes: number;
  onChange: (nextHours: number, nextMinutes: number) => void;
}

const HOUR_VALUES = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
const MINUTE_VALUES = Array.from({ length: 61 }, (_, i) => i);

export function DurationWheelPicker({ hours, minutes, onChange }: DurationWheelPickerProps) {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [carryFlash, setCarryFlash] = useState(false);
  const [minuteRolloverKey, setMinuteRolloverKey] = useState(0);
  const [displayMinutes, setDisplayMinutes] = useState(minutes);
  const audioRef = useRef<BotanicalAmbientEngine | null>(null);
  const soundEnabledRef = useRef(true);
  const carryTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    audioRef.current = new BotanicalAmbientEngine();
    return () => {
      audioRef.current?.dispose();
      if (carryTimerRef.current !== null) {
        window.clearTimeout(carryTimerRef.current);
      }
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (carryTimerRef.current === null) {
      setDisplayMinutes(minutes);
    }
  }, [minutes]);

  const handleInteractStart = useCallback(() => {
    if (soundEnabledRef.current) {
      audioRef.current?.unlock();
    }
  }, []);

  const handleTick = useCallback((dir: 1 | -1) => {
    if (soundEnabledRef.current) {
      audioRef.current?.playWheelTick(dir);
    }
  }, []);

  const handleBoundaryHit = useCallback(() => {
    if (soundEnabledRef.current) {
      audioRef.current?.playWheelThud();
    }
  }, []);

  function clearPendingCarry() {
    if (carryTimerRef.current !== null) {
      window.clearTimeout(carryTimerRef.current);
      carryTimerRef.current = null;
    }
  }

  function handleChangeHours(nextH: number) {
    clearPendingCarry();
    if (nextH === 8 && displayMinutes > 0) {
      setDisplayMinutes(0);
      onChange(8, 0);
      return;
    }
    onChange(nextH, displayMinutes === 60 ? 0 : displayMinutes);
  }

  function handleChangeMinutes(nextM: number) {
    clearPendingCarry();
    if (hours === 8 && nextM > 0) {
      setDisplayMinutes(0);
      onChange(8, 0);
      return;
    }

    if (nextM === 60 && hours < 8) {
      setDisplayMinutes(60);
      const nextHour = Math.min(8, hours + 1);
      carryTimerRef.current = window.setTimeout(() => {
        carryTimerRef.current = null;
        if (soundEnabledRef.current) {
          audioRef.current?.playWheelCarry();
        }
        setCarryFlash(true);
        if (flashTimerRef.current !== null) {
          window.clearTimeout(flashTimerRef.current);
        }
        flashTimerRef.current = window.setTimeout(() => {
          flashTimerRef.current = null;
          setCarryFlash(false);
        }, 380);
        setDisplayMinutes(0);
        setMinuteRolloverKey((prev) => prev + 1);
        onChange(nextHour, 0);
      }, 145);
      return;
    }

    setDisplayMinutes(nextM);
    onChange(hours, nextM);
  }

  return (
    <div
      data-duration-wheel="true"
      data-carry-flash={carryFlash ? 'true' : 'false'}
      className="relative mt-2.5 overflow-hidden rounded-[16px] border border-[#DCE8E4] bg-[#F7FAF9] px-4 py-1"
    >
      <button
        type="button"
        aria-label={soundEnabled ? 'Matikan efek suara wheel' : 'Nyalakan efek suara wheel'}
        aria-pressed={soundEnabled}
        data-wheel-sound={soundEnabled ? 'true' : 'false'}
        onClick={() => {
          const next = !soundEnabled;
          setSoundEnabled(next);
          if (next) {
            audioRef.current?.unlock();
            audioRef.current?.playWheelTick(1);
          }
        }}
        className={`absolute right-2.5 top-2.5 z-30 inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
          soundEnabled
            ? 'border-[#C6DFD7] bg-white/90 text-[#2F5952] hover:bg-[#E5F2EC]'
            : 'border-[#DCE7E4] bg-white/75 text-[#8A9A96] hover:text-[#4B5B58]'
        }`}
      >
        <svg width="13" height="13" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M3.5 7.5H6.8L11.5 3.8V16.2L6.8 12.5H3.5V7.5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {soundEnabled ? (
            <path
              d="M14.3 7.2C15.4 8.2 15.4 11.8 14.3 12.8M16.4 5.2C18.5 7.2 18.5 12.8 16.4 14.8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M14.2 7.5L18 11.3M18 7.5L14.2 11.3"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          )}
        </svg>
      </button>

      <div
        aria-hidden="true"
        style={{ height: `${ROW_STEP_PX + 4}px` }}
        className={`pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2 rounded-[11px] border transition-all duration-300 ${
          carryFlash
            ? 'border-[#2F5952] bg-[#D6ECE3] shadow-[0_0_0_3px_rgba(47,89,82,0.14)]'
            : 'border-[#C4DFD6] bg-[#E5F2EC]/88 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]'
        }`}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[54px] bg-[linear-gradient(180deg,#F7FAF9_8%,rgba(247,250,249,0.66)_58%,rgba(247,250,249,0)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[54px] bg-[linear-gradient(0deg,#F7FAF9_8%,rgba(247,250,249,0.66)_58%,rgba(247,250,249,0)_100%)]"
      />

      <div className="relative z-10 mx-auto flex items-center justify-center gap-3.5">
        <PhysicsWheelColumn
          id="edit-task-hours"
          label="Pilih durasi jam"
          unitLabel="jam"
          values={HOUR_VALUES}
          selectedValue={hours}
          columnWidthClass="w-[40px]"
          onChange={handleChangeHours}
          onTick={handleTick}
          onBoundaryHit={handleBoundaryHit}
          onInteractStart={handleInteractStart}
        />

        <span
          aria-hidden="true"
          className="pointer-events-none select-none font-uwind-mono text-[19px] font-bold text-[#8FA9A0]"
        >
          :
        </span>

        <PhysicsWheelColumn
          id="edit-task-minutes"
          label="Pilih durasi menit"
          unitLabel="mnt"
          values={MINUTE_VALUES}
          selectedValue={displayMinutes}
          maxAllowedIndex={hours === 8 ? 0 : 60}
          padZero
          columnWidthClass="w-[48px]"
          rolloverPulseKey={minuteRolloverKey}
          onChange={handleChangeMinutes}
          onTick={handleTick}
          onBoundaryHit={handleBoundaryHit}
          onInteractStart={handleInteractStart}
        />
      </div>
    </div>
  );
}
