import { useState, type FormEvent } from 'react';
import type { PlanTask } from '../../types/api';
import { AMBIENT_PRESETS, type AmbientSoundId } from '../../utils/ambientAudio';
import type {
  BrainDumpNote,
  BrainDumpTag,
  StudioAudioPrefs,
  StudioTheme,
} from '../../utils/timerStorage';

export type TimerSidePanelMode = 'overview' | 'brain_dump' | 'settings';
export type TimerPresetKey = '25m' | '50m' | '35m' | '5m';

interface TimerSidePanelsProps {
  theme: StudioTheme;
  panelMode: TimerSidePanelMode;
  onPanelModeChange: (mode: TimerSidePanelMode) => void;
  audioPrefs: StudioAudioPrefs;
  audioPlaying: boolean;
  onToggleAudioPlay: () => void;
  onUpdateAudioPrefs: (patch: Partial<StudioAudioPrefs>) => void;
  activePresetKey: TimerPresetKey;
  onSelectSessionPreset: (key: TimerPresetKey) => void;
  tasks: PlanTask[];
  activeTaskId: string | null;
  onSelectTask: (taskId: string) => void;
  notes: BrainDumpNote[];
  shortDate: string;
  workEndLabel: string;
  onAddNote: (text: string, tag: BrainDumpTag) => void;
  onPromoteNoteToSideTask: (note: BrainDumpNote) => Promise<void>;
  promotingNoteId: string | null;
  canPromoteToPlan: boolean;
}

const stickerLofi = '/timer/mascots/sticker-lofi.png';
const pikoNotebook = '/timer/mascots/piko-notebook.png';

const DUMP_TAGS: readonly BrainDumpTag[] = ['Ide', 'Kerja', 'Pribadi'];

