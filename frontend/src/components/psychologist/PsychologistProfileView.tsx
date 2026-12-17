import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type {
  CareCategoryId,
  PsychologistProfileDto,
  UpdatePsychologistProfilePayload,
} from '../../types/api';
import {
  findFirstAvailableCareSlot,
  formatPracticeDaysSummary,
  formatSlotShortDate,
} from '../../utils/careStorage';
import { CARE_CATEGORY_META } from './psychologistHelpers';

interface PsychologistProfileViewProps {
  profile: PsychologistProfileDto;
  todayIso?: string;
  saving: boolean;
  onSave: (payload: UpdatePsychologistProfilePayload) => Promise<void>;
}

type FieldKey =
  | 'displayName'
  | 'sippNumber'
  | 'fullTitle'
  | 'education'
  | 'languages'
  | 'summary'
  | 'approach'
  | 'suitableItems';

type PreviewMode = 'card' | 'detail';

const AVATAR_CHOICES = [
  '/care/mascots/psikolog-1.png',
  '/care/mascots/psikolog-2.png',
  '/care/mascots/psikolog-3.png',
  '/care/mascots/psikolog-4.png',
] as const;

const CATEGORY_OPTIONS: Array<{ id: CareCategoryId; label: string; dotColor: string }> = [
  { id: 'stres_kerja', label: 'Stres Kerja', dotColor: '#2F5952' },
  { id: 'burnout', label: 'Burnout', dotColor: '#C28A2E' },
  { id: 'akademik', label: 'Akademik', dotColor: '#1B576C' },
  { id: 'cemas_tidur', label: 'Cemas & Tidur', dotColor: '#A84831' },
];

const FOCUS_RING_CLASS =
  'focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30';

const BASE_INPUT_CLASS =
  'mt-1.5 h-11 w-full rounded-[11px] border bg-white px-3.5 text-[13.5px] text-[#111817] placeholder:text-[#5E6E6B] transition-colors focus:border-[#2F5952] focus:outline-none focus:ring-2 focus:ring-[#356059]/25 focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30';

const BASE_TEXTAREA_CLASS =
  'mt-1.5 w-full resize-none rounded-[11px] border bg-white p-3.5 text-[13.5px] leading-[21px] text-[#111817] placeholder:text-[#5E6E6B] transition-colors focus:border-[#2F5952] focus:outline-none focus:ring-2 focus:ring-[#356059]/25 focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30';

function getFallbackTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getBorderClass(hasError: boolean): string {
  return hasError ? 'border-[#C85A44]' : 'border-[#9DB3AE]';
}

function toInitialSuitableItems(items: string[]): string[] {
  return items.length > 0 ? items.slice(0, 5) : [''];
}

function CheckMiniIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5.5 12.5L10 17L18.5 8"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PsychologistProfileView({
  profile,
  todayIso,
  saving,
  onSave,
}: PsychologistProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [fullTitle, setFullTitle] = useState(profile.full_title);
  const [sippNumber, setSippNumber] = useState(profile.sipp_number);
  const [category, setCategory] = useState<CareCategoryId>(profile.category);
  const [education, setEducation] = useState(profile.education);
  const [languages, setLanguages] = useState(profile.languages);
  const [summary, setSummary] = useState(profile.summary);
  const [approach, setApproach] = useState(profile.approach);
  const [suitableItems, setSuitableItems] = useState<string[]>(() =>
    toInitialSuitableItems(profile.suitable_for),
  );
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('card');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldKey, string>>>({});

  useEffect(() => {
    setDisplayName(profile.display_name);
    setFullTitle(profile.full_title);
    setSippNumber(profile.sipp_number);
    setCategory(profile.category);
    setEducation(profile.education);
    setLanguages(profile.languages);
    setSummary(profile.summary);
    setApproach(profile.approach);
    setSuitableItems(toInitialSuitableItems(profile.suitable_for));
    setAvatarUrl(profile.avatar_url);
    setErrorMessage(null);
    setFieldErrors({});
  }, [profile]);

  const resolvedTodayIso = useMemo(() => todayIso || getFallbackTodayIso(), [todayIso]);

  const catMeta = CARE_CATEGORY_META[category];
  const categoryDotColor =
    CATEGORY_OPTIONS.find((item) => item.id === category)?.dotColor ?? '#2F5952';

  const formatText = useMemo(() => {
    if (profile.formats.includes('video') && profile.formats.includes('chat')) {
      return 'Video & Chat';
    }
    if (profile.formats.includes('chat')) {
      return 'Chat Terstruktur';
    }
    return 'Video Call';
  }, [profile.formats]);

  const practiceDaysSummary = useMemo(
    () => formatPracticeDaysSummary(profile.availability.days),
    [profile.availability.days],
  );

  const firstSlot = useMemo(
    () =>
      findFirstAvailableCareSlot(
        resolvedTodayIso,
        profile.availability,
        profile.booked_slots,
      ),
    [resolvedTodayIso, profile.availability, profile.booked_slots],
  );

  const liveSuitablePoints = useMemo(
    () => suitableItems.map((item) => item.trim()).filter((item) => item.length > 0),
    [suitableItems],
  );

  const completenessPct = useMemo(() => {
    const checks = [
      displayName.trim().length >= 2,
      sippNumber.trim().length >= 4,
      (fullTitle.trim() || displayName.trim()).length >= 2,
      education.trim().length >= 2,
      languages.trim().length >= 2,
      summary.trim().length >= 10,
      approach.trim().length >= 10,
      liveSuitablePoints.some((point) => point.length >= 3 && point.length <= 180),
    ];
    const completed = checks.filter(Boolean).length;
    return Math.round((completed / checks.length) * 100);
  }, [
    displayName,
    sippNumber,
    fullTitle,
    education,
    languages,
    summary,
    approach,
    liveSuitablePoints,
  ]);

  const isDirty = useMemo(() => {
    const baselineSuitable = toInitialSuitableItems(profile.suitable_for);
    const suitableChanged =
      suitableItems.length !== baselineSuitable.length ||
      suitableItems.some((item, idx) => item !== baselineSuitable[idx]);

    return (
      displayName !== profile.display_name ||
      fullTitle !== profile.full_title ||
      sippNumber !== profile.sipp_number ||
      category !== profile.category ||
      education !== profile.education ||
      languages !== profile.languages ||
      summary !== profile.summary ||
      approach !== profile.approach ||
      suitableChanged ||
      avatarUrl !== profile.avatar_url
    );
  }, [
    displayName,
    fullTitle,
    sippNumber,
    category,
    education,
    languages,
    summary,
    approach,
    suitableItems,
    avatarUrl,
    profile,
  ]);

  function clearFieldError(key: FieldKey) {
    setErrorMessage(null);
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function handleSuitableChange(index: number, value: string) {
    setSuitableItems((prev) => prev.map((item, idx) => (idx === index ? value : item)));
    clearFieldError('suitableItems');
  }

  function handleAddSuitableItem() {
    if (suitableItems.length >= 5) return;
    setSuitableItems((prev) => [...prev, '']);
    clearFieldError('suitableItems');
  }

  function handleRemoveSuitableItem(index: number) {
    if (suitableItems.length <= 1) return;
    setSuitableItems((prev) => prev.filter((_, idx) => idx !== index));
    clearFieldError('suitableItems');
  }

  function handleReset() {
    setDisplayName(profile.display_name);
    setFullTitle(profile.full_title);
    setSippNumber(profile.sipp_number);
    setCategory(profile.category);
    setEducation(profile.education);
    setLanguages(profile.languages);
    setSummary(profile.summary);
    setApproach(profile.approach);
    setSuitableItems(toInitialSuitableItems(profile.suitable_for));
    setAvatarUrl(profile.avatar_url);
    setErrorMessage(null);
    setFieldErrors({});
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Partial<Record<FieldKey, string>> = {};

    const trimmedDisplay = displayName.trim();
    const trimmedSipp = sippNumber.trim();
    const trimmedFullTitle = fullTitle.trim();
    const trimmedEducation = education.trim();
    const trimmedLanguages = languages.trim();
    const trimmedSummary = summary.trim();
    const trimmedApproach = approach.trim();

    if (trimmedDisplay.length < 2) {
      nextErrors.displayName = 'Nama tampilan minimal 2 karakter.';
    }
    if (trimmedSipp.length < 4) {
      nextErrors.sippNumber = 'Nomor SIPP minimal 4 karakter.';
    }
    if (trimmedFullTitle.length > 0 && trimmedFullTitle.length < 2) {
      nextErrors.fullTitle = 'Nama & gelar lengkap minimal 2 karakter.';
    }
    if (trimmedEducation.length < 2) {
      nextErrors.education = 'Pendidikan profesi minimal 2 karakter.';
    }
    if (trimmedLanguages.length < 2) {
      nextErrors.languages = 'Bahasa konseling minimal 2 karakter.';
    }
    if (trimmedSummary.length < 10) {
      nextErrors.summary = 'Ringkasan singkat minimal 10 karakter.';
    }
    if (trimmedApproach.length < 10) {
      nextErrors.approach = 'Pendekatan terapi minimal 10 karakter.';
    }

    const nonEmptySuitable = suitableItems
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    const overLimitIdx = nonEmptySuitable.findIndex((item) => item.length > 180);
    const tooShortIdx = nonEmptySuitable.findIndex((item) => item.length < 3);

    if (nonEmptySuitable.length === 0) {
      nextErrors.suitableItems = 'Minimal 1 poin kecocokan klien wajib diisi.';
    } else if (overLimitIdx !== -1) {
      nextErrors.suitableItems = `Poin ke-${overLimitIdx + 1} melebihi batas 180 karakter.`;
    } else if (tooShortIdx !== -1) {
      nextErrors.suitableItems = `Poin ke-${tooShortIdx + 1} minimal 3 karakter.`;
    }

    const firstError = Object.values(nextErrors)[0];
    if (firstError) {
      setFieldErrors(nextErrors);
      setErrorMessage(firstError);
      return;
    }

    setFieldErrors({});
    setErrorMessage(null);

    await onSave({
      display_name: trimmedDisplay,
      full_title: trimmedFullTitle || trimmedDisplay,
      sipp_number: trimmedSipp,
      category,
      education: trimmedEducation,
      languages: trimmedLanguages,
      summary: trimmedSummary,
      approach: trimmedApproach,
      suitable_for: nonEmptySuitable.slice(0, 5),
      avatar_url: avatarUrl,
    });
  }

  return (
    <form noValidate onSubmit={(e) => void handleSubmit(e)} className="flex w-full flex-col gap-5">
      <section
        className="relative overflow-hidden rounded-[22px] border border-[#D8E7E1] px-5 py-5 sm:px-7 sm:py-6"
        style={{
          background: 'linear-gradient(120deg, #E8F4EE 0%, #EDF6F2 55%, #D5EAE2 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-12 h-[180px] w-[250px] rounded-full bg-[#B9DCD2] opacity-45 blur-[55px]"
        />

        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <h1 className="text-[20px] font-bold leading-[1.2] tracking-[-0.02em] text-[#111817] sm:text-[24px]">
              Profil publikmu di <span className="text-[#2F5952]">Uwind Care.</span>
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#CBE0D8] bg-white/85 px-3 font-uwind-mono text-[11.5px] font-bold text-[#234A42]">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M12 3L19 6V11.5C19 16 16 19.6 12 21C8 19.6 5 16 5 11.5V6L12 3Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M9 12L11 14L15 10"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>{sippNumber.trim() || 'SIPP belum diisi'}</span>
              </span>

              <span
                className={`inline-flex h-7 items-center rounded-full border px-3 font-uwind-mono text-[11.5px] font-bold ${
                  completenessPct === 100
                    ? 'border-[#CBE0D8] bg-[#E4F2EC] text-[#234A42]'
                    : 'border-[#E7CE97] bg-[#FBF2E0] text-[#7A5216]'
                }`}
              >
                Kelengkapan {completenessPct}%
              </span>
            </div>

            <p className="mt-2 max-w-[560px] text-[13.5px] leading-[1.5] text-[#4E605C]">
              Atur kredensial, spesialisasi, dan pendekatan terapi agar klien menemukan
              pendampingan yang pas.
            </p>
          </div>

          <img
            src="/care/mascots/piko-care-hero.webp"
            alt="Piko menemani profil publik Uwind Care"
            className="hidden h-[72px] w-auto shrink-0 object-contain sm:block"
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_370px] xl:items-start">
        <div className="space-y-5">
          <section className="rounded-[20px] border border-[#E3ECEA] bg-white p-5 sm:p-6">
            <div>
              <h2 className="text-[15.5px] font-bold text-[#111817]">
                Identitas, ilustrasi &amp; spesialisasi
              </h2>
              <p className="mt-0.5 text-[12.5px] leading-[18.5px] text-[#566562]">
                Tampilan utama dan kredensial yang langsung terlihat klien di direktori Care.
              </p>
            </div>

            <div className="mt-4 flex flex-col gap-4 rounded-[16px] border border-[#E3ECEA] bg-[#F8FBFA] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3.5">
                <div
                  style={{ backgroundColor: catMeta.avatarBg }}
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[18px] ring-2 ring-white shadow-xs"
                >
                  <img
                    src={avatarUrl}
                    alt={displayName.trim() || 'Ilustrasi aktif psikolog'}
                    className="h-[82%] w-[82%] object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[#566562]">Ilustrasi aktif</p>
                  <p className="mt-0.5 truncate text-[14.5px] font-bold text-[#111817]">
                    {displayName.trim() || 'Nama Psikolog'}
                  </p>
                  <span
                    style={{ backgroundColor: catMeta.bg, color: catMeta.ink }}
                    className="mt-1 inline-flex h-5 items-center rounded-full px-2.5 text-[10.5px] font-bold"
                  >
                    {catMeta.tag}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {AVATAR_CHOICES.map((url, idx) => {
                  const active = avatarUrl === url;
                  return (
                    <button
                      key={url}
                      type="button"
                      aria-label={`Pilih ilustrasi profil ${idx + 1}`}
                      aria-pressed={active}
                      onClick={() => setAvatarUrl(url)}
                      className={`relative flex h-14 w-14 items-center justify-center rounded-[14px] border p-1.5 transition-all ${FOCUS_RING_CLASS} ${
                        active
                          ? 'border-[#2F5952] bg-[#E8F3EE] ring-2 ring-[#356059]/25'
                          : 'border-[#DCE8E4] bg-white hover:border-[#9DB3AE] hover:bg-[#EFF5F1]'
                      }`}
                    >
                      <img
                        src={url}
                        alt={`Avatar psikolog ${idx + 1}`}
                        className="h-10 w-10 object-contain"
                      />
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute -right-1.5 -top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#2F5952] text-white ring-2 ring-white"
                        >
                          <CheckMiniIcon size={10} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              <span
                id="psy-category-label"
                className="block text-[12.5px] font-semibold text-[#354643]"
              >
                Spesialisasi utama
              </span>
              <div
                role="radiogroup"
                aria-labelledby="psy-category-label"
                className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
              >
                {CATEGORY_OPTIONS.map((option) => {
                  const active = category === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setCategory(option.id)}
                      className={`inline-flex min-h-[44px] h-11 items-center justify-center gap-2 rounded-[12px] border px-3 text-[12.5px] font-semibold transition-all ${FOCUS_RING_CLASS} ${
                        active
                          ? 'border-[#2F5952] bg-[#2F5952] text-white shadow-xs'
                          : 'border-[#DCE8E4] bg-white text-[#223230] hover:border-[#BFD5CD] hover:bg-[#F7FAF9]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="inline-block h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: active ? '#F2D08B' : option.dotColor }}
                      />
                      <span className="truncate">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="psy-display-name"
                  className="block text-[12.5px] font-semibold text-[#354643]"
                >
                  Nama tampilan
                </label>
                <input
                  id="psy-display-name"
                  type="text"
                  maxLength={120}
                  value={displayName}
                  aria-invalid={Boolean(fieldErrors.displayName)}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    clearFieldError('displayName');
                  }}
                  className={`${BASE_INPUT_CLASS} ${getBorderClass(Boolean(fieldErrors.displayName))}`}
                />
                {fieldErrors.displayName && (
                  <p className="mt-1 text-[12px] font-medium text-[#8E3522]">
                    {fieldErrors.displayName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="psy-sipp"
                  className="block text-[12.5px] font-semibold text-[#354643]"
                >
                  Nomor SIPP
                </label>
                <input
                  id="psy-sipp"
                  type="text"
                  maxLength={64}
                  value={sippNumber}
                  aria-invalid={Boolean(fieldErrors.sippNumber)}
                  onChange={(e) => {
                    setSippNumber(e.target.value);
                    clearFieldError('sippNumber');
                  }}
                  className={`${BASE_INPUT_CLASS} ${getBorderClass(Boolean(fieldErrors.sippNumber))} font-uwind-mono text-[13px]`}
                />
                {fieldErrors.sippNumber && (
                  <p className="mt-1 text-[12px] font-medium text-[#8E3522]">
                    {fieldErrors.sippNumber}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="psy-full-title"
                  className="block text-[12.5px] font-semibold text-[#354643]"
                >
                  Nama &amp; gelar lengkap
                </label>
                <input
                  id="psy-full-title"
                  type="text"
                  maxLength={180}
                  value={fullTitle}
                  aria-invalid={Boolean(fieldErrors.fullTitle)}
                  onChange={(e) => {
                    setFullTitle(e.target.value);
                    clearFieldError('fullTitle');
                  }}
                  className={`${BASE_INPUT_CLASS} ${getBorderClass(Boolean(fieldErrors.fullTitle))}`}
                />
                {fieldErrors.fullTitle && (
                  <p className="mt-1 text-[12px] font-medium text-[#8E3522]">
                    {fieldErrors.fullTitle}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="psy-lang"
                  className="block text-[12.5px] font-semibold text-[#354643]"
                >
                  Bahasa konseling
                </label>
                <input
                  id="psy-lang"
                  type="text"
                  maxLength={120}
                  value={languages}
                  aria-invalid={Boolean(fieldErrors.languages)}
                  onChange={(e) => {
                    setLanguages(e.target.value);
                    clearFieldError('languages');
                  }}
                  className={`${BASE_INPUT_CLASS} ${getBorderClass(Boolean(fieldErrors.languages))}`}
                />
                {fieldErrors.languages && (
                  <p className="mt-1 text-[12px] font-medium text-[#8E3522]">
                    {fieldErrors.languages}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="psy-edu"
                  className="block text-[12.5px] font-semibold text-[#354643]"
                >
                  Pendidikan profesi
                </label>
                <input
                  id="psy-edu"
                  type="text"
                  maxLength={200}
                  value={education}
                  aria-invalid={Boolean(fieldErrors.education)}
                  onChange={(e) => {
                    setEducation(e.target.value);
                    clearFieldError('education');
                  }}
                  className={`${BASE_INPUT_CLASS} ${getBorderClass(Boolean(fieldErrors.education))}`}
                />
                {fieldErrors.education && (
                  <p className="mt-1 text-[12px] font-medium text-[#8E3522]">
                    {fieldErrors.education}
                  </p>
                )}
              </div>
            </div>
          </section>

          <section className="space-y-4 rounded-[20px] border border-[#E3ECEA] bg-white p-5 sm:p-6">
            <div>
              <h2 className="text-[15.5px] font-bold text-[#111817]">
                Narasi &amp; pendekatan terapi
              </h2>
              <p className="mt-0.5 text-[12.5px] leading-[18.5px] text-[#566562]">
                Jelaskan fokus pendampingan dan metode konseling yang kamu gunakan bersama klien.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="psy-summary"
                  className="block text-[12.5px] font-semibold text-[#354643]"
                >
                  Ringkasan singkat (tampil di kartu direktori)
                </label>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-uwind-mono text-[11px] font-semibold ${
                    summary.length >= 360
                      ? 'bg-[#FBF2E0] text-[#7A5216]'
                      : 'bg-[#EFF5F1] text-[#234A42]'
                  }`}
                >
                  {summary.length}/400
                </span>
              </div>
              <textarea
                id="psy-summary"
                rows={2}
                maxLength={400}
                value={summary}
                aria-invalid={Boolean(fieldErrors.summary)}
                onChange={(e) => {
                  setSummary(e.target.value);
                  clearFieldError('summary');
                }}
                className={`${BASE_TEXTAREA_CLASS} ${getBorderClass(Boolean(fieldErrors.summary))}`}
              />
              {fieldErrors.summary && (
                <p className="mt-1 text-[12px] font-medium text-[#8E3522]">{fieldErrors.summary}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="psy-approach"
                  className="block text-[12.5px] font-semibold text-[#354643]"
                >
                  Pendekatan terapi
                </label>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-uwind-mono text-[11px] font-semibold ${
                    approach.length >= 1100
                      ? 'bg-[#FBF2E0] text-[#7A5216]'
                      : 'bg-[#EFF5F1] text-[#234A42]'
                  }`}
                >
                  {approach.length}/1200
                </span>
              </div>
              <textarea
                id="psy-approach"
                rows={4}
                maxLength={1200}
                value={approach}
                aria-invalid={Boolean(fieldErrors.approach)}
                onChange={(e) => {
                  setApproach(e.target.value);
                  clearFieldError('approach');
                }}
                className={`${BASE_TEXTAREA_CLASS} ${getBorderClass(Boolean(fieldErrors.approach))}`}
              />
              {fieldErrors.approach && (
                <p className="mt-1 text-[12px] font-medium text-[#8E3522]">
                  {fieldErrors.approach}
                </p>
              )}
            </div>
          </section>

          <section className="rounded-[20px] border border-[#E3ECEA] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-[15.5px] font-bold text-[#111817]">
                  Cocok untuk klien yang...
                </h2>
                <p className="mt-0.5 text-[12.5px] leading-[18.5px] text-[#566562]">
                  Susun hingga 5 poin situasi klien yang paling sesuai dengan pendampinganmu.
                </p>
              </div>
              <span className="inline-flex h-7 items-center rounded-full border border-[#CBE0D8] bg-[#EFF5F1] px-3 font-uwind-mono text-[11.5px] font-bold text-[#234A42]">
                {liveSuitablePoints.length}/5 poin
              </span>
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              {suitableItems.map((item, idx) => {
                const showCounter = item.length > 140;
                const overLimit = item.length > 180;
                return (
                  <div key={idx} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-2 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E8F3EE] text-[#2F5952]"
                    >
                      <CheckMiniIcon size={12} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        aria-label={`Poin kecocokan klien ${idx + 1}`}
                        maxLength={180}
                        placeholder="Contoh: Susah berhenti memikirkan pekerjaan setelah jam pulang."
                        value={item}
                        aria-invalid={Boolean(fieldErrors.suitableItems && (overLimit || item.trim().length < 3))}
                        onChange={(e) => handleSuitableChange(idx, e.target.value)}
                        className={`h-11 w-full rounded-[11px] border bg-white px-3.5 text-[13.5px] text-[#111817] placeholder:text-[#5E6E6B] transition-colors focus:border-[#2F5952] focus:outline-none focus:ring-2 focus:ring-[#356059]/25 focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 ${getBorderClass(
                          overLimit,
                        )}`}
                      />
                      {showCounter && (
                        <p
                          className={`mt-1 text-right font-uwind-mono text-[11px] ${
                            overLimit ? 'font-semibold text-[#8E3522]' : 'text-[#566562]'
                          }`}
                        >
                          {item.length}/180
                        </p>
                      )}
                    </div>

                    {suitableItems.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Hapus poin kecocokan ${idx + 1}`}
                        onClick={() => handleRemoveSuitableItem(idx)}
                        className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[11px] border border-[#DCE8E4] bg-white text-[18px] leading-none text-[#566562] transition-colors hover:border-[#E8BDB5] hover:bg-[#FBECE8] hover:text-[#8E3522] ${FOCUS_RING_CLASS}`}
                      >
                        &times;
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {fieldErrors.suitableItems && (
              <p className="mt-2.5 text-[12px] font-medium text-[#8E3522]">
                {fieldErrors.suitableItems}
              </p>
            )}

            {suitableItems.length < 5 && (
              <button
                type="button"
                onClick={handleAddSuitableItem}
                className={`mt-3.5 inline-flex min-h-[44px] h-10 items-center gap-2 rounded-[11px] border border-dashed border-[#B7D0C7] bg-[#F7FAF9] px-4 text-[12.5px] font-semibold text-[#234A42] transition-colors hover:border-[#2F5952] hover:bg-[#EFF5F1] ${FOCUS_RING_CLASS}`}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M12 5V19M5 12H19"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
                <span>Tambah poin kecocokan</span>
              </button>
            )}
          </section>
        </div>

        <aside className="space-y-4 rounded-[20px] border border-[#D8E7E1] bg-[#F7FAF9] p-5 xl:sticky xl:top-20">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14.5px] font-bold text-[#111817]">Pratinjau di Care klien</h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  profile.is_accepting_bookings
                    ? 'bg-[#E4F2EC] text-[#234A42]'
                    : 'bg-[#EFF5F1] text-[#566562]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    profile.is_accepting_bookings ? 'bg-[#2F5952]' : 'bg-[#8A9B97]'
                  }`}
                />
                <span>{profile.is_accepting_bookings ? 'Tampil di Care' : 'Dijeda'}</span>
              </span>
            </div>

            <div
              role="tablist"
              aria-label="Mode pratinjau profil Care"
              className="grid grid-cols-2 gap-1 rounded-[12px] border border-[#DCE8E4] bg-white p-1"
            >
              <button
                id="psy-preview-tab-card"
                type="button"
                role="tab"
                aria-selected={previewMode === 'card'}
                onClick={() => setPreviewMode('card')}
                className={`inline-flex h-9 items-center justify-center rounded-[9px] text-[12px] font-semibold transition-colors ${FOCUS_RING_CLASS} ${
                  previewMode === 'card'
                    ? 'bg-[#2F5952] text-white shadow-xs'
                    : 'text-[#4B5B58] hover:bg-[#EFF5F1] hover:text-[#111817]'
                }`}
              >
                Kartu Direktori
              </button>
              <button
                id="psy-preview-tab-detail"
                type="button"
                role="tab"
                aria-selected={previewMode === 'detail'}
                onClick={() => setPreviewMode('detail')}
                className={`inline-flex h-9 items-center justify-center rounded-[9px] text-[12px] font-semibold transition-colors ${FOCUS_RING_CLASS} ${
                  previewMode === 'detail'
                    ? 'bg-[#2F5952] text-white shadow-xs'
                    : 'text-[#4B5B58] hover:bg-[#EFF5F1] hover:text-[#111817]'
                }`}
              >
                Detail Profil
              </button>
            </div>
          </div>

          <div
            role="tabpanel"
            aria-labelledby={
              previewMode === 'card' ? 'psy-preview-tab-card' : 'psy-preview-tab-detail'
            }
          >
          {previewMode === 'card' ? (
            <article className="flex flex-col justify-between rounded-[18px] border border-[#E3ECEA] bg-white p-4 shadow-xs">
              <div>
                <div className="flex items-start gap-3.5">
                  <div
                    style={{ backgroundColor: catMeta.avatarBg }}
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[15px]"
                  >
                    <img
                      src={avatarUrl}
                      alt={displayName.trim() || 'Ilustrasi psikolog'}
                      className="h-[82%] w-[82%] object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <span
                      style={{ backgroundColor: catMeta.bg, color: catMeta.ink }}
                      className="inline-flex h-5 items-center gap-1.5 rounded-full px-2.5 text-[10.5px] font-bold"
                    >
                      <span
                        aria-hidden="true"
                        className="inline-block h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: categoryDotColor }}
                      />
                      <span>{catMeta.tag}</span>
                    </span>
                    <p className="mt-1 text-[15px] font-bold leading-[20px] text-[#111817]">
                      {displayName.trim() || 'Nama Psikolog'}
                    </p>
                    <p className="mt-0.5 text-[11.5px] leading-[16.5px] text-[#5E6E6B]">
                      {sippNumber.trim() || 'SIPP Terverifikasi'} · {formatText} · 50 mnt
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-[13px] leading-[19.5px] text-[#354643]">
                  {summary.trim() || 'Ringkasan praktik akan tampil di sini.'}
                </p>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#EDF3F1] pt-3">
                <div>
                  <p className="text-[11px] text-[#5E6E6B]">Slot terdekat</p>
                  <p className="font-uwind-mono text-[12.5px] font-bold text-[#111817]">
                    {firstSlot
                      ? `${formatSlotShortDate(firstSlot.isoDate)} · ${firstSlot.start}`
                      : 'Jadwal belum tersedia'}
                  </p>
                </div>

                <span className="inline-flex h-10 items-center justify-center rounded-[11px] bg-[#2F5952] px-3.5 text-[12.5px] font-semibold text-white">
                  Pilih &amp; Jadwalkan
                </span>
              </div>
            </article>
          ) : (
            <article className="space-y-3.5 rounded-[18px] border border-[#E3ECEA] bg-white p-4 shadow-xs">
              <div className="flex items-center gap-3.5">
                <div
                  style={{ backgroundColor: catMeta.avatarBg }}
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full ring-2 ring-[#EFF5F1]"
                >
                  <img
                    src={avatarUrl}
                    alt={displayName.trim() || 'Ilustrasi psikolog'}
                    className="h-[84%] w-[84%] object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <span
                    style={{ backgroundColor: catMeta.bg, color: catMeta.ink }}
                    className="inline-flex h-5 items-center gap-1.5 rounded-full px-2.5 text-[10.5px] font-bold"
                  >
                    <span
                      aria-hidden="true"
                      className="inline-block h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: categoryDotColor }}
                    />
                    <span>{catMeta.tag}</span>
                  </span>
                  <p className="mt-1 text-[14.5px] font-bold leading-[19px] text-[#111817]">
                    {fullTitle.trim() || displayName.trim() || 'Nama & Gelar Lengkap'}
                  </p>
                  <p className="mt-0.5 font-uwind-mono text-[11px] text-[#5E6E6B]">
                    {sippNumber.trim() || 'SIPP Terverifikasi'}
                  </p>
                </div>
              </div>

              <dl className="space-y-2 rounded-[12px] bg-[#F7FAF9] p-3 text-[12px] text-[#354643]">
                <div className="flex items-start gap-2">
                  <dt className="sr-only">Jadwal praktik</dt>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-[#2F5952]"
                  >
                    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
                    <path
                      d="M12 7V12L15 14"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                    />
                  </svg>
                  <dd className="font-semibold text-[#111817]">
                    {practiceDaysSummary} · {formatText} · 50 menit
                  </dd>
                </div>

                <div className="flex items-start gap-2">
                  <dt className="sr-only">Pendidikan profesi</dt>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-[#2F5952]"
                  >
                    <path
                      d="M12 4L3 9L12 14L21 9L12 4Z"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M6.5 11.5V16.3C6.5 17.7 9 19 12 19C15 19 17.5 17.7 17.5 16.3V11.5"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                    />
                  </svg>
                  <dd>{education.trim() || 'Pendidikan profesi belum diisi'}</dd>
                </div>

                <div className="flex items-start gap-2">
                  <dt className="sr-only">Bahasa konseling</dt>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-[#2F5952]"
                  >
                    <path
                      d="M4 5H20V16H8L4 19V5Z"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <dd>{languages.trim() || 'Indonesia'}</dd>
                </div>
              </dl>

              <div>
                <p className="text-[11.5px] font-bold uppercase tracking-[0.04em] text-[#566562]">
                  Pendekatan Terapi
                </p>
                <p className="mt-1 text-[12.5px] leading-[1.6] text-[#354643]">
                  {approach.trim() || 'Pendekatan terapi akan tampil di sini.'}
                </p>
              </div>

              <div className="border-t border-[#EDF3F1] pt-3">
                <p className="text-[12px] font-bold text-[#111817]">Cocok untuk klien yang...</p>
                {liveSuitablePoints.length > 0 ? (
                  <ul className="mt-2 space-y-1.5">
                    {liveSuitablePoints.slice(0, 5).map((point, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-[12.5px] leading-[18px] text-[#354643]"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#E8F3EE] text-[#2F5952]"
                        >
                          <CheckMiniIcon size={10} />
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1.5 text-[12px] text-[#566562]">
                    Tambahkan minimal satu poin kecocokan klien di kolom kiri.
                  </p>
                )}
              </div>
            </article>
          )}
          </div>

          <div className="space-y-3 rounded-[16px] border border-[#DCE8E4] bg-white p-4">
            {errorMessage && (
              <div
                role="alert"
                className="rounded-[11px] border border-[#F0D4CE] bg-[#FBECE8] px-3 py-2 text-[12.5px] font-medium text-[#8E3522]"
              >
                {errorMessage}
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-[#566562]">Status profil</span>
              {isDirty ? (
                <span className="inline-flex items-center rounded-full border border-[#E7CE97] bg-[#FBF2E0] px-2.5 py-0.5 text-[11px] font-semibold text-[#7A5216]">
                  Perubahan belum disimpan
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-[#E4F2EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#234A42]">
                  Tersimpan
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="submit"
                disabled={saving}
                className={`inline-flex min-h-[44px] h-11 w-full items-center justify-center rounded-[12px] bg-[#2F5952] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#234A42] disabled:opacity-55 ${FOCUS_RING_CLASS}`}
              >
                {saving ? 'Menyimpan...' : 'Simpan Profil Praktik'}
              </button>

              {isDirty && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleReset}
                  className={`inline-flex min-h-[44px] h-10 w-full items-center justify-center rounded-[11px] border border-[#D4E4DE] bg-white px-4 text-[13px] font-semibold text-[#234A42] transition-colors hover:bg-[#EFF5F1] disabled:opacity-55 ${FOCUS_RING_CLASS}`}
                >
                  Kembalikan
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>
    </form>
  );
}
