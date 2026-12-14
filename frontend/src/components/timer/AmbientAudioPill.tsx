import { useEffect, useRef, useState } from 'react';
import { AMBIENT_PRESETS, type AmbientSoundId } from '../../utils/ambientAudio';
import type { StudioAudioPrefs } from '../../utils/timerStorage';

interface AmbientAudioPillProps {
  dark: boolean;
  audioPrefs: StudioAudioPrefs;
  audioPlaying: boolean;
  onTogglePlay: () => void;
  onStepPreset: (direction: -1 | 1) => void;
  onUpdateAudioPrefs: (patch: Partial<StudioAudioPrefs>) => void;
}

const pikoHeadphones = '/timer/mascots/piko-headphones.png';

export function AmbientAudioPill({
  dark,
  audioPrefs,
  audioPlaying,
  onTogglePlay,
  onStepPreset,
  onUpdateAudioPrefs,
}: AmbientAudioPillProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const currentPreset =
    AMBIENT_PRESETS.find((p) => p.id === audioPrefs.preset) ?? AMBIENT_PRESETS[0]!;
  const isActivelyPlaying = audioPlaying && audioPrefs.preset !== 'silent';

  useEffect(() => {
    if (!popoverOpen) return;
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
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [popoverOpen]);

  function selectPreset(id: AmbientSoundId) {
    onUpdateAudioPrefs({ preset: id });
  }

  return (
    <div ref={rootRef} className="relative">
      {popoverOpen && (
        <div
          role="dialog"
          aria-label="Pengaturan suara ambient"
          className={`uwind-popover-up absolute bottom-[calc(100%+12px)] right-0 z-40 w-[290px] rounded-[18px] border p-4 ${
            dark
              ? 'border-[#2B433E] bg-[#1A2D29] text-[#EDF4F2] shadow-[0_18px_40px_rgba(0,0,0,0.42)]'
              : 'border-[#DCEAE4] bg-white text-[#111817] shadow-[0_14px_34px_rgba(17,24,23,0.12)]'
          }`}
        >
          <p
            className={`font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] ${
              dark ? 'text-[#87A69E]' : 'text-[#5C736D]'
            }`}
          >
            SUARA LATAR FOKUS
          </p>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {AMBIENT_PRESETS.map((preset) => {
              const selected = audioPrefs.preset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => selectPreset(preset.id)}
                  className={`flex h-9 items-center justify-center rounded-[11px] border px-2.5 text-[12px] font-semibold transition-colors ${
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
        className={`inline-flex h-[52px] items-center gap-3 rounded-full border pl-2 pr-2.5 transition-colors ${
          dark
            ? 'border-[#273E39] bg-[#1B2E2A]/95 text-[#EDF4F2] shadow-[0_8px_24px_rgba(0,0,0,0.28)]'
            : 'border-[#E2EDE8] bg-white text-[#111817] shadow-[0_6px_20px_rgba(17,24,23,0.06)]'
        }`}
      >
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
