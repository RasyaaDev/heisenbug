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
    <div className="flex w-full flex-col gap-5">
      <section className="rounded-[18px] border border-[#DCEAE4] bg-[#EEF6F2] px-6 py-5">
        <h1 className="text-[22px] font-bold leading-[28px] text-[#111817]">Profil Praktik</h1>
        <p className="mt-1 text-[13px] text-[#4E605C]">
          Informasi ini tampil langsung pada direktori psikolog Uwind Care saat pengguna memilih teman ngobrol.
        </p>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_380px]">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-col gap-4 rounded-[18px] border border-[#E3ECEA] bg-white p-5 sm:p-6"
        >
          <div>
            <p className="text-[12.5px] font-semibold text-[#4B5B58]">Pilih Ilustrasi Profil</p>
            <div className="mt-2 flex flex-wrap gap-2.5">
              {AVATAR_CHOICES.map((url, idx) => {
                const active = avatarUrl === url;
                return (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setAvatarUrl(url)}
                    className={`flex h-14 w-14 items-center justify-center rounded-[14px] border p-1 transition-all ${
                      active
                        ? 'border-[#2F5952] bg-[#E8F3EE] ring-2 ring-[#2F5952]/25'
                        : 'border-[#DCE8E4] bg-[#F8FBFA] hover:border-[#9DB3AE]'
                    }`}
                  >
                    <img src={url} alt={`Avatar psikolog ${idx + 1}`} className="h-11 w-11 object-contain" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="psy-display-name" className="block text-[12.5px] font-medium text-[#4B5B58]">
                Nama Tampilan
              </label>
              <input
                id="psy-display-name"
                type="text"
                maxLength={120}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-[11px] border border-[#9DB3AE] bg-white px-3.5 text-[13.5px] text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
              />
            </div>

            <div>
              <label htmlFor="psy-sipp" className="block text-[12.5px] font-medium text-[#4B5B58]">
                Nomor SIPP
              </label>
              <input
                id="psy-sipp"
                type="text"
                maxLength={64}
                value={sippNumber}
                onChange={(e) => setSippNumber(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-[11px] border border-[#9DB3AE] bg-white px-3.5 font-uwind-mono text-[13px] text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="psy-full-title" className="block text-[12.5px] font-medium text-[#4B5B58]">
                Nama &amp; Gelar Lengkap
              </label>
              <input
                id="psy-full-title"
                type="text"
                maxLength={180}
                value={fullTitle}
                onChange={(e) => setFullTitle(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-[11px] border border-[#9DB3AE] bg-white px-3.5 text-[13.5px] text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
              />
            </div>

            <div>
              <label htmlFor="psy-category" className="block text-[12.5px] font-medium text-[#4B5B58]">
                Spesialisasi Utama
              </label>
              <select
                id="psy-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CareCategoryId)}
                className="mt-1.5 h-11 w-full rounded-[11px] border border-[#9DB3AE] bg-white px-3.5 text-[13.5px] text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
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
              <label htmlFor="psy-edu" className="block text-[12.5px] font-medium text-[#4B5B58]">
                Pendidikan Profesi
              </label>
              <input
                id="psy-edu"
                type="text"
                maxLength={200}
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-[11px] border border-[#9DB3AE] bg-white px-3.5 text-[13.5px] text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
              />
            </div>

            <div>
              <label htmlFor="psy-lang" className="block text-[12.5px] font-medium text-[#4B5B58]">
                Bahasa Konseling
              </label>
              <input
                id="psy-lang"
                type="text"
                maxLength={120}
                value={languages}
                onChange={(e) => setLanguages(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-[11px] border border-[#9DB3AE] bg-white px-3.5 text-[13.5px] text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
              />
            </div>
          </div>

          <div>
            <label htmlFor="psy-summary" className="block text-[12.5px] font-medium text-[#4B5B58]">
              Ringkasan Singkat (tampil di kartu direktori)
            </label>
            <textarea
              id="psy-summary"
              rows={2}
              maxLength={400}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="mt-1.5 w-full resize-none rounded-[11px] border border-[#9DB3AE] bg-white p-3 text-[13.5px] leading-[21px] text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
            />
          </div>

          <div>
            <label htmlFor="psy-approach" className="block text-[12.5px] font-medium text-[#4B5B58]">
              Pendekatan Terapi
            </label>
            <textarea
              id="psy-approach"
              rows={3}
              maxLength={1200}
              value={approach}
              onChange={(e) => setApproach(e.target.value)}
              className="mt-1.5 w-full resize-none rounded-[11px] border border-[#9DB3AE] bg-white p-3 text-[13.5px] leading-[21px] text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
            />
          </div>

          <div>
            <label htmlFor="psy-suitable" className="block text-[12.5px] font-medium text-[#4B5B58]">
              Cocok untuk klien yang... (1 baris per poin)
            </label>
            <textarea
              id="psy-suitable"
              rows={3}
              value={suitableText}
              onChange={(e) => setSuitableText(e.target.value)}
              className="mt-1.5 w-full resize-none rounded-[11px] border border-[#9DB3AE] bg-white p-3 text-[13.5px] leading-[21px] text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-[12px] border border-[#EABEB4] bg-[#FBECE8] px-4 py-2.5 text-[13px] font-medium text-[#7D3022]"
            >
              {errorMessage}
            </div>
          )}

          <div className="pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[#2F5952] px-6 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#244741] disabled:opacity-55"
            >
              {saving ? 'Menyimpan...' : 'Simpan Profil Praktik'}
            </button>
          </div>
        </form>

        <aside className="flex flex-col gap-3 rounded-[18px] border border-[#CFE2DB] bg-[#F7FAF9] p-5">
          <p className="font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#2F5952]">
            PRATINJAU KARTU DI CARE KLIEN
          </p>

          <article className="flex flex-col justify-between rounded-[18px] border border-[#E3ECEA] bg-white p-4 shadow-xs">
            <div>
              <div className="flex items-start gap-3.5">
                <div
                  style={{ backgroundColor: catMeta.avatarBg }}
                  className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-[14px]"
                >
                  <img src={avatarUrl} alt={displayName} className="h-12 w-12 object-contain" />
                </div>
                <div className="min-w-0">
                  <span
                    style={{ backgroundColor: catMeta.bg, color: catMeta.ink }}
                    className="inline-flex h-5 items-center rounded-[8px] px-2.5 text-[10.5px] font-bold"
                  >
                    {catMeta.tag}
                  </span>
                  <h2 className="mt-1 text-[15px] font-bold leading-[20px] text-[#111817]">
                    {displayName || 'Nama Psikolog'}
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-[#5E6E6B]">
                    {sippNumber || 'SIPP Terverifikasi'} · 50 mnt
                  </p>
                </div>
              </div>

              <p className="mt-3 text-[13px] leading-[19.5px] text-[#354643]">
                {summary || 'Ringkasan praktik akan tampil di sini.'}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#EDF3F1] pt-3">
              <div>
                <p className="text-[11px] text-[#6A7B77]">Bahasa</p>
                <p className="text-[12px] font-semibold text-[#111817]">{languages || 'Indonesia'}</p>
              </div>
              <span className="inline-flex h-8 items-center rounded-[10px] bg-[#2F5952] px-3.5 text-[12px] font-semibold text-white">
                Pilih Jadwal
              </span>
            </div>
          </article>

          <p className="text-[12px] leading-[18px] text-[#566562]">
            Pastikan nomor SIPP dan spesialisasi selalu sesuai agar klien mudah menemukan pendampingan yang tepat.
          </p>
        </aside>
      </div>
    </div>
  );
}
