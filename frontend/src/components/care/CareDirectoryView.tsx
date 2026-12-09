import { useMemo, useState } from 'react';
import {
  PSYCHOLOGIST_CATALOG,
  formatSlotShortDate,
  type CareCategoryId,
  type CareSessionFormat,
  type PsychologistProfile,
} from '../../utils/careStorage';
import { shiftIsoDate } from '../../utils/kalenderStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import { CareEmergencyStrip } from './CareEmergencyStrip';

interface CareDirectoryViewProps {
  firstName: string;
  todayIso: string;
  timezone: string;
  activeSessionCount: number;
  onOpenSessions: () => void;
  onSelectProfile: (psychologist: PsychologistProfile) => void;
  onSelectSchedule: (psychologist: PsychologistProfile) => void;
}

const pikoCareHero = '/care/mascots/piko-care-hero.png';

const CATEGORY_TABS: Array<{ id: CareCategoryId; label: string; dotColor: string }> = [
  { id: 'all', label: 'Semua (4)', dotColor: '#2F5952' },
  { id: 'stres_kerja', label: 'Stres Kerja', dotColor: '#2F5952' },
  { id: 'burnout', label: 'Burnout', dotColor: '#C28A2E' },
  { id: 'akademik', label: 'Akademik', dotColor: '#1B576C' },
  { id: 'cemas_tidur', label: 'Cemas & Tidur', dotColor: '#A84831' },
];

