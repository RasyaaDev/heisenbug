import { useEffect, useMemo, useState } from 'react';
import type {
  CareBookingPsychologistDto,
  UpdatePsychologistBookingPayload,
} from '../../types/api';
import { formatCareFullDate, formatSlotShortDate } from '../../utils/careStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import { getBookingStatusStyle, getLoadBarColor } from './psychologistHelpers';

type BookingFilter = 'all' | 'pending' | 'confirmed' | 'completed' | 'closed';

interface PsychologistSessionsViewProps {
  bookings: CareBookingPsychologistDto[];
  timezone: string;
  initialSelectedId: string | null;
  mutatingId: string | null;
  onUpdateBooking: (bookingId: string, payload: UpdatePsychologistBookingPayload) => Promise<void>;
}

export function PsychologistSessionsView({
  bookings,
  timezone,
  initialSelectedId,
  mutatingId,
  onUpdateBooking,
}: PsychologistSessionsViewProps) {
  const tzLabel = getTimezoneShortLabel(timezone);
  const [filter, setFilter] = useState<BookingFilter>('all');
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

  const tabs: Array<{ id: BookingFilter; label: string }> = [
    { id: 'all', label: `Semua (${counts.all})` },
    { id: 'pending', label: `Menunggu (${counts.pending})` },
    { id: 'confirmed', label: `Terkonfirmasi (${counts.confirmed})` },
    { id: 'completed', label: `Selesai (${counts.completed})` },
    { id: 'closed', label: `Ditolak/Batal (${counts.closed})` },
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
      <section className="flex flex-col justify-between gap-3 rounded-[18px] border border-[#DCEAE4] bg-[#EEF6F2] px-5 py-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-[22px] font-bold leading-[28px] text-[#111817]">
            Permintaan &amp; Ruang Sesi
          </h1>
          <p className="mt-0.5 text-[13px] text-[#4E605C]">
            Konfirmasi jadwal klien, kelola tautan sesi, dan tulis catatan klinis privat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            aria-label="Cari klien atau kode booking Care"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari klien atau #UW-CARE..."
            className="h-10 w-full rounded-[12px] border border-[#CFE0D9] bg-white px-3.5 text-[13px] text-[#111817] placeholder:text-[#5C6E6A] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25 sm:w-[230px]"
          />
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-1.5">
        {tabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`inline-flex h-9 items-center rounded-[12px] border px-3.5 text-[12.5px] font-semibold transition-colors ${
                active
                  ? 'border-[#2F5952] bg-[#2F5952] text-white'
                  : 'border-[#DCE8E4] bg-white text-[#4B5B58] hover:bg-[#F5F9F8]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[350px_minmax(0,1fr)]">
        <div className="flex flex-col gap-2.5">
          {filtered.length === 0 ? (
            <div className="rounded-[16px] border border-dashed border-[#D2E2DC] bg-[#F8FBFA] px-5 py-10 text-center text-[13px] text-[#566562]">
              Tidak ada sesi yang cocok dengan filter ini.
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
                  className={`flex w-full flex-col rounded-[16px] border p-4 text-left transition-all ${
                    active
                      ? 'border-[#2F5952] bg-[#F4FAF7] shadow-xs'
                      : 'border-[#E3ECEA] bg-white hover:border-[#CFE0D9]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      style={{ backgroundColor: statusStyle.bg, color: statusStyle.ink }}
                      className="inline-flex h-5 items-center rounded-[7px] px-2 text-[10.5px] font-bold"
                    >
                      {statusStyle.label}
                    </span>
                    <span className="font-uwind-mono text-[10.5px] font-semibold text-[#5E6E6B]">
                      {item.ref_code}
                    </span>
                  </div>
                  <p className="mt-2 truncate text-[14.5px] font-bold text-[#111817]">
                    {item.client_name}
                  </p>
                  <p className="mt-0.5 font-uwind-mono text-[12px] font-semibold text-[#2F5952]">
                    {formatSlotShortDate(item.session_date)} · {item.time_start} {tzLabel} ·{' '}
                    {item.format === 'video' ? 'Video' : 'Chat'}
                  </p>
                  <p className="mt-1.5 text-[11.5px] text-[#5E6E6B]">
                    {item.share_weekly_load
                      ? 'Skor beban 7 hari dibagikan (1-5)'
                      : 'Jurnal & skor privat penuh'}
                  </p>
                </button>
              );
            })
          )}
        </div>

        {selectedBooking ? (
          <section className="flex flex-col gap-5 rounded-[18px] border border-[#E3ECEA] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDF3F1] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const style = getBookingStatusStyle(selectedBooking.status);
                    return (
                      <span
                        style={{ backgroundColor: style.bg, color: style.ink }}
                        className="inline-flex h-6 items-center rounded-[8px] px-2.5 text-[11px] font-bold"
                      >
                        {style.label}
                      </span>
                    );
                  })()}
                  <span className="font-uwind-mono text-[11.5px] font-semibold text-[#5E6E6B]">
                    REF {selectedBooking.ref_code}
                  </span>
                </div>
                <h2 className="mt-2 text-[20px] font-bold text-[#111817]">
                  {selectedBooking.client_name}
                </h2>
                <p className="mt-0.5 text-[13px] text-[#566562]">
                  {selectedBooking.client_email} ·{' '}
                  <span className="font-semibold text-[#111817]">
                    {formatCareFullDate(selectedBooking.session_date)}
                  </span>{' '}
                  ·{' '}
                  <span className="font-uwind-mono font-semibold text-[#2F5952]">
                    {selectedBooking.time_start} - {selectedBooking.time_end} {tzLabel}
                  </span>
                </p>
              </div>

              <span className="inline-flex h-8 items-center rounded-[10px] bg-[#EFF5F1] px-3 text-[12px] font-semibold text-[#234A42]">
                {selectedBooking.format === 'video'
                  ? 'Online · Video Call (50 mnt)'
                  : 'Online · Chat Terstruktur (50 mnt)'}
              </span>
            </div>

            <div className="rounded-[14px] border border-[#DCEAE4] bg-[#F5FAF7] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#234A42]">
                  BATAS PRIVASI &amp; KONTEKS BEBAN MENTAL 7 HARI
                </p>
                <span className="inline-flex h-6 items-center rounded-[8px] bg-white px-2.5 text-[11px] font-semibold text-[#234A42]">
                  {selectedBooking.share_weekly_load ? 'Izin Skor Aktif' : 'Terisolasi Penuh'}
                </span>
              </div>

              <p className="mt-1.5 text-[12px] leading-[18px] text-[#4B5B58]">
                Teks jurnal curhat &amp; Brain Dump asli klien tidak pernah ditampilkan di portal psikolog.
              </p>

              {selectedBooking.share_weekly_load &&
              selectedBooking.shared_load_snapshot &&
              selectedBooking.shared_load_snapshot.points.length > 0 ? (
                <div className="mt-3.5 rounded-[12px] border border-[#DCEAE4] bg-white p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="font-semibold text-[#111817]">
                      Rata-rata beban:{' '}
                      <span className="font-uwind-mono text-[#2F5952]">
                        {selectedBooking.shared_load_snapshot.average_load} / 5
                      </span>
                    </span>
                    {selectedBooking.shared_load_snapshot.peak_day && (
                      <span className="font-medium text-[#7A5216]">
                        Puncak: {selectedBooking.shared_load_snapshot.peak_day} (
                        {selectedBooking.shared_load_snapshot.peak_load}/5)
                      </span>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-7">
                    {selectedBooking.shared_load_snapshot.points.map((pt) => (
                      <div key={pt.date} className="flex flex-col items-center gap-1">
                        <div className="flex h-14 w-full items-end justify-center rounded-[8px] bg-[#F4F8F6] p-1">
                          <div
                            style={{
                              height: `${Math.max(20, (pt.load_level / 5) * 100)}%`,
                              backgroundColor: getLoadBarColor(pt.load_level),
                            }}
                            className="w-5 rounded-[5px]"
                          />
                        </div>
                        <span className="font-uwind-mono text-[10.5px] font-bold text-[#111817]">
                          {pt.load_level}/5
                        </span>
                        <span className="text-[10.5px] text-[#5E6E6B]">{pt.day_label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-2.5 text-[12.5px] font-medium text-[#566562]">
                  Klien memilih untuk tidak membagikan skor beban 7 hari pada sesi ini.
                </p>
              )}
            </div>

            <div>
              <p className="font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#566562]">
                CATATAN AWAL KLIEN
              </p>
              <div className="mt-2 rounded-[14px] border border-[#E5EEEC] bg-[#FAFDFC] px-4 py-3 text-[13.5px] leading-[21px] text-[#223230]">
                {selectedBooking.client_note
                  ? selectedBooking.client_note
                  : 'Klien mengosongkan catatan awal dan memilih bercerita langsung saat sesi dimulai.'}
              </div>
            </div>

            {(selectedBooking.status === 'pending' || selectedBooking.status === 'confirmed') && (
              <div className="grid grid-cols-1 gap-4 border-t border-[#EDF3F1] pt-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="psy-meeting-link"
                    className="block text-[12.5px] font-semibold text-[#111817]"
                  >
                    Tautan Ruang Sesi Privat
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      id="psy-meeting-link"
                      type="url"
                      value={meetingLinkDraft}
                      onChange={(e) => setMeetingLinkDraft(e.target.value)}
                      placeholder="https://meet.uwind.app/care/..."
                      className="h-10 min-w-0 flex-1 rounded-[11px] border border-[#9DB3AE] bg-white px-3 font-uwind-mono text-[12.5px] text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
                    />
                    {selectedBooking.meeting_link && (
                      <button
                        type="button"
                        onClick={() => void handleCopyLink(selectedBooking.meeting_link!)}
                        className="inline-flex h-10 shrink-0 items-center rounded-[11px] border border-[#DCE8E4] bg-[#F7FAF9] px-3 text-[12px] font-semibold text-[#234A42] hover:bg-[#E8F3EE]"
                      >
                        {copiedLink ? 'Tersalin' : 'Salin'}
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="psy-response-note"
                    className="block text-[12.5px] font-semibold text-[#111817]"
                  >
                    Pesan untuk Klien (Terlihat di Sesi Saya)
                  </label>
                  <input
                    id="psy-response-note"
                    type="text"
                    maxLength={500}
                    value={responseNoteDraft}
                    onChange={(e) => setResponseNoteDraft(e.target.value)}
                    placeholder="Contoh: Kamera boleh dimatikan di awal sesi kalau belum nyaman."
                    className="mt-1.5 h-10 w-full rounded-[11px] border border-[#9DB3AE] bg-white px-3 text-[13px] text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
                  />
                </div>
              </div>
            )}

            {(selectedBooking.status === 'confirmed' || selectedBooking.status === 'completed') && (
              <div className="border-t border-[#EDF3F1] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="psy-clinical-notes"
                    className="text-[13px] font-bold text-[#111817]"
                  >
                    Catatan Klinis Privat
                  </label>
                  <span className="inline-flex h-6 items-center rounded-[8px] bg-[#EEF4F2] px-2.5 text-[11px] font-semibold text-[#4B5B58]">
                    Hanya terlihat oleh Psikolog
                  </span>
                </div>
                <textarea
                  id="psy-clinical-notes"
                  rows={4}
                  maxLength={3000}
                  value={clinicalNotesDraft}
                  onChange={(e) => setClinicalNotesDraft(e.target.value)}
                  placeholder="Tulis ringkasan observasi, teknik yang disepakati, dan rencana tindak lanjut sesi..."
                  className="mt-2 w-full resize-none rounded-[12px] border border-[#9DB3AE] bg-white p-3.5 text-[13.5px] leading-[21px] text-[#111817] placeholder:text-[#5C6E6A] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#EDF3F1] pt-4">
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
                    className={`inline-flex h-10 items-center justify-center rounded-[12px] px-4 text-[13px] font-semibold transition-colors disabled:opacity-50 ${
                      confirmDeclineId === selectedBooking.id
                        ? 'bg-[#8E3522] text-white hover:bg-[#752B1B]'
                        : 'bg-[#FBECE8] text-[#8E3522] hover:bg-[#F5DDD6]'
                    }`}
                  >
                    {confirmDeclineId === selectedBooking.id ? 'Yakin Tolak Sesi?' : 'Tolak Permintaan'}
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
                    className="inline-flex h-10 items-center justify-center rounded-[12px] bg-[#2F5952] px-5 text-[13px] font-semibold text-white hover:bg-[#244741] disabled:opacity-50"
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
                    className="inline-flex h-10 items-center justify-center rounded-[12px] border border-[#CFE0D9] bg-white px-4 text-[13px] font-semibold text-[#111817] hover:bg-[#F5F9F8] disabled:opacity-50"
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
                    className="inline-flex h-10 items-center justify-center rounded-[12px] bg-[#2F5952] px-5 text-[13px] font-semibold text-white hover:bg-[#244741] disabled:opacity-50"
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
                  className="inline-flex h-10 items-center justify-center rounded-[12px] bg-[#2F5952] px-5 text-[13px] font-semibold text-white hover:bg-[#244741] disabled:opacity-50"
                >
                  Perbarui Catatan Klinis
                </button>
              )}
            </div>
          </section>
        ) : (
          <div className="rounded-[18px] border border-dashed border-[#D2E2DC] bg-[#F8FBFA] px-6 py-16 text-center text-[13.5px] text-[#566562]">
            Pilih salah satu permintaan atau jadwal sesi di sebelah kiri untuk melihat detailnya.
          </div>
        )}
      </div>
    </div>
  );
}
