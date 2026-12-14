import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { PlanHistoryItem } from '../../types/api';
import { getMentalLoadBadgeStyle } from '../../utils/dashboardUtils';
import {
  classifyHistoryMood,
  cleanCurhatSnippet,
  computePlanLoadScore,
  formatHistoryDateHeader,
  getLoadLevelLabel,
  type HistoryMoodId,
} from '../../utils/insightUtils';
import { hashLocalPin } from '../../utils/settingsStorage';

interface InsightHistoryViewProps {
  plans: PlanHistoryItem[];
  loading: boolean;
  timezone: string;
  todayIso: string;
  pinLocked: boolean;
  pinHash: string | null;
  onUnlockPin: () => void;
  onSwitchToWeekly: () => void;
}

type HistoryFilterId = 'all' | HistoryMoodId;

const MOOD_CARD_STYLES: Record<
  HistoryMoodId,
  {
    label: string;
    cardBg: string;
    cardBorder: string;
    metaInk: string;
  }
> = {
  semangat: {
    label: 'Lagi Semangat',
    cardBg: '#E8F3EE',
    cardBorder: '#D4E8DF',
    metaInk: '#234A42',
  },
  agak_capek: {
    label: 'Agak Capek',
    cardBg: '#FBF2DE',
    cardBorder: '#F1E2BE',
    metaInk: '#7A5216',
  },
  kepala_penuh: {
    label: 'Kepala Penuh',
    cardBg: '#FBECE8',
    cardBorder: '#F0D6CE',
    metaInk: '#8A3522',
  },
};

