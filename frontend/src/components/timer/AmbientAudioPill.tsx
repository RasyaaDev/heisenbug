import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { AMBIENT_PRESETS, type AmbientSoundId } from '../../utils/ambientAudio';
import {
  loadAudioPillPosition,
  saveAudioPillPosition,
  type AudioPillPosition,
  type StudioAudioPrefs,
} from '../../utils/timerStorage';

interface AmbientAudioPillProps {
  dark: boolean;
  audioPrefs: StudioAudioPrefs;
  audioPlaying: boolean;
  onTogglePlay: () => void;
  onStepPreset: (direction: -1 | 1) => void;
  onUpdateAudioPrefs: (patch: Partial<StudioAudioPrefs>) => void;
  onFloatingChange?: (floating: boolean) => void;
}

const pikoHeadphones = '/timer/mascots/piko-headphones.webp';
const EDGE_MARGIN = 12;
const DRAG_THRESHOLD_PX = 6;

function clampToViewport(
  x: number,
  y: number,
  width: number,
  height: number,
  boundsW: number,
  boundsH: number,
): AudioPillPosition {
  const maxX = Math.max(EDGE_MARGIN, boundsW - width - EDGE_MARGIN);
  const maxY = Math.max(EDGE_MARGIN, boundsH - height - EDGE_MARGIN);
  return {
    x: Math.round(Math.max(EDGE_MARGIN, Math.min(maxX, x))),
    y: Math.round(Math.max(EDGE_MARGIN, Math.min(maxY, y))),
  };
}

