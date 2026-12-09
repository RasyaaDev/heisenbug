import { useState } from 'react';
import type { AppearancePrefs, AppThemeMode, TextScaleMode } from '../../utils/settingsStorage';
import { SettingsToggle } from './SettingsPrimitives';

interface SettingsAppearanceTabProps {
  prefs: AppearancePrefs;
  onApply: (next: AppearancePrefs) => void;
}

const TEXT_SCALE_OPTIONS: Array<{ value: TextScaleMode; label: string; hint: string }> = [
  { value: 'small', label: 'Kecil', hint: 'Ringkas (14px) untuk menampilkan lebih banyak informasi.' },
  { value: 'standard', label: 'Standar', hint: 'Standar (15px) nyaman dibaca di layar laptop dan desktop.' },
  { value: 'large', label: 'Besar', hint: 'Besar (16.5px) lebih lega dan ringan untuk mata.' },
];

export function SettingsAppearanceTab({ prefs, onApply }: SettingsAppearanceTabProps) {
  const [draft, setDraft] = useState<AppearancePrefs>(prefs);
  const [appliedNote, setAppliedNote] = useState(false);

  function patchDraft(patch: Partial<AppearancePrefs>) {
    setDraft((prev) => ({ ...prev, ...patch }));
    setAppliedNote(false);
  }

  function handleApply() {
    onApply(draft);
    setAppliedNote(true);
  }

  const activeScaleHint =
    TEXT_SCALE_OPTIONS.find((item) => item.value === draft.textScale)?.hint ??
    TEXT_SCALE_OPTIONS[1]!.hint;

  const themeCards: Array<{
    id: AppThemeMode;
    title: string;
    subtitle: string;
  }> = [
    { id: 'light', title: 'Terang', subtitle: 'Botanical Airy bersih' },
    { id: 'dark', title: 'Gelap', subtitle: 'Deep Pine-Slate malam' },
    { id: 'system', title: 'Ikuti Sistem', subtitle: 'Otomatis sesuai perangkat' },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto px-6 py-5 sm:px-7">
        <div>
          <p className="text-[14px] font-semibold text-[#111817]">Tema Tampilan Utama</p>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {themeCards.map((card) => {
              const selected = draft.theme === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => patchDraft({ theme: card.id })}
                  className={`flex flex-col rounded-[14px] p-2.5 text-left transition-all ${
                    selected
                      ? 'border-[1.8px] border-[#2F5952] bg-[#F7FBF9]'
                      : 'border border-[#E3ECE9] bg-white hover:border-[#9DB3AE]'
                  }`}
                >
                  {card.id === 'light' && (
                    <div className="flex h-[68px] w-full items-stretch gap-2 rounded-[10px] border border-[#EAF0EE] bg-[#F7FAF9] p-2">
                      <div className="w-5 rounded-[6px] bg-[#E5EEEC]" />
                      <div className="flex flex-1 flex-col gap-1.5">
                        <div className="flex gap-1.5">
                          <div className="h-5 flex-1 rounded-[5px] bg-[#3A6058]" />
                          <div className="h-5 w-7 rounded-[5px] bg-[#E5B35C]" />
                        </div>
                        <div className="h-2 w-4/5 rounded-full bg-[#DCE6E3]" />
                        <div className="h-2 w-3/5 rounded-full bg-[#E5EEEC]" />
                      </div>
                    </div>
                  )}

                  {card.id === 'dark' && (
                    <div className="flex h-[68px] w-full items-stretch gap-2 rounded-[10px] bg-[#101C1A] p-2">
                      <div className="w-5 rounded-[6px] bg-[#1F3430]" />
                      <div className="flex flex-1 flex-col gap-1.5">
                        <div className="flex gap-1.5">
                          <div className="h-5 flex-1 rounded-[5px] bg-[#243E39]" />
                          <div className="h-5 w-7 rounded-[5px] bg-[#7BC49E]" />
                        </div>
                        <div className="h-2 w-4/5 rounded-full bg-[#243B37]" />
                        <div className="h-2 w-3/5 rounded-full bg-[#1D302D]" />
                      </div>
                    </div>
                  )}

                  {card.id === 'system' && (
                    <div className="flex h-[68px] w-full items-stretch gap-1.5 rounded-[10px] bg-[#EBF3F0] p-2">
                      <div className="flex-1 rounded-[6px] bg-white" />
                      <div className="flex-1 rounded-[6px] bg-[#101817]" />
                    </div>
                  )}

                  <div className="mt-2.5 flex items-center justify-between gap-2 px-0.5">
                    <div>
                      <p className="text-[13.5px] font-semibold text-[#111817]">{card.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#566562]">{card.subtitle}</p>
                    </div>
                    {selected && (
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2F5952] text-white">
                        <svg width="11" height="9" viewBox="0 0 11 9" fill="none" aria-hidden="true">
                          <path
                            d="M1.2 4.6L4 7.3L9.8 1.5"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-4 rounded-[14px] bg-[#162C29] px-5 py-4">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-white">
              Layar Mode Fokus: Deep Botanical Sanctuary
            </p>
            <p className="mt-0.5 text-[12px] leading-[18px] text-[#A8C0BA]">
              Mode gelap matte minim silau. Bisa diganti ke Putih Terang langsung dari topbar Fokus.
            </p>
          </div>
          <SettingsToggle
            checked={draft.focusSanctuaryDark}
            onChange={(val) => patchDraft({ focusSanctuaryDark: val })}
            ariaLabel="Layar Mode Fokus Deep Botanical Sanctuary"
            tone="sanctuary"
          />
        </div>

        <div className="my-5 h-px bg-[#EAF0EE]" />

        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-[#111817]">
              Kurangi Gerakan &amp; Animasi
            </p>
            <p className="mt-0.5 text-[12.5px] text-[#566562]">
              Matikan transisi bergerak untuk tampilan yang sepenuhnya tenang dan statis.
            </p>
          </div>
          <SettingsToggle
            checked={draft.reduceMotion}
            onChange={(val) => patchDraft({ reduceMotion: val })}
            ariaLabel="Kurangi Gerakan dan Animasi"
          />
        </div>

        <div className="my-5 h-px bg-[#EAF0EE]" />

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-[#111817]">Ukuran Teks Antarmuka</p>
            <p className="mt-0.5 text-[12.5px] text-[#566562]">{activeScaleHint}</p>
          </div>

          <div
            role="radiogroup"
            aria-label="Ukuran teks antarmuka"
            className="inline-flex h-10 shrink-0 items-center rounded-[10px] bg-[#F2F7F5] p-1"
          >
            {TEXT_SCALE_OPTIONS.map((opt) => {
              const active = draft.textScale === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => patchDraft({ textScale: opt.value })}
                  className={`inline-flex h-8 min-w-[66px] items-center justify-center rounded-[8px] px-3 text-[12.5px] font-semibold transition-colors ${
                    active
                      ? 'bg-white text-[#111817] shadow-sm'
                      : 'text-[#566562] hover:text-[#111817]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {appliedNote && (
          <div
            role="status"
            className="mt-4 rounded-[12px] border border-[#CBE0D8] bg-[#EFF5F1] px-3.5 py-2.5 text-[12.5px] font-medium text-[#234A42]"
          >
            Pengaturan tampilan berhasil diterapkan.
          </div>
        )}
      </div>

      <div className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-t border-[#EAF0EE] bg-white px-6 sm:px-7">
        <p className="text-[12.5px] text-[#566562]">Tema diterapkan langsung pada sesi aktif.</p>
        <button
          type="button"
          onClick={handleApply}
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-[10px] bg-[#2F5952] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#244741]"
        >
          Terapkan Tema
        </button>
      </div>
    </div>
  );
}