export function InsightHistoryView({
  plans,
  loading,
  timezone,
  todayIso,
  pinLocked,
  pinHash,
  onUnlockPin,
  onSwitchToWeekly,
}: InsightHistoryViewProps) {
  const [filter, setFilter] = useState<HistoryFilterId>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);

  const enriched = useMemo(
    () =>
      plans.map((plan) => ({
        plan,
        mood: classifyHistoryMood(plan),
        snippet: cleanCurhatSnippet(plan),
      })),
    [plans],
  );

  const counts = useMemo(() => {
    const result = { all: enriched.length, semangat: 0, agak_capek: 0, kepala_penuh: 0 };
    for (const item of enriched) {
      result[item.mood] += 1;
    }
    return result;
  }, [enriched]);

  const visibleItems = useMemo(() => {
    if (filter === 'all') return enriched;
    return enriched.filter((item) => item.mood === filter);
  }, [enriched, filter]);

  async function handlePinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pinHash || pinInput.trim().length < 4) {
      setPinError('Masukkan kode PIN lokalmu dulu ya.');
      return;
    }
    setCheckingPin(true);
    setPinError(null);
    try {
      const hashed = await hashLocalPin(pinInput.trim());
      if (hashed === pinHash) {
        setPinInput('');
        onUnlockPin();
      } else {
        setPinError('PIN belum cocok. Coba periksa kembali atau ubah di Pengaturan Privasi.');
      }
    } finally {
      setCheckingPin(false);
    }
  }

  const filterChips: Array<{ id: HistoryFilterId; label: string }> = [
    { id: 'all', label: `Semua (${counts.all})` },
    { id: 'semangat', label: `Lagi Semangat (${counts.semangat})` },
    { id: 'agak_capek', label: `Agak Capek (${counts.agak_capek})` },
    { id: 'kepala_penuh', label: `Kepala Penuh (${counts.kepala_penuh})` },
  ];

  return (
    <div className="flex w-full flex-col gap-4">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#E3ECEA] bg-white px-5 py-3.5">
        <h1 className="text-[18px] font-bold leading-[24px] tracking-[-0.01em] text-[#111817]">
          Riwayat Curhat &amp; Plan
        </h1>

        <div
          role="tablist"
          aria-label="Tampilan Insight"
          className="inline-flex h-10 items-center rounded-[12px] bg-[#EEF4F2] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected="false"
            onClick={onSwitchToWeekly}
            className="inline-flex h-8 items-center rounded-[9px] px-3.5 text-[12.5px] font-semibold text-[#566562] transition-colors hover:text-[#111817]"
          >
            Ringkasan Minggu
          </button>
          <button
            type="button"
            role="tab"
            aria-selected="true"
            className="inline-flex h-8 items-center rounded-[9px] bg-white px-3.5 text-[12.5px] font-semibold text-[#111817] shadow-xs"
          >
            Riwayat Curhat &amp; Plan
          </button>
        </div>

        <Link
          to="/dashboard?view=curhat"
          className="inline-flex h-10 items-center justify-center rounded-[12px] bg-[#F5DD82] px-4 text-[13px] font-bold text-[#111817] transition-colors hover:bg-[#EED26B]"
        >
          + Tulis Curhat Baru
        </Link>
      </section>

      <section className="rounded-[22px] border border-[#E3ECEA] bg-white p-5 sm:p-6">
        {pinLocked ? (
          <div className="mx-auto flex max-w-[400px] flex-col items-center py-10 text-center">
            <img
              src="/insight/mascots/piko-hero.webp"
              alt="Riwayat dikunci PIN"
              className="h-20 w-20 object-contain"
            />
            <h2 className="mt-4 text-[18px] font-bold text-[#111817]">
              Riwayat Curhat Dikunci PIN
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-[21px] text-[#566562]">
              Masukkan PIN privasi lokalmu untuk membuka daftar curhat dan rencana harian.
            </p>
            <form onSubmit={(e) => void handlePinSubmit(e)} className="mt-5 flex w-full flex-col gap-3">
              <label htmlFor="insight-history-pin" className="sr-only">
                Kode PIN Privasi
              </label>
              <input
                id="insight-history-pin"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/\D/g, ''));
                  setPinError(null);
                }}
                placeholder="Masukkan PIN (4–6 digit)"
                className="h-11 w-full rounded-[12px] border border-[#D4E2DF] px-4 text-center font-uwind-mono text-[16px] tracking-[0.28em] text-[#111817] placeholder:font-manrope placeholder:text-[13px] placeholder:tracking-normal placeholder:text-[#5C6E6A] focus:border-[#356059] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
              />
              {pinError && (
                <p role="alert" className="text-[12.5px] font-medium text-[#8E3522]">
                  {pinError}
                </p>
              )}
              <button
                type="submit"
                disabled={checkingPin}
                className="inline-flex h-11 w-full items-center justify-center rounded-[12px] bg-[#356059] text-[13.5px] font-semibold text-white transition-colors hover:bg-[#284C46] disabled:opacity-50"
              >
                {checkingPin ? 'Memeriksa PIN...' : 'Buka Riwayat'}
              </button>
            </form>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {filterChips.map((chip) => {
                const active = filter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setFilter(chip.id)}
                    className={`inline-flex h-9 items-center rounded-full px-4 text-[12.5px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#2E564F] text-white'
                        : 'bg-[#F3F7F6] text-[#4B5B58] hover:bg-[#E6F0ED]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-[#566562]">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#DCE8E6] border-t-[#356059]" />
                <p className="text-[13.5px]">Memuat riwayat curhat &amp; plan...</p>
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="mt-6 flex flex-col items-center rounded-[18px] border border-dashed border-[#D3E3DE] bg-[#F8FBFA] px-6 py-12 text-center">
                <img
                  src="/insight/mascots/mood-lega.png"
                  alt="Belum ada riwayat"
                  className="h-14 w-14 object-contain"
                />
                <h2 className="mt-3 text-[16px] font-bold text-[#111817]">
                  {counts.all === 0
                    ? 'Belum ada riwayat curhat & plan tersimpan'
                    : 'Belum ada catatan pada filter ini'}
                </h2>
                <p className="mt-1 max-w-[420px] text-[13.5px] leading-[21px] text-[#566562]">
                  {counts.all === 0
                    ? 'Mulai tulis curhat atau susun rencana harian di Dashboard supaya perjalanan ritmemu terekam rapi di sini.'
                    : 'Coba pilih filter Semua untuk melihat seluruh catatan yang sudah tersimpan.'}
                </p>
                {counts.all === 0 ? (
                  <Link
                    to="/dashboard?view=curhat"
                    className="mt-4 inline-flex h-10 items-center rounded-[12px] bg-[#356059] px-5 text-[13px] font-semibold text-white hover:bg-[#284C46]"
                  >
                    + Tulis Curhat Pertamamu
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => setFilter('all')}
                    className="mt-4 inline-flex h-10 items-center rounded-[12px] bg-[#E5F2EC] px-4 text-[13px] font-semibold text-[#234A42] hover:bg-[#D5EAE0]"
                  >
                    Tampilkan Semua
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-5 flex flex-col gap-3.5">
                {visibleItems.map(({ plan, mood, snippet }) => {
                  const style = MOOD_CARD_STYLES[mood];
                  const mainDone = plan.main_tasks.filter((t) => t.status === 'done').length;
                  const mainTotal = plan.main_tasks.length;
                  const sideDone = plan.side_tasks.filter((t) => t.status === 'done').length;
                  const sideTotal = plan.side_tasks.length;
                  const progressLabel =
                    mainTotal > 0
                      ? `${mainDone}/${mainTotal} Tugas Utama Selesai`
                      : sideTotal > 0
                        ? `${sideDone}/${sideTotal} Tugas Sampingan Selesai`
                        : 'Catatan Tersimpan';
                  const isExpanded = expandedId === plan.id;
                  const loadScore = computePlanLoadScore(plan);
                  const dateHeader = formatHistoryDateHeader(plan.plan_date, plan.created_at, timezone);

                  return (
                    <article
                      key={plan.id}
                      style={{
                        backgroundColor: style.cardBg,
                        borderColor: style.cardBorder,
                      }}
                      className="rounded-[18px] border px-5 py-4 transition-all"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          style={{ color: style.metaInk }}
                          className="font-uwind-mono text-[11px] font-bold uppercase tracking-[0.04em]"
                        >
                          {dateHeader}
                        </span>
                        <span
                          style={{ color: style.metaInk }}
                          className="text-[12px] font-bold"
                        >
                          {style.label} · {progressLabel}
                        </span>
                      </div>

                      <p className="mt-2.5 text-[14.5px] font-medium leading-[23px] text-[#111817]">
                        &ldquo;{snippet}&rdquo;
                      </p>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : plan.id)}
                          className="text-[13px] font-semibold text-[#234A42] hover:underline"
                        >
                          {isExpanded ? 'Tutup Detail Hari & Plan' : 'Lihat Detail Hari & Plan'}
                        </button>

                        {plan.plan_date === todayIso && (
                          <Link
                            to="/fokus"
                            className="inline-flex h-8 items-center rounded-[9px] bg-white/80 px-3 text-[12px] font-semibold text-[#234A42] hover:bg-white"
                          >
                            Buka di Menu Fokus →
                          </Link>
                        )}
                      </div>

                      {isExpanded && (
                        <div className="mt-4 rounded-[14px] border border-white/80 bg-white/85 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EEEC] pb-3">
                            <div>
                              <p className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#566562]">
                                RINGKASAN PIKO
                              </p>
                              <p className="mt-0.5 text-[13px] leading-[20px] text-[#111817]">
                                {plan.ai_summary || 'Plan harian tersimpan untuk tanggal ini.'}
                              </p>
                            </div>
                            <span className="inline-flex h-7 items-center rounded-full bg-[#EFF5F1] px-3 font-uwind-mono text-[11.5px] font-semibold text-[#234A42]">
                              Beban {loadScore}/5 · {getLoadLevelLabel(loadScore)}
                            </span>
                          </div>

                          <div className="mt-3 flex flex-col gap-2">
                            {plan.main_tasks.length === 0 && plan.side_tasks.length === 0 ? (
                              <p className="text-[12.5px] text-[#566562]">
                                Belum ada daftar tugas yang tersimpan pada catatan ini.
                              </p>
                            ) : (
                              <>
                                {plan.main_tasks.map((task, idx) => {
                                  const loadBadge = getMentalLoadBadgeStyle(task.mental_load);
                                  return (
                                    <div
                                      key={task.id}
                                      className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#E5EEEC] bg-white px-3 py-2"
                                    >
                                      <div className="flex min-w-0 items-center gap-2.5">
                                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] bg-[#2E564F] text-[11px] font-bold text-[#F2D08B]">
                                          #{idx + 1}
                                        </span>
                                        <span
                                          className={`text-[13px] font-semibold ${
                                            task.status === 'done'
                                              ? 'text-[#6A7B77] line-through'
                                              : 'text-[#111817]'
                                          }`}
                                        >
                                          {task.title}
                                        </span>
                                      </div>
                                      <div className="flex shrink-0 items-center gap-1.5">
                                        <span
                                          style={{
                                            backgroundColor: loadBadge.bg,
                                            color: loadBadge.color,
                                          }}
                                          className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                        >
                                          {task.mental_load_label}
                                        </span>
                                        <span className="rounded-full bg-[#F2F7F5] px-2.5 py-0.5 font-uwind-mono text-[11px] font-semibold text-[#234A42]">
                                          {task.estimated_minutes} mnt
                                        </span>
                                        <span
                                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                            task.status === 'done'
                                              ? 'bg-[#E5F2EC] text-[#234A42]'
                                              : 'bg-[#F3F6F5] text-[#566562]'
                                          }`}
                                        >
                                          {task.status === 'done' ? 'Selesai' : 'Aktif'}
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}

                                {plan.side_tasks.map((task) => (
                                  <div
                                    key={task.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#EDF3F1] bg-[#FAFDFC] px-3 py-1.5"
                                  >
                                    <div className="flex min-w-0 items-center gap-2">
                                      <span className="rounded-[6px] bg-[#EEF4F2] px-2 py-0.5 text-[10.5px] font-semibold text-[#566562]">
                                        Sampingan
                                      </span>
                                      <span
                                        className={`text-[12.5px] font-medium ${
                                          task.status === 'done'
                                            ? 'text-[#6A7B77] line-through'
                                            : 'text-[#111817]'
                                        }`}
                                      >
                                        {task.title}
                                      </span>
                                    </div>
                                    <span className="font-uwind-mono text-[11px] font-semibold text-[#4B5B58]">
                                      {task.estimated_minutes} mnt
                                    </span>
                                  </div>
                                ))}
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