export function AmbientAudioPill({
  dark,
  audioPrefs,
  audioPlaying,
  onTogglePlay,
  onStepPreset,
  onUpdateAudioPrefs,
  onFloatingChange,
}: AmbientAudioPillProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [position, setPosition] = useState<AudioPillPosition | null>(() => loadAudioPillPosition());
  const [isDragging, setIsDragging] = useState(false);
  const [popoverPlacement, setPopoverPlacement] = useState<{
    vertical: 'up' | 'down';
    horizontal: 'left' | 'right' | 'center';
  }>({ vertical: 'up', horizontal: 'right' });

  const rootRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const didDragRef = useRef(false);
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    width: number;
    height: number;
    boundsLeft: number;
    boundsTop: number;
    boundsW: number;
    boundsH: number;
    scale: number;
    active: boolean;
  } | null>(null);

  const currentPreset =
    AMBIENT_PRESETS.find((p) => p.id === audioPrefs.preset) ?? AMBIENT_PRESETS[0]!;
  const isActivelyPlaying = audioPlaying && audioPrefs.preset !== 'silent';

  const getCoordinateFrame = useCallback(() => {
    const previewFrame = rootRef.current?.closest('[data-dev-preview-frame="true"]') as HTMLElement | null;
    if (previewFrame) {
      const rect = previewFrame.getBoundingClientRect();
      const logicalW = previewFrame.clientWidth || rect.width || window.innerWidth;
      const logicalH = previewFrame.clientHeight || rect.height || window.innerHeight;
      const scale = logicalW > 0 ? rect.width / logicalW : 1;
      return {
        boundsLeft: rect.left,
        boundsTop: rect.top,
        boundsW: logicalW,
        boundsH: logicalH,
        scale: scale > 0 ? scale : 1,
      };
    }
    return {
      boundsLeft: 0,
      boundsTop: 0,
      boundsW: window.innerWidth,
      boundsH: window.innerHeight,
      scale: 1,
    };
  }, []);

  const updatePopoverPlacement = useCallback(() => {
    const pill = pillRef.current;
    if (!pill) return;
    const rect = pill.getBoundingClientRect();
    const frame = getCoordinateFrame();
    const relTop = (rect.top - frame.boundsTop) / frame.scale;
    const relLeft = (rect.left - frame.boundsLeft) / frame.scale;
    const relRight = (rect.right - frame.boundsLeft) / frame.scale;

    const vertical: 'up' | 'down' = relTop < 350 ? 'down' : 'up';
    let horizontal: 'left' | 'right' | 'center' = 'right';
    if (relLeft < 150) {
      horizontal = 'left';
    } else if (frame.boundsW - relRight < 150) {
      horizontal = 'right';
    } else if (!position) {
      horizontal = window.innerWidth < 768 ? 'center' : 'right';
    }
    setPopoverPlacement({ vertical, horizontal });
  }, [getCoordinateFrame, position]);

  useEffect(() => {
    onFloatingChange?.(position !== null);
  }, [onFloatingChange, position]);

  useEffect(() => {
    if (!position) return;
    function reclamp() {
      const pill = pillRef.current;
      if (!pill || !position) return;
      const frame = getCoordinateFrame();
      const clamped = clampToViewport(
        position.x,
        position.y,
        pill.offsetWidth,
        pill.offsetHeight,
        frame.boundsW,
        frame.boundsH,
      );
      if (clamped.x !== position.x || clamped.y !== position.y) {
        setPosition(clamped);
        saveAudioPillPosition(clamped);
      }
    }
    reclamp();
    window.addEventListener('resize', reclamp);
    return () => window.removeEventListener('resize', reclamp);
  }, [getCoordinateFrame, position]);

  useEffect(() => {
    if (!popoverOpen) return;
    updatePopoverPlacement();
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setPopoverOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('resize', updatePopoverPlacement);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', updatePopoverPlacement);
    };
  }, [popoverOpen, updatePopoverPlacement]);

  function selectPreset(id: AmbientSoundId) {
    onUpdateAudioPrefs({ preset: id });
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const target = e.target as Node | null;
    if (target && popoverRef.current?.contains(target)) {
      return;
    }
    const pill = pillRef.current;
    if (!pill) return;

    const frame = getCoordinateFrame();
    const rect = pill.getBoundingClientRect();
    const originX = position ? position.x : (rect.left - frame.boundsLeft) / frame.scale;
    const originY = position ? position.y : (rect.top - frame.boundsTop) / frame.scale;

    didDragRef.current = false;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX,
      originY,
      width: pill.offsetWidth,
      height: pill.offsetHeight,
      boundsLeft: frame.boundsLeft,
      boundsTop: frame.boundsTop,
      boundsW: frame.boundsW,
      boundsH: frame.boundsH,
      scale: frame.scale,
      active: false,
    };
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dxScreen = e.clientX - drag.startClientX;
    const dyScreen = e.clientY - drag.startClientY;

    if (!drag.active) {
      if (Math.hypot(dxScreen, dyScreen) < DRAG_THRESHOLD_PX) return;
      drag.active = true;
      didDragRef.current = true;
      setIsDragging(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }

    const next = clampToViewport(
      drag.originX + dxScreen / drag.scale,
      drag.originY + dyScreen / drag.scale,
      drag.width,
      drag.height,
      drag.boundsW,
      drag.boundsH,
    );
    setPosition(next);
    if (popoverOpen) {
      updatePopoverPlacement();
    }
  }

  function finishDrag(e: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    if (drag.active) {
      const dxScreen = e.clientX - drag.startClientX;
      const dyScreen = e.clientY - drag.startClientY;
      const finalPos = clampToViewport(
        drag.originX + dxScreen / drag.scale,
        drag.originY + dyScreen / drag.scale,
        drag.width,
        drag.height,
        drag.boundsW,
        drag.boundsH,
      );
      setPosition(finalPos);
      saveAudioPillPosition(finalPos);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 0);
    }

    dragStateRef.current = null;
    setIsDragging(false);
  }

  function handleClickCapture(e: ReactMouseEvent<HTMLDivElement>) {
    if (didDragRef.current) {
      e.stopPropagation();
      e.preventDefault();
      didDragRef.current = false;
    }
  }

  function handleResetPosition() {
    setPosition(null);
    saveAudioPillPosition(null);
    window.setTimeout(updatePopoverPlacement, 0);
  }

  const popoverPosClasses = [
    popoverPlacement.vertical === 'down' ? 'top-[calc(100%+12px)]' : 'bottom-[calc(100%+12px)]',
    popoverPlacement.horizontal === 'left'
      ? 'left-0'
      : popoverPlacement.horizontal === 'center'
        ? 'left-1/2 -translate-x-1/2'
        : 'right-0',
  ].join(' ');

  return (
    <div
      ref={rootRef}
      style={position ? { left: `${position.x}px`, top: `${position.y}px` } : undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onClickCapture={handleClickCapture}
      className={position ? 'fixed z-30 touch-none select-none' : 'relative touch-none select-none'}
    >
      {popoverOpen && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Pengaturan suara ambient"
          className={`uwind-popover-up absolute z-40 w-[min(296px,calc(100vw-32px))] rounded-[18px] border p-4 ${popoverPosClasses} ${
            dark
              ? 'border-[#2B433E] bg-[#1A2D29] text-[#EDF4F2] shadow-[0_18px_40px_rgba(0,0,0,0.42)]'
              : 'border-[#DCEAE4] bg-white text-[#111817] shadow-[0_14px_34px_rgba(17,24,23,0.12)]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p
              className={`font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] ${
                dark ? 'text-[#87A69E]' : 'text-[#5C736D]'
              }`}
            >
              INSTRUMEN LATAR FOKUS
            </p>
            {position && (
              <button
                type="button"
                onClick={handleResetPosition}
                className={`text-[11px] font-semibold underline-offset-2 hover:underline ${
                  dark ? 'text-[#7AB399]' : 'text-[#356059]'
                }`}
              >
                Reset posisi
              </button>
            )}
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {AMBIENT_PRESETS.map((preset) => {
              const selected = audioPrefs.preset === preset.id;
              const isSilent = preset.id === 'silent';
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => selectPreset(preset.id)}
                  className={`flex h-9 items-center justify-center rounded-[11px] border px-2.5 text-[12px] font-semibold transition-colors ${
                    isSilent ? 'col-span-2' : ''
                  } ${
                    selected
                      ? dark
                        ? 'border-[#7AB399] bg-[#25403A] text-[#EDF4F2]'
                        : 'border-[#5D9B84] bg-[#E8F4EE] text-[#173B33]'
                      : dark
                        ? 'border-[#273E39] bg-[#142320] text-[#9FBAB2] hover:bg-[#1F3530]'
                        : 'border-[#E3EFEA] bg-[#F7FBF9] text-[#4E645E] hover:bg-[#EDF5F1]'
                  }`}
                >
                  <span className="truncate">{preset.title}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-3.5 space-y-3">
            <div>
              <div className="flex items-center justify-between text-[11.5px]">
                <span className={dark ? 'text-[#9BB8B0]' : 'text-[#5C736D]'}>Volume Ambient</span>
                <span className="font-uwind-mono font-semibold">{audioPrefs.ambientVolume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={audioPrefs.ambientVolume}
                onChange={(e) => onUpdateAudioPrefs({ ambientVolume: Number(e.target.value) })}
                className="mt-1 h-1.5 w-full cursor-pointer accent-[#7AB399]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11.5px]">
                <span className={dark ? 'text-[#9BB8B0]' : 'text-[#5C736D]'}>Bel Selesai Sesi</span>
                <span className="font-uwind-mono font-semibold">{audioPrefs.bellVolume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={audioPrefs.bellVolume}
                onChange={(e) => onUpdateAudioPrefs({ bellVolume: Number(e.target.value) })}
                className="mt-1 h-1.5 w-full cursor-pointer accent-[#7AB399]"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className={`text-[11.5px] ${dark ? 'text-[#A5C0B8]' : 'text-[#4E645E]'}`}>
                Jeda suara saat masuk rehat
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={audioPrefs.autoPauseOnBreak}
                onClick={() =>
                  onUpdateAudioPrefs({ autoPauseOnBreak: !audioPrefs.autoPauseOnBreak })
                }
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  audioPrefs.autoPauseOnBreak
                    ? 'bg-[#7AB399]'
                    : dark
                      ? 'bg-[#29423D]'
                      : 'bg-[#D0E0DA]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                    audioPrefs.autoPauseOnBreak ? 'translate-x-[18px]' : 'translate-x-[3px]'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        ref={pillRef}
        title="Geser untuk memindahkan pemutar lagu"
        className={`inline-flex h-[48px] items-center gap-2 rounded-full border pl-2 pr-2 transition-shadow ${
          isDragging ? 'cursor-grabbing scale-[1.02]' : 'cursor-grab'
        } ${
          dark
            ? 'border-[#273E39] bg-[#1B2E2A]/95 text-[#EDF4F2] shadow-[0_8px_24px_rgba(0,0,0,0.28)]'
            : 'border-[#E2EDE8] bg-white text-[#111817] shadow-[0_6px_20px_rgba(17,24,23,0.06)]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-flex shrink-0 items-center pl-0.5 ${
            dark ? 'text-[#6D8C84]' : 'text-[#90A8A2]'
          }`}
        >
          <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor">
            <circle cx="2.5" cy="2.5" r="1.15" />
            <circle cx="7.5" cy="2.5" r="1.15" />
            <circle cx="2.5" cy="7" r="1.15" />
            <circle cx="7.5" cy="7" r="1.15" />
            <circle cx="2.5" cy="11.5" r="1.15" />
            <circle cx="7.5" cy="11.5" r="1.15" />
          </svg>
        </span>
        <button
          type="button"
          onClick={() => setPopoverOpen((prev) => !prev)}
          aria-expanded={popoverOpen}
          aria-label="Atur suara ambient dan volume"
          className="flex min-w-0 items-center gap-2.5 rounded-full pr-1 text-left transition-opacity hover:opacity-90"
        >
          <span
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full ${
              dark ? 'bg-[#253D38]' : 'bg-[#EAF4EF]'
            }`}
          >
            <img src={pikoHeadphones} alt="" aria-hidden="true" className="h-8 w-8 object-contain" />
          </span>

          <span className="min-w-[82px] max-w-[116px]">
            <span className="block truncate text-[12.5px] font-semibold leading-[15px]">
              {currentPreset.title}
            </span>
            <span
              className={`mt-0.5 flex items-center gap-1.5 text-[10.5px] leading-none ${
                dark ? 'text-[#84A39B]' : 'text-[#5E7670]'
              }`}
            >
              <span className="inline-flex h-[11px] items-end gap-[2px]" aria-hidden="true">
                <span
                  className={`w-[2px] rounded-full transition-colors ${
                    isActivelyPlaying
                      ? 'uwind-eq-bar h-[9px] bg-[#7AB399]'
                      : dark
                        ? 'h-[4px] bg-[#506B64]'
                        : 'h-[4px] bg-[#A7BDB7]'
                  }`}
                />
                <span
                  style={isActivelyPlaying ? { animationDelay: '180ms' } : undefined}
                  className={`w-[2px] rounded-full transition-colors ${
                    isActivelyPlaying
                      ? 'uwind-eq-bar h-[11px] bg-[#7AB399]'
                      : dark
                        ? 'h-[6px] bg-[#506B64]'
                        : 'h-[6px] bg-[#A7BDB7]'
                  }`}
                />
                <span
                  style={isActivelyPlaying ? { animationDelay: '340ms' } : undefined}
                  className={`w-[2px] rounded-full transition-colors ${
                    isActivelyPlaying
                      ? 'uwind-eq-bar h-[8px] bg-[#7AB399]'
                      : dark
                        ? 'h-[3px] bg-[#506B64]'
                        : 'h-[3px] bg-[#A7BDB7]'
                  }`}
                />
              </span>
              <span>
                {isActivelyPlaying ? 'Aktif' : audioPrefs.preset === 'silent' ? 'Hening' : 'Dijeda'}
              </span>
            </span>
          </span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Suara ambient sebelumnya"
            onClick={() => onStepPreset(-1)}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-all active:scale-90 ${
              dark
                ? 'text-[#8FAD9F] hover:bg-[#243B36] hover:text-white'
                : 'text-[#5E7670] hover:bg-[#EEF6F2] hover:text-[#111817]'
            }`}
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M3.5 3.5V12.5M12.5 3.8L6.2 8L12.5 12.2V3.8Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <button
            type="button"
            aria-label={isActivelyPlaying ? 'Jeda suara ambient' : 'Putar suara ambient'}
            onClick={onTogglePlay}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-all active:scale-90 ${
              dark
                ? 'bg-[#263F3A] text-[#EDF4F2] hover:bg-[#304F48]'
                : 'bg-[#EFF6F3] text-[#1A352F] hover:bg-[#E1EFE9]'
            }`}
          >
            {isActivelyPlaying ? (
              <svg width="10" height="12" viewBox="0 0 12 14" fill="none" aria-hidden="true">
                <rect x="1.5" y="1.5" width="3" height="11" rx="1" fill="currentColor" />
                <rect x="7.5" y="1.5" width="3" height="11" rx="1" fill="currentColor" />
              </svg>
            ) : (
              <svg width="10" height="12" viewBox="0 0 12 14" fill="none" aria-hidden="true">
                <path d="M2.5 1.5L10.8 7L2.5 12.5V1.5Z" fill="currentColor" />
              </svg>
            )}
          </button>

          <button
            type="button"
            aria-label="Suara ambient berikutnya"
            onClick={() => onStepPreset(1)}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-all active:scale-90 ${
              dark
                ? 'text-[#8FAD9F] hover:bg-[#243B36] hover:text-white'
                : 'text-[#5E7670] hover:bg-[#EEF6F2] hover:text-[#111817]'
            }`}
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M12.5 3.5V12.5M3.5 3.8L9.8 8L3.5 12.2V3.8Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
