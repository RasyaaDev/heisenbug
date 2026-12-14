import { useEffect, useState, type FormEvent } from 'react';
import type {
  CareCategoryId,
  PsychologistProfileDto,
  UpdatePsychologistProfilePayload,
} from '../../types/api';
import { CARE_CATEGORY_META } from './psychologistHelpers';

interface PsychologistProfileViewProps {
  profile: PsychologistProfileDto;
  saving: boolean;
  onSave: (payload: UpdatePsychologistProfilePayload) => Promise<void>;
}

const AVATAR_CHOICES = [
  '/care/mascots/psikolog-1.png',
  '/care/mascots/psikolog-2.png',
  '/care/mascots/psikolog-3.png',
  '/care/mascots/psikolog-4.png',
];

const inputClassName =
  'mt-1.5 h-10 w-full rounded-[8px] border border-[#CBD5DF] bg-white px-3 text-[13.5px] text-[#0F1B26] focus:border-[#2A4B6C] focus:outline-none';
const textareaClassName =
  'mt-1.5 w-full resize-none rounded-[8px] border border-[#CBD5DF] bg-white p-3 text-[13.5px] leading-[21px] text-[#0F1B26] focus:border-[#2A4B6C] focus:outline-none';

export function PsychologistProfileView({
  profile,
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
  const [suitableText, setSuitableText] = useState(profile.suitable_for.join('\n'));
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile.display_name);
    setFullTitle(profile.full_title);
    setSippNumber(profile.sipp_number);
    setCategory(profile.category);
    setEducation(profile.education);
    setLanguages(profile.languages);
    setSummary(profile.summary);
    setApproach(profile.approach);
    setSuitableText(profile.suitable_for.join('\n'));
    setAvatarUrl(profile.avatar_url);
  }, [profile]);

  const catMeta = CARE_CATEGORY_META[category];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    if (displayName.trim().length < 2 || sippNumber.trim().length < 4) {
      setErrorMessage('Nama tampilan dan nomor SIPP wajib diisi dengan lengkap.');
      return;
    }
    if (summary.trim().length < 10 || approach.trim().length < 10) {
      setErrorMessage('Ringkasan dan pendekatan terapi minimal 10 karakter.');
      return;
    }
    const suitableList = suitableText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length >= 3)
      .slice(0, 5);

    await onSave({
      display_name: displayName.trim(),
      full_title: fullTitle.trim() || displayName.trim(),
      sipp_number: sippNumber.trim(),
      category,
      education: education.trim(),
      languages: languages.trim(),
      summary: summary.trim(),
      approach: approach.trim(),
      suitable_for:
        suitableList.length > 0
          ? suitableList
          : ['Butuh ruang aman untuk mengurai tekanan harian.'],
      avatar_url: avatarUrl,
    });
  }

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_340px]">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="divide-y divide-[#EDF1F5] overflow-hidden rounded-[20px] border border-[#E2E8EE] bg-white"
      >
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <h2 className="text-[15px] font-bold text-[#0F1B26]">Identitas &amp; kredensial</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="psy-display-name" className="block text-[12.5px] font-semibold text-[#3A4B5C]">
                Nama tampilan
              </label>
              <input
                id="psy-display-name"
                type="text"
                maxLength={120}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={inputClassName}
              />
            </div>

            <div>
              <label htmlFor="psy-sipp" className="block text-[12.5px] font-semibold text-[#3A4B5C]">
                Nomor SIPP
              </label>
              <input
                id="psy-sipp"
                type="text"
                maxLength={64}
                value={sippNumber}
                onChange={(e) => setSippNumber(e.target.value)}
                className={`${inputClassName} font-uwind-mono text-[13px]`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="psy-full-title" className="block text-[12.5px] font-semibold text-[#3A4B5C]">
                Nama &amp; gelar lengkap
              </label>
              <input
                id="psy-full-title"
                type="text"
                maxLength={180}
                value={fullTitle}
                onChange={(e) => setFullTitle(e.target.value)}
                className={inputClassName}
              />
            </div>

            <div>
              <label htmlFor="psy-category" className="block text-[12.5px] font-semibold text-[#3A4B5C]">
                Spesialisasi utama
              </label>
              <select
                id="psy-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CareCategoryId)}
                className={inputClassName}
              >
                <option value="stres_kerja">Stres Kerja</option>
                <option value="burnout">Burnout</option>
                <option value="akademik">Akademik</option>
                <option value="cemas_tidur">Cemas &amp; Tidur</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="psy-edu" className="block text-[12.5px] font-semibold text-[#3A4B5C]">
                Pendidikan profesi
              </label>
              <input
                id="psy-edu"
                type="text"
                maxLength={200}
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                className={inputClassName}
              />
            </div>

            <div>
              <label htmlFor="psy-lang" className="block text-[12.5px] font-semibold text-[#3A4B5C]">
                Bahasa konseling
              </label>
              <input
                id="psy-lang"
                type="text"
                maxLength={120}
                value={languages}
                onChange={(e) => setLanguages(e.target.value)}
                className={inputClassName}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <h2 className="text-[15px] font-bold text-[#0F1B26]">Deskripsi &amp; pendekatan</h2>

          <div>
            <label htmlFor="psy-summary" className="block text-[12.5px] font-semibold text-[#3A4B5C]">
              Ringkasan singkat (tampil di kartu direktori)
            </label>
            <textarea
              id="psy-summary"
              rows={2}
              maxLength={400}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className={textareaClassName}
            />
          </div>

          <div>
            <label htmlFor="psy-approach" className="block text-[12.5px] font-semibold text-[#3A4B5C]">
              Pendekatan terapi
            </label>
            <textarea
              id="psy-approach"
              rows={3}
              maxLength={1200}
              value={approach}
              onChange={(e) => setApproach(e.target.value)}
              className={textareaClassName}
            />
          </div>

          <div>
            <label htmlFor="psy-suitable" className="block text-[12.5px] font-semibold text-[#3A4B5C]">
              Cocok untuk klien yang... (1 baris per poin)
            </label>
            <textarea
              id="psy-suitable"
              rows={3}
              value={suitableText}
              onChange={(e) => setSuitableText(e.target.value)}
              className={textareaClassName}
            />
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <h2 className="text-[15px] font-bold text-[#0F1B26]">Ilustrasi di direktori Care</h2>
          <p className="mt-0.5 text-[12.5px] text-[#566778]">
            Hanya tampil pada kartu profil publik di menu Care klien.
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {AVATAR_CHOICES.map((url, idx) => {
              const active = avatarUrl === url;
              return (
                <button
                  key={url}
                  type="button"
                  aria-label={`Pilih ilustrasi profil ${idx + 1}`}
                  aria-pressed={active}
                  onClick={() => setAvatarUrl(url)}
                  className={`flex h-14 w-14 items-center justify-center rounded-[10px] border p-1 transition-all ${
                    active
                      ? 'border-[#2A4B6C] bg-[#EAF1F7] ring-2 ring-[#2A4B6C]/25'
                      : 'border-[#CBD5DF] bg-[#F8FAFC] hover:border-[#94A3B8]'
                  }`}
                >
                  <img src={url} alt={`Avatar psikolog ${idx + 1}`} className="h-11 w-11 object-contain" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3 bg-[#F9FBFD] px-5 py-4 sm:px-6">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-[8px] border border-[#E8BDB5] bg-[#FCECE9] px-3.5 py-2.5 text-[13px] font-medium text-[#8E2E20]"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center justify-center rounded-[8px] bg-[#2A4B6C] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#1F3954] disabled:opacity-55"
            >
              {saving ? 'Menyimpan...' : 'Simpan Profil Praktik'}
            </button>
          </div>
        </div>
      </form>

      <aside className="flex flex-col gap-3 rounded-[20px] border border-[#E2E8EE] bg-white p-5 lg:sticky lg:top-6">
        <h2 className="text-[14.5px] font-bold text-[#0F1B26]">Pratinjau di Care klien</h2>

        <article className="flex flex-col justify-between rounded-[14px] border border-[#E2E8EE] bg-[#F9FBFD] p-4">
          <div>
            <div className="flex items-start gap-3">
              <div
                style={{ backgroundColor: catMeta.avatarBg }}
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[12px]"
              >
                <img src={avatarUrl} alt={displayName} className="h-11 w-11 object-contain" />
              </div>
              <div className="min-w-0">
                <span
                  style={{ backgroundColor: catMeta.bg, color: catMeta.ink }}
                  className="inline-flex h-5 items-center rounded-[6px] px-2 text-[10.5px] font-bold"
                >
                  {catMeta.tag}
                </span>
                <p className="mt-1 truncate text-[14.5px] font-bold leading-[20px] text-[#111817]">
                  {displayName || 'Nama Psikolog'}
                </p>
                <p className="mt-0.5 font-uwind-mono text-[11px] text-[#5E6E6B]">
                  {sippNumber || 'SIPP Terverifikasi'} · 50 mnt
                </p>
              </div>
            </div>

            <p className="mt-3 text-[13px] leading-[19px] text-[#354643]">
              {summary || 'Ringkasan praktik akan tampil di sini.'}
            </p>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E6ECEA] pt-3">
            <div>
              <p className="text-[11px] text-[#566778]">Bahasa</p>
              <p className="text-[12px] font-semibold text-[#111817]">{languages || 'Indonesia'}</p>
            </div>
            <span className="inline-flex h-8 items-center rounded-[8px] bg-[#2F5952] px-3 text-[12px] font-semibold text-white">
              Pilih Jadwal
            </span>
          </div>
        </article>

        <p className="text-[12px] leading-[18px] text-[#566778]">
          Pastikan nomor SIPP dan spesialisasi selalu sesuai agar klien mudah menemukan pendampingan yang tepat.
        </p>
      </aside>
    </div>
  );
}