export function CareDirectoryView({
  firstName,
  todayIso,
  timezone,
  activeSessionCount,
  onOpenSessions,
  onSelectProfile,
  onSelectSchedule,
}: CareDirectoryViewProps) {
  const [query, setQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<'all' | CareSessionFormat>('all');
  const [timeframeFilter, setTimeframeFilter] = useState<'week' | 'nearest'>('week');
  const [activeCategory, setActiveCategory] = useState<CareCategoryId>('all');

  const tzLabel = getTimezoneShortLabel(timezone);

  const visiblePsychologists = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PSYCHOLOGIST_CATALOG.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (formatFilter !== 'all' && !item.formats.includes(formatFilter)) return false;
      if (q) {
        const hay = `${item.name} ${item.categoryTag} ${item.summary} ${item.approach}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeCategory, formatFilter, query]);

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col">
      <section
        className="relative overflow-hidden rounded-[24px] border border-[#D8E7E1] px-6 pb-14 pt-7 sm:px-9 sm:pb-16 sm:pt-8"
        style={{
          background: 'linear-gradient(120deg, #E8F4EE 0%, #EDF6F2 55%, #D5EAE2 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-12 h-[220px] w-[300px] rounded-full bg-[#B9DCD2] opacity-45 blur-[60px]"
        />

        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h1 className="text-[26px] font-bold leading-[1.2] tracking-[-0.02em] text-[#111817] sm:text-[32px]">
              Hai {firstName}, yuk cari <span className="text-[#2F5952]">teman ngobrol.</span>
            </h1>
            <p className="mt-2 text-[14px] text-[#4E605C]">
              Pilih spesialisasi yang pas sama ceritamu. Jurnal curhat tetap aman.
            </p>
          </div>

          <div className="flex items-start gap-4">
            <img
              src={pikoCareHero}
              alt="Piko menemani di Kanal Psikolog"
              className="hidden h-[118px] w-auto object-contain sm:block"
            />
            <button
              type="button"
              onClick={onOpenSessions}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-[11px] border border-[#D4E4DE] bg-white px-4 text-[13px] font-bold text-[#111817] shadow-xs transition-colors hover:bg-[#F7FAF9]"
            >
              Sesi Saya ({activeSessionCount})
            </button>
          </div>
        </div>
      </section>

      <div className="relative z-20 mx-auto -mt-7 flex w-full max-w-[900px] flex-wrap items-center gap-2 rounded-[18px] border border-[#DCE8E4] bg-white p-2 shadow-sm sm:flex-nowrap sm:rounded-full sm:px-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 px-2">
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            className="shrink-0 text-[#5E6E6B]"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
            <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari topik keluhan atau nama psikolog..."
            className="h-9 w-full bg-transparent text-[13.5px] text-[#111817] placeholder:text-[#7A8A87] focus:outline-none"
          />
        </div>

        <div className="hidden h-6 w-px bg-[#E5EEEC] sm:block" />

        <select
          aria-label="Filter format sesi"
          value={formatFilter}
          onChange={(e) => setFormatFilter(e.target.value as 'all' | CareSessionFormat)}
          className="h-9 rounded-[10px] bg-transparent px-2.5 text-[12.5px] font-semibold text-[#111817] focus:outline-none"
        >
          <option value="all">Semua Format</option>
          <option value="video">Video Call</option>
          <option value="chat">Chat Terstruktur</option>
        </select>

        <select
          aria-label="Filter waktu tersedia"
          value={timeframeFilter}
          onChange={(e) => setTimeframeFilter(e.target.value as 'week' | 'nearest')}
          className="h-9 rounded-[10px] bg-transparent px-2.5 text-[12.5px] font-semibold text-[#111817] focus:outline-none"
        >
          <option value="week">Pekan Ini</option>
          <option value="nearest">Slot Terdekat</option>
        </select>

        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[#2F5952] px-6 text-[13px] font-semibold text-white transition-colors hover:bg-[#244741]"
        >
          Cari
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {CATEGORY_TABS.map((tab) => {
          const active = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCategory(tab.id)}
              className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-[12.5px] font-semibold transition-colors ${
                active
                  ? 'border-[#2F5952] bg-[#2F5952] text-white'
                  : 'border-[#DCE8E4] bg-white text-[#223230] hover:bg-[#F5F9F8]'
              }`}
            >
              {tab.id !== 'all' && (
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: active ? '#F2D08B' : tab.dotColor }}
                />
              )}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {visiblePsychologists.length === 0 ? (
        <div className="mt-6 rounded-[20px] border border-dashed border-[#D4E4DE] bg-[#F8FBFA] px-6 py-12 text-center">
          <p className="text-[15px] font-bold text-[#111817]">
            Belum ada psikolog yang cocok dengan pencarianmu.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setFormatFilter('all');
              setActiveCategory('all');
            }}
            className="mt-3 inline-flex h-9 items-center rounded-[10px] bg-[#E5F2EC] px-4 text-[12.5px] font-semibold text-[#234A42]"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          {visiblePsychologists.map((psy) => {
            const nextDateIso = shiftIsoDate(todayIso, psy.defaultSlotOffsetDays);
            return (
              <article
                key={psy.id}
                className="flex flex-col justify-between rounded-[22px] border border-[#E3ECEA] bg-white p-5 transition-shadow hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start gap-4">
                    <div
                      style={{ backgroundColor: psy.avatarBg }}
                      className="flex h-[70px] w-[70px] shrink-0 items-center justify-center rounded-[18px]"
                    >
                      <img src={psy.avatar} alt={psy.name} className="h-14 w-14 object-contain" />
                    </div>
                    <div className="min-w-0">
                      <span
                        style={{ backgroundColor: psy.tagBg, color: psy.tagInk }}
                        className="inline-flex h-6 items-center rounded-full px-3 text-[11px] font-bold"
                      >
                        {psy.categoryTag}
                      </span>
                      <h2 className="mt-1.5 text-[16px] font-bold leading-[22px] text-[#111817]">
                        {psy.name}
                      </h2>
                      <p className="mt-0.5 text-[12px] text-[#5E6E6B]">{psy.metaLine}</p>
                    </div>
                  </div>

                  <p className="mt-4 text-[13.5px] leading-[21px] text-[#354643]">{psy.summary}</p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF3F1] pt-4">
                  <div>
                    <p className="text-[11px] text-[#6A7B77]">Slot terdekat</p>
                    <p className="font-uwind-mono text-[12.5px] font-bold text-[#111817]">
                      {formatSlotShortDate(nextDateIso)} · {psy.defaultSlotTime} {tzLabel}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectProfile(psy)}
                      className="inline-flex h-9 items-center justify-center rounded-[10px] px-3 text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F2F7F5]"
                    >
                      Lihat Profil
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSchedule(psy)}
                      className="inline-flex h-9 items-center justify-center rounded-[10px] bg-[#2F5952] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#244741]"
                    >
                      Pilih Jadwal
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <CareEmergencyStrip />
    </div>
  );
}