function AmbientGlyph({ id, dark }: { id: AmbientSoundId; dark: boolean }) {
  const accent = dark ? '#8EC29E' : '#356059';
  const warm = '#E5B35C';
  switch (id) {
    case 'lofi_rain':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M7 15H17.5C19.4 15 21 13.4 21 11.5C21 9.8 19.8 8.4 18.2 8.1C17.6 5.7 15.5 4 13 4C10.1 4 7.7 6.2 7.5 9.1C5.5 9.4 4 11.1 4 13.1C4 14.2 5.3 15 7 15Z"
            fill={accent}
          />
          <path d="M9 18L8 20M13 18L12 20M17 18L16 20" stroke={warm} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'forest':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="10" r="6" fill={accent} />
          <path d="M12 15V21" stroke={warm} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'cafe':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 10H16V15C16 17.8 13.8 20 11 20H10C7.2 20 5 17.8 5 15V10Z" fill={accent} />
          <path d="M16 11.5H18C19.1 11.5 20 12.4 20 13.5C20 14.6 19.1 15.5 18 15.5H16" stroke={accent} strokeWidth="2" />
          <path d="M8.5 6.5V4.5M12.5 6.5V4.5" stroke={warm} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'silent':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M11 6L6.5 9.5H3.5V14.5H6.5L11 18V6Z" fill={accent} />
          <path d="M15.5 9.5L20.5 14.5M20.5 9.5L15.5 14.5" stroke={warm} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
}

export function TimerSidePanels({
  theme,
  panelMode,
  onPanelModeChange,
  audioPrefs,
  audioPlaying,
  onToggleAudioPlay,
  onUpdateAudioPrefs,
  activePresetKey,
  onSelectSessionPreset,
  tasks,
  activeTaskId,
  onSelectTask,
  notes,
  shortDate,
  workEndLabel,
  onAddNote,
  onPromoteNoteToSideTask,
  promotingNoteId,
  canPromoteToPlan,
}: TimerSidePanelsProps) {
  const [quickInput, setQuickInput] = useState('');
  const [panelInput, setPanelInput] = useState('');
  const [selectedTag, setSelectedTag] = useState<BrainDumpTag>('Ide');

  const dark = theme === 'dark';
  const currentPreset =
    AMBIENT_PRESETS.find((p) => p.id === audioPrefs.preset) ?? AMBIENT_PRESETS[0]!;

  const cardClass = dark
    ? 'rounded-[22px] border border-[#2B4640] bg-[#1E3530] text-[#EDF4F2] shadow-[0_12px_28px_rgba(0,0,0,0.2)]'
    : 'rounded-[22px] border border-[#D4E6DF] bg-white text-[#111817] shadow-[0_8px_24px_rgba(25,57,51,0.06)]';
  const innerCardClass = dark
    ? 'rounded-[16px] border border-[#2A453F] bg-[#172A26]'
    : 'rounded-[16px] border border-[#E2EEE9] bg-[#F4FAF7]';
  const mutedText = dark ? 'text-[#A2BDB6]' : 'text-[#566562]';
  const ghostBtn = dark
    ? 'rounded-[10px] border border-[#314F49] bg-[#243E38] text-[#DCEBE6] hover:bg-[#2C4A43]'
    : 'rounded-[10px] border border-[#D4E6DF] bg-[#F4FAF7] text-[#234A42] hover:bg-[#E7F3EE]';

  function submitQuickNote(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleaned = quickInput.trim();
    if (!cleaned) return;
    onAddNote(cleaned, 'Kerja');
    setQuickInput('');
  }

  function submitFullNote(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleaned = panelInput.trim();
    if (!cleaned) return;
    onAddNote(cleaned, selectedTag);
    setPanelInput('');
  }

  if (panelMode === 'brain_dump') {
    return (
      <div className={`${cardClass} flex h-full flex-col justify-between p-5 sm:p-6`}>
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[19px] font-bold leading-[26px]">Draft Brain Dump</h2>
              <p className={`mt-1 text-[12.5px] leading-[18px] ${mutedText}`}>
                {shortDate} · {notes.length} catatan tersimpan (timer tetap jalan)
              </p>
            </div>
            <button
              type="button"
              aria-label="Tutup panel Brain Dump"
              onClick={() => onPanelModeChange('overview')}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] text-[15px] font-semibold ${ghostBtn}`}
            >
              ×
            </button>
          </div>

          <form onSubmit={submitFullNote} className={`${innerCardClass} mt-4 p-3.5`}>
            <textarea
              value={panelInput}
              onChange={(e) => setPanelInput(e.target.value)}
              rows={3}
              placeholder="Tulis pikiran yang tiba-tiba muncul biar tidak mengganggu fokus..."
              className={`w-full resize-none bg-transparent text-[13.5px] leading-[20px] focus:outline-none ${
                dark ? 'text-[#EDF4F2] placeholder:text-[#7E9B94]' : 'text-[#111817] placeholder:text-[#6B7D79]'
              }`}
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {DUMP_TAGS.map((tag) => {
                  const active = selectedTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setSelectedTag(tag)}
                      className={`inline-flex h-7 items-center rounded-full px-3 text-[11.5px] font-semibold transition-colors ${
                        active
                          ? dark
                            ? 'bg-[#365B52] text-[#E5B35C]'
                            : 'bg-[#356059] text-white'
                          : dark
                            ? 'bg-[#223B36] text-[#A2BDB6] hover:text-white'
                            : 'bg-white text-[#566562] border border-[#DCE8E6]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>

              <button
                type="submit"
                disabled={panelInput.trim().length === 0}
                className={`inline-flex h-9 items-center justify-center rounded-[10px] px-4 text-[12.5px] font-bold transition-opacity disabled:opacity-50 ${
                  dark ? 'bg-[#8EC29E] text-[#142622]' : 'bg-[#356059] text-white'
                }`}
              >
                Simpan
              </button>
            </div>
          </form>

          <div className="mt-4 flex max-h-[380px] flex-col gap-3 overflow-y-auto pr-1">
            {notes.length === 0 ? (
              <p className={`rounded-[14px] px-4 py-6 text-center text-[13px] ${mutedText}`}>
                Belum ada catatan hari ini. Tulis apa saja yang melintas supaya pikiran tetap tenang.
              </p>
            ) : (
              notes.map((note) => (
                <div
                  key={note.id}
                  className={`rounded-[14px] border p-3.5 ${
                    dark
                      ? 'border-[#2D4A44] bg-[#25403A]'
                      : 'border-[#DCE8E6] bg-[#F7FBF9]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`font-uwind-mono text-[11px] font-semibold ${mutedText}`}>
                      {note.timeLabel}
                    </span>
                    <span
                      className={`inline-flex h-5 items-center rounded-full px-2.5 text-[10.5px] font-semibold ${
                        dark ? 'bg-[#1A2F2B] text-[#C6DDD6]' : 'bg-[#E5F2EC] text-[#234A42]'
                      }`}
                    >
                      {note.tag}
                    </span>
                  </div>
                  <p className="mt-2 text-[13.5px] leading-[20px]">{note.text}</p>
                  {canPromoteToPlan && (
                    <button
                      type="button"
                      disabled={note.promoted || promotingNoteId === note.id}
                      onClick={() => void onPromoteNoteToSideTask(note)}
                      className={`mt-2.5 text-[12px] font-semibold transition-colors disabled:opacity-60 ${
                        dark
                          ? 'text-[#8EC29E] hover:text-[#B5DEC2]'
                          : 'text-[#356059] hover:text-[#234A42]'
                      }`}
                    >
                      {note.promoted
                        ? 'Sudah masuk Tugas Sampingan'
                        : promotingNoteId === note.id
                          ? 'Menambahkan...'
                          : 'Jadikan Tugas Sampingan'}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className={`${innerCardClass} mt-4 flex items-center gap-3 p-3.5`}>
          <img
            src={pikoNotebook}
            alt="Piko mencatat"
            className="h-12 w-12 shrink-0 object-contain"
          />
          <p className={`text-[12.5px] leading-[18px] ${mutedText}`}>
            Beres fokus nanti, Piko bantu pilah catatan ini jadi tugas besok atau arsip santai.
          </p>
        </div>
      </div>
    );
  }

  if (panelMode === 'settings') {
    const durationChips: Array<{ key: TimerPresetKey; label: string }> = [
      { key: '25m', label: '25m Fokus' },
      { key: '50m', label: '50m Deep' },
      { key: '35m', label: 'Custom 35m' },
    ];

    return (
      <div className={`${cardClass} flex h-full flex-col gap-5 p-5 sm:p-6`}>
        <div className="flex items-start justify-between gap-3 border-b border-[#2B4640]/40 pb-4">
          <div>
            <h2 className="text-[19px] font-bold leading-[25px]">Pengaturan Ruang Fokus</h2>
            <p className={`mt-1 text-[12.5px] ${mutedText}`}>
              Atur musik, durasi, atau ganti tugas tanpa keluar.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup Pengaturan Ruang Fokus"
            onClick={() => onPanelModeChange('overview')}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] text-[15px] font-semibold ${ghostBtn}`}
          >
            ×
          </button>
        </div>

        <div>
          <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#E5B35C]">
            1 · SUARA AMBIENT
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            {AMBIENT_PRESETS.map((preset) => {
              const selected = audioPrefs.preset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onUpdateAudioPrefs({ preset: preset.id })}
                  className={`flex items-center gap-2.5 rounded-[14px] border p-3 text-left transition-colors ${
                    selected
                      ? dark
                        ? 'border-[#E5B35C] bg-[#243E38]'
                        : 'border-[#356059] bg-[#E5F2EC]'
                      : dark
                        ? 'border-[#2B4640] bg-[#182B27] hover:bg-[#223B36]'
                        : 'border-[#DCE8E6] bg-[#F7FBF9] hover:bg-[#EEF6F2]'
                  }`}
                >
                  <span
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ${
                      dark ? 'bg-[#1D3530]' : 'bg-white'
                    }`}
                  >
                    <AmbientGlyph id={preset.id} dark={dark} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-bold">{preset.shortTitle}</p>
                    <p className={`truncate text-[11px] ${mutedText}`}>
                      {preset.settingsSubtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-col gap-3.5">
            <div>
              <div className="flex items-center justify-between text-[12.5px]">
                <span className={mutedText}>Volume Musik Ambient</span>
                <span className="font-uwind-mono font-semibold">{audioPrefs.ambientVolume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={audioPrefs.ambientVolume}
                onChange={(e) => onUpdateAudioPrefs({ ambientVolume: Number(e.target.value) })}
                className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#8EC29E]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[12.5px]">
                <span className={mutedText}>Bel Penanda Rehat</span>
                <span className="font-uwind-mono font-semibold">{audioPrefs.bellVolume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={audioPrefs.bellVolume}
                onChange={(e) => onUpdateAudioPrefs({ bellVolume: Number(e.target.value) })}
                className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#E5B35C]"
              />
            </div>

            <div className={`${innerCardClass} flex items-center justify-between gap-3 px-3.5 py-2.5`}>
              <span className="text-[12.5px] font-medium">
                Jeda musik otomatis saat masuk rehat
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={audioPrefs.autoPauseOnBreak}
                onClick={() =>
                  onUpdateAudioPrefs({ autoPauseOnBreak: !audioPrefs.autoPauseOnBreak })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  audioPrefs.autoPauseOnBreak
                    ? 'bg-[#84B597]'
                    : dark
                      ? 'bg-[#2C4742]'
                      : 'bg-[#CBDAD5]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                    audioPrefs.autoPauseOnBreak ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        <div>
          <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#E5B35C]">
            2 · DURASI SESI
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {durationChips.map((chip) => {
              const active = activePresetKey === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => onSelectSessionPreset(chip.key)}
                  className={`inline-flex h-10 items-center justify-center rounded-[12px] text-[12.5px] font-semibold transition-colors ${
                    active
                      ? dark
                        ? 'bg-[#8EC29E] text-[#142622]'
                        : 'bg-[#356059] text-white'
                      : dark
                        ? 'bg-[#182B27] text-[#B8D0C8] hover:bg-[#233C36]'
                        : 'border border-[#DCE8E6] bg-[#F7FBF9] text-[#234A42]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#E5B35C]">
            3 · GANTI TUGAS TANPA KELUAR
          </p>
          <div className="mt-2.5 flex max-h-[210px] flex-col gap-2 overflow-y-auto pr-1">
            {tasks.length === 0 ? (
              <p className={`text-[12.5px] ${mutedText}`}>
                Belum ada daftar tugas hari ini. Kamu tetap bisa menjalankan sesi fokus bebas.
              </p>
            ) : (
              tasks.map((task, idx) => {
                const isActive = task.id === activeTaskId;
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onSelectTask(task.id)}
                    className={`flex items-center justify-between gap-2.5 rounded-[14px] border p-3 text-left transition-colors ${
                      isActive
                        ? dark
                          ? 'border-[#8EC29E] bg-[#294942]'
                          : 'border-[#356059] bg-[#E5F2EC]'
                        : dark
                          ? 'border-[#2A443E] bg-[#182B27] hover:bg-[#223A35]'
                          : 'border-[#DCE8E6] bg-[#F7FBF9] hover:bg-[#EDF5F1]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] text-[12px] font-bold ${
                          isActive
                            ? 'bg-[#E5B35C] text-[#1E1608]'
                            : dark
                              ? 'bg-[#26413B] text-[#B2CEC7]'
                              : 'bg-white text-[#234A42]'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold">{task.title}</p>
                        <p className={`text-[11px] ${mutedText}`}>
                          {task.mental_load_label} · {task.estimated_minutes}m
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex h-7 shrink-0 items-center rounded-full px-3 text-[11px] font-semibold ${
                        isActive
                          ? dark
                            ? 'bg-[#8EC29E] text-[#142622]'
                            : 'bg-[#356059] text-white'
                          : dark
                            ? 'bg-[#26413B] text-[#DCEBE6]'
                            : 'bg-white text-[#234A42]'
                      }`}
                    >
                      {isActive ? 'Aktif' : 'Pilih'}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <section className={`${cardClass} p-5`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] ${
                dark ? 'bg-[#28453F] text-[#8EC29E]' : 'bg-[#E5F2EC] text-[#356059]'
              }`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 7H14M18 7H20M14 5V9M4 12H8M12 12H20M8 10V14M4 17H15M19 17H20M15 15V19"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <h2 className="text-[16px] font-bold">Suasana &amp; Musik</h2>
          </div>

          <button
            type="button"
            onClick={() => onPanelModeChange('settings')}
            className={`inline-flex h-8 items-center px-3 text-[12px] font-semibold ${ghostBtn}`}
          >
            Atur Semua
          </button>
        </div>

        <div className={`${innerCardClass} mt-4 flex items-center justify-between gap-3 p-3.5`}>
          <div className="flex min-w-0 items-center gap-3">
            <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-[#24413B]">
              <img src={stickerLofi} alt="" aria-hidden="true" className="h-9 w-9 object-contain" />
            </div>
            <div className="min-w-0">
              <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#E5B35C]">
                {audioPlaying && audioPrefs.preset !== 'silent' ? 'SEDANG DIPUTAR' : 'SUARA DIJEDA'}
              </p>
              <p className="truncate text-[14.5px] font-bold">{currentPreset.title}</p>
              <p className={`truncate text-[11.5px] ${mutedText}`}>{currentPreset.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            aria-label={audioPlaying ? 'Jeda suara ambient' : 'Putar suara ambient'}
            onClick={onToggleAudioPlay}
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-opacity hover:opacity-95 ${
              dark ? 'bg-[#8EC29E] text-[#142622]' : 'bg-[#356059] text-white'
            }`}
          >
            {audioPlaying && audioPrefs.preset !== 'silent' ? (
              <svg width="12" height="14" viewBox="0 0 12 14" fill="none" aria-hidden="true">
                <rect x="1" y="1" width="3.5" height="12" rx="1" fill="currentColor" />
                <rect x="7.5" y="1" width="3.5" height="12" rx="1" fill="currentColor" />
              </svg>
            ) : (
              <svg width="12" height="14" viewBox="0 0 12 14" fill="none" aria-hidden="true">
                <path d="M2 1.5L11 7L2 12.5V1.5Z" fill="currentColor" />
              </svg>
            )}
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          {AMBIENT_PRESETS.map((preset) => {
            const selected = audioPrefs.preset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onUpdateAudioPrefs({ preset: preset.id })}
                className={`flex h-11 items-center gap-2 rounded-[12px] border px-3 text-[12.5px] font-semibold transition-colors ${
                  selected
                    ? dark
                      ? 'border-[#E5B35C] bg-[#243E38] text-white'
                      : 'border-[#356059] bg-[#E5F2EC] text-[#111817]'
                    : dark
                      ? 'border-[#2A443E] bg-[#182B27] text-[#C4DBD4] hover:bg-[#223B36]'
                      : 'border-[#DCE8E6] bg-[#F7FBF9] text-[#234A42] hover:bg-[#EEF6F2]'
                }`}
              >
                <AmbientGlyph id={preset.id} dark={dark} />
                <span className="truncate">{preset.title}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between text-[12px]">
            <span className={mutedText}>Volume Ambient</span>
            <span className="font-uwind-mono font-semibold">{audioPrefs.ambientVolume}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={audioPrefs.ambientVolume}
            onChange={(e) => onUpdateAudioPrefs({ ambientVolume: Number(e.target.value) })}
            className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#E5B35C]"
          />
        </div>
      </section>

      <section className={`${cardClass} p-5`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] ${
                dark ? 'bg-[#28453F] text-[#8EC29E]' : 'bg-[#E5F2EC] text-[#356059]'
              }`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="5" y="3" width="14" height="18" rx="3" stroke="currentColor" strokeWidth="1.9" />
                <path d="M9 8H15M9 12H15M9 16H12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
            <h2 className="text-[16px] font-bold">Brain Dump</h2>
            <span
              className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 font-uwind-mono text-[11px] font-bold ${
                dark ? 'bg-[#2B4942] text-[#C6DDD6]' : 'bg-[#E5F2EC] text-[#234A42]'
              }`}
            >
              {notes.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onPanelModeChange('brain_dump')}
            className={`inline-flex h-8 items-center px-3 text-[12px] font-semibold ${ghostBtn}`}
          >
            Buka Panel
          </button>
        </div>

        <p className={`mt-2 text-[12.5px] leading-[18px] ${mutedText}`}>
          Catat pikiran yang lewat tanpa menjeda timer.
        </p>

        <form
          onSubmit={submitQuickNote}
          className={`${innerCardClass} mt-3 flex items-center gap-2 px-3 py-1.5`}
        >
          <input
            type="text"
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder="Ketik pikiran cepat..."
            className={`min-w-0 flex-1 bg-transparent py-1.5 text-[13px] focus:outline-none ${
              dark ? 'text-[#EDF4F2] placeholder:text-[#7E9B94]' : 'text-[#111817] placeholder:text-[#6B7D79]'
            }`}
          />
          <button
            type="submit"
            disabled={quickInput.trim().length === 0}
            className={`inline-flex h-8 shrink-0 items-center justify-center rounded-[9px] px-3.5 text-[12px] font-bold disabled:opacity-50 ${
              dark ? 'bg-[#8EC29E] text-[#142622]' : 'bg-[#356059] text-white'
            }`}
          >
            Simpan
          </button>
        </form>

        <div className="mt-3 flex flex-col gap-2.5">
          {notes.slice(0, 2).map((note) => (
            <div
              key={note.id}
              className={`rounded-[14px] border p-3 ${
                dark ? 'border-[#2D4A44] bg-[#25403A]' : 'border-[#DCE8E6] bg-[#F7FBF9]'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={`font-uwind-mono text-[10.5px] font-semibold ${mutedText}`}>
                  {note.timeLabel}
                </span>
                <span
                  className={`inline-flex h-5 items-center rounded-full px-2 text-[10.5px] font-semibold ${
                    dark ? 'bg-[#1A2F2B] text-[#C6DDD6]' : 'bg-[#E5F2EC] text-[#234A42]'
                  }`}
                >
                  {note.tag}
                </span>
              </div>
              <p className="mt-1.5 text-[13px] leading-[19px]">{note.text}</p>
            </div>
          ))}
        </div>

        <p className={`mt-3 text-[11.5px] ${mutedText}`}>
          Catatan otomatis masuk ke rekap Tutup Hari pukul {workEndLabel}.
        </p>
      </section>
    </div>
  );
}
