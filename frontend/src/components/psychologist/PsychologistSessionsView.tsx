import { useEffect, useMemo, useState } from 'react';
import type {
  CareBookingPsychologistDto,
  UpdatePsychologistBookingPayload,
} from '../../types/api';
import { formatCareFullDate, formatSlotShortDate } from '../../utils/careStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import { getBookingStatusStyle, getLoadBarColor } from './psychologistHelpers';

export type BookingFilter = 'all' | 'pending' | 'confirmed' | 'completed' | 'closed';

export interface SessionFilterHint {
  filter: BookingFilter;
  nonce: number;
}

interface PsychologistSessionsViewProps {
  bookings: CareBookingPsychologistDto[];
  timezone: string;
  initialSelectedId: string | null;
  filterHint?: SessionFilterHint | null;
  mutatingId: string | null;
  onUpdateBooking: (bookingId: string, payload: UpdatePsychologistBookingPayload) => Promise<void>;
}

export function PsychologistSessionsView({
  bookings,
  timezone,
  initialSelectedId,
  filterHint,
  mutatingId,
  onUpdateBooking,
}: PsychologistSessionsViewProps) {
  const tzLabel = getTimezoneShortLabel(timezone);
  const [filter, setFilter] = useState<BookingFilter>(filterHint?.filter ?? 'all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId ?? bookings[0]?.id ?? null,
  );

  const [meetingLinkDraft, setMeetingLinkDraft] = useState('');
  const [responseNoteDraft, setResponseNoteDraft] = useState('');
  const [clinicalNotesDraft, setClinicalNotesDraft] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmDeclineId, setConfirmDeclineId] = useState<string | null>(null);

  useEffect(() => {
    if (filterHint) {
      setFilter(filterHint.filter);
    }
  }, [filterHint]);

  useEffect(() => {
    if (!confirmDeclineId) return;
    const t = window.setTimeout(() => setConfirmDeclineId(null), 4000);
    return () => window.clearTimeout(t);
  }, [confirmDeclineId]);

  function normalizeMeetingUrl(raw: string): string | null {
    const cleaned = raw.trim();
    if (!cleaned) return null;
    return /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  }

  useEffect(() => {
    if (initialSelectedId && bookings.some((b) => b.id === initialSelectedId)) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId, bookings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter((b) => {
      if (filter === 'pending' && b.status !== 'pending') return false;
      if (filter === 'confirmed' && b.status !== 'confirmed') return false;
      if (filter === 'completed' && b.status !== 'completed') return false;
      if (filter === 'closed' && b.status !== 'declined' && b.status !== 'cancelled') return false;
      if (q) {
        const hay = `${b.client_name} ${b.ref_code} ${b.client_note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, filter, query]);

  const selectedBooking = useMemo(
    () =>
      filtered.find((b) => b.id === selectedId) ??
      bookings.find((b) => b.id === selectedId) ??
      filtered[0] ??
      null,
    [bookings, filtered, selectedId],
  );

  useEffect(() => {
    if (!selectedBooking) return;
    const defaultSlug = selectedBooking.ref_code.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
    setMeetingLinkDraft(
      selectedBooking.meeting_link ?? `https://meet.uwind.app/care/${defaultSlug}`,
    );
    setResponseNoteDraft(selectedBooking.psychologist_response_note);
    setClinicalNotesDraft(selectedBooking.clinical_notes);
    setCopiedLink(false);
  }, [selectedBooking?.id, selectedBooking?.updated_at]);

  const counts = {
    all: bookings.length,
    pending: bookings.filter((b) => b.status === 'pending').length,
    confirmed: bookings.filter((b) => b.status === 'confirmed').length,
    completed: bookings.filter((b) => b.status === 'completed').length,
    closed: bookings.filter((b) => b.status === 'declined' || b.status === 'cancelled').length,
  };

  const tabs: Array<{ id: BookingFilter; label: string; count: number }> = [
    { id: 'all', label: 'Semua', count: counts.all },
    { id: 'pending', label: 'Menunggu', count: counts.pending },
    { id: 'confirmed', label: 'Terkonfirmasi', count: counts.confirmed },
    { id: 'completed', label: 'Selesai', count: counts.completed },
    { id: 'closed', label: 'Ditolak/Batal', count: counts.closed },
  ];

  async function handleCopyLink(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      return;
    }
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Filter status sesi"
          className="inline-flex flex-wrap items-center gap-1 rounded-[10px] border border-[#E2E8EE] bg-white p-1"
        >
          {tabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`inline-flex h-8 min-h-[44px] items-center gap-1.5 rounded-[7px] px-3 text-[12.5px] font-semibold transition-colors sm:min-h-0 ${
                  active
                    ? 'bg-[#2A4B6C] text-white'
                    : 'text-[#566778] hover:bg-[#F1F5F8] hover:text-[#0F1B26]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-uwind-mono text-[11px] ${
                    active ? 'text-[#DCE6F0]' : 'text-[#566778]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-[250px]">
          <input
            type="search"
            aria-label="Cari klien atau kode booking Care"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari klien atau #UW-CARE..."
            className="h-10 w-full rounded-[8px] border border-[#CBD5DF] bg-white px-3.5 text-[13px] text-[#0F1B26] placeholder:text-[#566778] focus:border-[#2A4B6C] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 items-stretch overflow-hidden rounded-[20px] border border-[#E2E8EE] bg-white lg:grid-cols-[320px_minmax(0,1fr)] lg:divide-x lg:divide-[#E2E8EE]">
        <div className="flex flex-col divide-y divide-[#EDF1F5] border-b border-[#E2E8EE] lg:border-b-0">
          {filtered.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-[13.5px] font-semibold text-[#0F1B26]">Tidak ada sesi ditemukan</p>
              <p className="mt-1 text-[12.5px] text-[#566778]">
                Ubah filter status atau kata kunci pencarian untuk melihat sesi lain.
              </p>
            </div>
          ) : (
            filtered.map((item) => {
              const active = selectedBooking?.id === item.id;
              const statusStyle = getBookingStatusStyle(item.status);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`flex w-full flex-col px-4 py-3.5 text-left transition-colors ${
                    active ? 'bg-[#EAF1F7]/80' : 'bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      style={{ backgroundColor: statusStyle.bg, color: statusStyle.ink }}
                      className="inline-flex h-5 items-center gap-1.5 rounded-[6px] px-2 text-[11px] font-semibold"
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: statusStyle.dot }}
                        className="h-1.5 w-1.5 rounded-full"
                      />
                      {statusStyle.shortLabel}
                    </span>
                    <span className="font-uwind-mono text-[11px] font-medium text-[#566778]">
                      {item.ref_code}
                    </span>
                  </div>

                  <p
                    className={`mt-2 truncate text-[14px] font-bold ${
                      active ? 'text-[#1E3A56]' : 'text-[#0F1B26]'
                    }`}
                  >
                    {item.client_name}
                  </p>
                  <p className="mt-0.5 font-uwind-mono text-[12px] font-semibold text-[#2A4B6C]">
                    {formatSlotShortDate(item.session_date)} · {item.time_start} {tzLabel} ·{' '}
                    {item.format === 'video' ? 'Video' : 'Chat'}
                  </p>
                </button>
              );
            })
          )}
        </div>

        {selectedBooking ? (
          <section className="flex flex-col divide-y divide-[#EDF1F5]">
            <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-5 sm:px-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const style = getBookingStatusStyle(selectedBooking.status);
                    return (
                      <span
                        style={{ backgroundColor: style.bg, color: style.ink }}
                        className="inline-flex h-6 items-center gap-1.5 rounded-[6px] px-2.5 text-[11.5px] font-semibold"
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: style.dot }}
                          className="h-1.5 w-1.5 rounded-full"
                        />
                        {style.label}
                      </span>
                    );
                  })()}
                  <span className="font-uwind-mono text-[12px] font-medium text-[#566778]">
                    {selectedBooking.ref_code}
                  </span>
                </div>
                <h2 className="mt-2 text-[19px] font-bold text-[#0F1B26]">
                  {selectedBooking.client_name}
                </h2>
                <p className="mt-0.5 text-[13px] text-[#566778]">
                  {selectedBooking.client_email} ·{' '}
                  <span className="font-semibold text-[#0F1B26]">
                    {formatCareFullDate(selectedBooking.session_date)}
                  </span>{' '}
                  ·{' '}
                  <span className="font-uwind-mono font-semibold text-[#2A4B6C]">
                    {selectedBooking.time_start} - {selectedBooking.time_end} {tzLabel}
                  </span>
                </p>
              </div>

              <span className="inline-flex h-8 items-center rounded-[8px] bg-[#EAF1F7] px-3 text-[12px] font-semibold text-[#1E3A56]">
                {selectedBooking.format === 'video'
                  ? 'Video Call · 50 mnt'
                  : 'Chat Terstruktur · 50 mnt'}
              </span>
            </div>

            <div className="bg-[#F9FBFD] px-5 py-4 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[13px] font-bold text-[#0F1B26]">
                  Konteks beban mental 7 hari
                </h3>
                <span className="text-[11.5px] font-medium text-[#566778]">
                  {selectedBooking.share_weekly_load
                    ? 'Izin skor aktif · Jurnal curhat tetap privat'
                    : 'Privasi penuh · Skor & jurnal terisolasi'}
                </span>
              </div>

              {selectedBooking.share_weekly_load &&
              selectedBooking.shared_load_snapshot &&
              selectedBooking.shared_load_snapshot.points.length > 0 ? (
                <div className="mt-3 rounded-[10px] border border-[#E2E8EE] bg-white p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                    <span className="font-semibold text-[#0F1B26]">
                      Rata-rata beban:{' '}
                      <span className="font-uwind-mono text-[#2A4B6C]">
                        {selectedBooking.shared_load_snapshot.average_load} / 5
                      </span>
                    </span>
                    {selectedBooking.shared_load_snapshot.peak_day && (
                      <span className="font-medium text-[#7A4E10]">
                        Puncak: {selectedBooking.shared_load_snapshot.peak_day} (
                        <span className="font-uwind-mono">
                          {selectedBooking.shared_load_snapshot.peak_load}/5
                        </span>
                        )
                      </span>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-7">
                    {selectedBooking.shared_load_snapshot.points.map((pt) => (
                      <div key={pt.date} className="flex flex-col items-center gap-1">
                        <div className="flex h-12 w-full items-end justify-center rounded-[6px] bg-[#F1F5F8] p-1">
                          <div
                            style={{
                              height: `${Math.max(20, (pt.load_level / 5) * 100)}%`,
                              backgroundColor: getLoadBarColor(pt.load_level),
                            }}
                            className="w-4 rounded-[3px]"
                          />
                        </div>
                        <span className="font-uwind-mono text-[10.5px] font-bold text-[#0F1B26]">
                          {pt.load_level}/5
                        </span>
                        <span className="text-[10.5px] text-[#566778]">{pt.day_label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-1.5 text-[12.5px] text-[#566778]">
                  Klien memilih untuk tidak membagikan skor beban 7 hari pada sesi ini.
                </p>
              )}
            </div>

            <div className="px-5 py-4 sm:px-6">
              <h3 className="text-[12.5px] font-semibold text-[#3A4B5C]">Catatan awal klien</h3>
              <p className="mt-2 rounded-[8px] bg-[#F6F8FA] px-3.5 py-2.5 text-[13.5px] leading-[21px] text-[#0F1B26]">
                {selectedBooking.client_note
                  ? selectedBooking.client_note
                  : 'Klien mengosongkan catatan awal dan memilih bercerita langsung saat sesi dimulai.'}
              </p>
            </div>

            {(selectedBooking.status === 'pending' || selectedBooking.status === 'confirmed') && (
              <div className="grid grid-cols-1 gap-4 px-5 py-4 sm:grid-cols-2 sm:px-6">
                <div>
                  <label
                    htmlFor="psy-meeting-link"
                    className="block text-[12.5px] font-semibold text-[#0F1B26]"
                  >
                    Tautan ruang sesi privat
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      id="psy-meeting-link"
                      type="url"
                      value={meetingLinkDraft}
                      onChange={(e) => setMeetingLinkDraft(e.target.value)}
                      placeholder="https://meet.uwind.app/care/..."
                      className="h-10 min-w-0 flex-1 rounded-[8px] border border-[#CBD5DF] bg-white px-3 font-uwind-mono text-[12.5px] text-[#0F1B26] focus:border-[#2A4B6C] focus:outline-none"
                    />
                    {selectedBooking.meeting_link && (
                      <button
                        type="button"
                        onClick={() => void handleCopyLink(selectedBooking.meeting_link!)}
                        className="inline-flex h-10 shrink-0 items-center rounded-[8px] border border-[#CBD5DF] bg-white px-3 text-[12.5px] font-semibold text-[#3A4B5C] transition-colors hover:bg-[#F1F5F8]"
                      >
                        {copiedLink ? 'Tersalin' : 'Salin'}
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="psy-response-note"
                    className="block text-[12.5px] font-semibold text-[#0F1B26]"
                  >
                    Pesan untuk klien
                  </label>
                  <input
                    id="psy-response-note"
                    type="text"
                    maxLength={500}
                    value={responseNoteDraft}
                    onChange={(e) => setResponseNoteDraft(e.target.value)}
                    placeholder="Contoh: Kamera boleh dimatikan di awal sesi."
                    className="mt-1.5 h-10 w-full rounded-[8px] border border-[#CBD5DF] bg-white px-3 text-[13px] text-[#0F1B26] focus:border-[#2A4B6C] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {(selectedBooking.status === 'confirmed' || selectedBooking.status === 'completed') && (
              <div className="px-5 py-4 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="psy-clinical-notes"
                    className="text-[13px] font-bold text-[#0F1B26]"
                  >
                    Catatan klinis privat
                  </label>
                  <span className="text-[11.5px] font-medium text-[#566778]">
                    Hanya terlihat oleh psikolog
                  </span>
                </div>
                <textarea
                  id="psy-clinical-notes"
                  rows={4}
                  maxLength={3000}
                  value={clinicalNotesDraft}
                  onChange={(e) => setClinicalNotesDraft(e.target.value)}
                  placeholder="Tulis ringkasan observasi, teknik yang disepakati, dan rencana tindak lanjut sesi..."
                  className="mt-2 w-full resize-none rounded-[8px] border border-[#CBD5DF] bg-white p-3 text-[13.5px] leading-[21px] text-[#0F1B26] placeholder:text-[#566778] focus:border-[#2A4B6C] focus:outline-none"
                />
              </div>
            )}

            {(selectedBooking.status === 'pending' ||
              selectedBooking.status === 'confirmed' ||
              selectedBooking.status === 'completed') && (
              <div className="flex flex-wrap items-center justify-end gap-2.5 bg-[#F9FBFD] px-5 py-4 sm:px-6">
                {selectedBooking.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      disabled={mutatingId === selectedBooking.id}
                      onClick={() => {
                        if (confirmDeclineId === selectedBooking.id) {
                          setConfirmDeclineId(null);
                          void onUpdateBooking(selectedBooking.id, {
                            status: 'declined',
                            psychologist_response_note:
                              responseNoteDraft.trim() ||
                              'Mohon maaf, slot ini bentrok dengan jadwal praktik lain. Silakan pilih slot alternatif.',
                          });
                        } else {
                          setConfirmDeclineId(selectedBooking.id);
                        }
                      }}
                      className={`inline-flex h-10 items-center justify-center rounded-[8px] px-4 text-[13px] font-semibold transition-colors disabled:opacity-50 ${
                        confirmDeclineId === selectedBooking.id
                          ? 'bg-[#8E2E20] text-white hover:bg-[#75251A]'
                          : 'bg-[#FCECE9] text-[#8E2E20] hover:bg-[#F7DDD8]'
                      }`}
                    >
                      {confirmDeclineId === selectedBooking.id
                        ? 'Yakin Tolak Sesi?'
                        : 'Tolak Permintaan'}
                    </button>
                    <button
                      type="button"
                      disabled={mutatingId === selectedBooking.id}
                      onClick={() => {
                        const normalized = normalizeMeetingUrl(meetingLinkDraft);
                        if (normalized) setMeetingLinkDraft(normalized);
                        void onUpdateBooking(selectedBooking.id, {
                          status: 'confirmed',
                          meeting_link: normalized,
                          psychologist_response_note: responseNoteDraft.trim(),
                        });
                      }}
                      className="inline-flex h-10 items-center justify-center rounded-[8px] bg-[#2A4B6C] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#1F3954] disabled:opacity-50"
                    >
                      {mutatingId === selectedBooking.id
                        ? 'Menyimpan...'
                        : 'Konfirmasi & Kirim Tautan'}
                    </button>
                  </>
                )}

                {selectedBooking.status === 'confirmed' && (
                  <>
                    <button
                      type="button"
                      disabled={mutatingId === selectedBooking.id}
                      onClick={() => {
                        const normalized = normalizeMeetingUrl(meetingLinkDraft);
                        if (normalized) setMeetingLinkDraft(normalized);
                        void onUpdateBooking(selectedBooking.id, {
                          meeting_link: normalized,
                          psychologist_response_note: responseNoteDraft.trim(),
                          clinical_notes: clinicalNotesDraft.trim(),
                        });
                      }}
                      className="inline-flex h-10 items-center justify-center rounded-[8px] border border-[#CBD5DF] bg-white px-4 text-[13px] font-semibold text-[#0F1B26] transition-colors hover:bg-[#F1F5F8] disabled:opacity-50"
                    >
                      Simpan Catatan
                    </button>
                    <button
                      type="button"
                      disabled={mutatingId === selectedBooking.id}
                      onClick={() =>
                        void onUpdateBooking(selectedBooking.id, {
                          status: 'completed',
                          psychologist_response_note: responseNoteDraft.trim(),
                          clinical_notes: clinicalNotesDraft.trim(),
                        })
                      }
                      className="inline-flex h-10 items-center justify-center rounded-[8px] bg-[#2A4B6C] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#1F3954] disabled:opacity-50"
                    >
                      Tandai Sesi Selesai
                    </button>
                  </>
                )}

                {selectedBooking.status === 'completed' && (
                  <button
                    type="button"
                    disabled={mutatingId === selectedBooking.id}
                    onClick={() =>
                      void onUpdateBooking(selectedBooking.id, {
                        clinical_notes: clinicalNotesDraft.trim(),
                      })
                    }
                    className="inline-flex h-10 items-center justify-center rounded-[8px] bg-[#2A4B6C] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#1F3954] disabled:opacity-50"
                  >
                    Perbarui Catatan Klinis
                  </button>
                )}
              </div>
            )}
          </section>
        ) : (
          <div className="flex items-center justify-center px-6 py-16 text-center text-[13.5px] text-[#566778]">
            Pilih salah satu permintaan atau jadwal sesi di sebelah kiri untuk melihat detailnya.
          </div>
        )}
      </div>
    </div>
  );
}
