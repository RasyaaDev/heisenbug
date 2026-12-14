import { useEffect, useMemo, useState } from 'react';
import {
  formatCareBadgeDate,
  formatCareFullDate,
  getPsychologistById,
  type CareBooking,
} from '../../utils/careStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import { CareEmergencyStrip } from './CareEmergencyStrip';

interface CareSessionsViewProps {
  bookings: CareBooking[];
  timezone: string;
  allowDemoConfirm?: boolean;
  mutatingBookingId?: string | null;
  resolvePsychologist?: (id: string) => ReturnType<typeof getPsychologistById>;
  onBackToDirectory: () => void;
  onViewTicket: (booking: CareBooking) => void;
  onReschedule: (booking: CareBooking) => void;
  onCancel: (bookingId: string) => void;
  onConfirmDemoStatus: (bookingId: string) => void;
  onSaveReflection: (bookingId: string, note: string) => void;
  onBookAgain: (psychologistId: string) => void;
}

type SessionFilterId = 'all' | 'confirmed' | 'pending' | 'completed';

export function CareSessionsView({
  bookings,
  timezone,
  allowDemoConfirm = false,
  mutatingBookingId = null,
  resolvePsychologist = getPsychologistById,
  onBackToDirectory,
  onViewTicket,
  onReschedule,
  onCancel,
  onConfirmDemoStatus,
  onSaveReflection,
  onBookAgain,
}: CareSessionsViewProps) {
  const [filter, setFilter] = useState<SessionFilterId>('all');
  const [editingReflectionId, setEditingReflectionId] = useState<string | null>(null);
  const [reflectionDraft, setReflectionDraft] = useState('');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmCancelId) return;
    const t = window.setTimeout(() => setConfirmCancelId(null), 4000);
    return () => window.clearTimeout(t);
  }, [confirmCancelId]);

  const tzLabel = getTimezoneShortLabel(timezone);
  const activeBookings = useMemo(
    () => bookings.filter((b) => b.status !== 'cancelled' && b.status !== 'declined'),
    [bookings],
  );

  const confirmed = activeBookings.filter((b) => b.status === 'confirmed');
  const pending = activeBookings.filter((b) => b.status === 'pending');
  const completed = activeBookings.filter((b) => b.status === 'completed');
  const declined = bookings.filter((b) => b.status === 'declined');

  const showConfirmed = filter === 'all' || filter === 'confirmed';
  const showPending = filter === 'all' || filter === 'pending';
  const showCompleted = filter === 'all' || filter === 'completed';
  const hasVisibleFiltered =
    (showConfirmed && confirmed.length > 0) ||
    (showPending && pending.length > 0) ||
    (showCompleted && completed.length > 0);

  const filterTabs: Array<{ id: SessionFilterId; label: string }> = [
    { id: 'all', label: `Semua Sesi (${activeBookings.length})` },
    { id: 'confirmed', label: `Mendatang (${confirmed.length})` },
    { id: 'pending', label: `Menunggu (${pending.length})` },
    { id: 'completed', label: `Selesai (${completed.length})` },
  ];

  return (
    <div className="flex w-full flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-[#DCEAE4] bg-[#EBF5F0] px-6 py-5">
        <div>
          <button
            type="button"
            onClick={onBackToDirectory}
            className="relative text-[12.5px] font-semibold text-[#234A42] before:absolute before:-inset-2 before:content-[''] hover:underline"
          >
            <span aria-hidden="true">&larr;</span> Kembali ke Daftar Psikolog
          </button>
          <h1 className="mt-1.5 text-[24px] font-bold leading-[30px] text-[#111817]">
            Sesi Konseling Kamu
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex h-10 items-center rounded-[12px] border border-[#D4E4DE] bg-white p-1">
            {filterTabs.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`inline-flex h-8 items-center rounded-[9px] px-3 text-[12px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#2F5952] text-white'
                      : 'text-[#4B5B58] hover:text-[#111817]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onBackToDirectory}
            className="inline-flex h-10 items-center justify-center rounded-[11px] bg-[#2F5952] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#244741]"
          >
            + Jadwalkan Sesi Baru
          </button>
        </div>
      </section>

      {activeBookings.length === 0 ? (
        <section className="flex flex-col items-center rounded-[22px] border border-dashed border-[#D2E2DC] bg-[#F8FBFA] px-6 py-14 text-center">
          <img
            src="/care/mascots/piko-care-hero.webp"
            alt="Belum ada sesi"
            className="h-20 w-20 object-contain"
          />
          <h2 className="mt-3 text-[18px] font-bold text-[#111817]">
            Belum ada sesi konseling terjadwal
          </h2>
          <p className="mt-1.5 max-w-[440px] text-[13.5px] leading-[21px] text-[#566562]">
            Pilih psikolog mitra sesuai kebutuhanmu dan atur jadwal sesi yang nyaman. Sesi yang kamu jadwalkan otomatis tampil juga di Kalender.
          </p>
          <button
            type="button"
            onClick={onBackToDirectory}
            className="mt-5 inline-flex h-11 items-center justify-center rounded-[12px] bg-[#2F5952] px-6 text-[13.5px] font-semibold text-white hover:bg-[#244741]"
          >
            + Cari Psikolog Mitra
          </button>
        </section>
      ) : (
        <div className="flex flex-col gap-6">
          {showConfirmed && confirmed.length > 0 && (
            <section>
              <p className="font-uwind-mono text-[11px] font-bold uppercase tracking-[0.05em] text-[#2F5952]">
                SESI MENDATANG ({confirmed.length})
              </p>
              <div className="mt-2.5 flex flex-col gap-3">
                {confirmed.map((booking) => {
                  const psy = resolvePsychologist(booking.psychologistId);
                  const badge = formatCareBadgeDate(booking.dateIso);
                  return (
                    <article
                      key={booking.id}
                      className="flex flex-col justify-between gap-4 rounded-[20px] border border-[#CFE2DB] bg-white p-5 md:flex-row md:items-center"
                    >
                      <div className="flex flex-wrap items-center gap-4">
                        <div className="flex h-[88px] w-[106px] shrink-0 flex-col items-center justify-center rounded-[16px] bg-[#E8F3EE] text-center">
                          <span className="font-uwind-mono text-[10px] font-bold text-[#2F5952]">
                            {badge.dayLabel}
                          </span>
                          <span className="mt-0.5 text-[20px] font-bold leading-[24px] text-[#111817]">
                            {badge.dateShort}
                          </span>
                          <span className="mt-1 font-uwind-mono text-[11px] font-semibold text-[#234A42]">
                            {booking.timeStart} {tzLabel}
                          </span>
                        </div>

                        <div className="flex items-start gap-3.5">
                          <div
                            style={{ backgroundColor: psy?.avatarBg ?? '#E8F3EE' }}
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[13px]"
                          >
                            <img
                              src={psy?.avatar ?? '/care/mascots/psikolog-1.png'}
                              alt={psy?.name ?? 'Psikolog'}
                              className="h-10 w-10 object-contain"
                            />
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex h-6 items-center rounded-full bg-[#E4F2EC] px-2.5 text-[11px] font-bold text-[#234A42]">
                                Terkonfirmasi
                              </span>
                              <span className="font-uwind-mono text-[11px] font-semibold text-[#5E6E6B]">
                                REF {booking.refCode}
                              </span>
                            </div>
                            <h2 className="mt-1.5 text-[16px] font-bold text-[#111817]">
                              {psy?.name ?? 'Psikolog Mitra'} · {psy?.categoryTag ?? 'Konseling'}
                            </h2>
                            <p className="mt-0.5 text-[12.5px] text-[#5E6E6B]">
                              {booking.format === 'video'
                                ? 'Online Video Call (50 menit)'
                                : 'Online Chat Terstruktur (50 menit)'}{' '}
                              · Link masuk aktif H-10 menit
                            </p>
                            {booking.psychologistResponseNote && (
                              <p className="mt-2 rounded-[10px] bg-[#F4F8F6] px-3 py-2 text-[12.5px] text-[#234A42]">
                                Pesan Psikolog: "{booking.psychologistResponseNote}"
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col gap-2 md:w-[228px]">
                        {booking.meetingLink ? (
                          <a
                            href={booking.meetingLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#2F5952] px-4 text-[12.5px] font-semibold text-white hover:bg-[#244741]"
                          >
                            Masuk Ruang Sesi ↗
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onViewTicket(booking)}
                            className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#2F5952] px-4 text-[12.5px] font-semibold text-white hover:bg-[#244741]"
                          >
                            Masuk Ruang Sesi (H-10 mnt)
                          </button>
                        )}
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => onReschedule(booking)}
                            className="inline-flex h-9 items-center justify-center rounded-[10px] border border-[#DCE8E4] bg-white text-[12px] font-semibold text-[#111817] hover:bg-[#F5F9F8]"
                          >
                            Jadwal Ulang
                          </button>
                          <button
                            type="button"
                            disabled={mutatingBookingId === booking.id}
                            onClick={() => {
                              if (confirmCancelId === booking.id) {
                                setConfirmCancelId(null);
                                onCancel(booking.id);
                              } else {
                                setConfirmCancelId(booking.id);
                              }
                            }}
                            className={`inline-flex h-9 items-center justify-center rounded-[10px] px-2 text-[12px] font-semibold transition-colors disabled:opacity-50 ${
                              confirmCancelId === booking.id
                                ? 'bg-[#8E3522] text-white hover:bg-[#752B1B]'
                                : 'bg-[#FBECE8] text-[#8E3522] hover:bg-[#F5DDD6]'
                            }`}
                          >
                            {mutatingBookingId === booking.id
                              ? 'Memproses...'
                              : confirmCancelId === booking.id
                                ? 'Yakin Batal?'
                                : 'Batalkan'}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {showPending && pending.length > 0 && (
            <section>
              <p className="font-uwind-mono text-[11px] font-bold uppercase tracking-[0.05em] text-[#7A5216]">
                MENUNGGU KONFIRMASI MITRA ({pending.length})
              </p>
              <div className="mt-2.5 flex flex-col gap-3">
                {pending.map((booking) => {
                  const psy = resolvePsychologist(booking.psychologistId);
                  const badge = formatCareBadgeDate(booking.dateIso);
                  return (
                    <article
                      key={booking.id}
                      className="flex flex-col justify-between gap-4 rounded-[20px] border border-[#E5EEEC] bg-white p-5 md:flex-row md:items-center"
                    >
                      <div className="flex flex-wrap items-center gap-4">
                        <div className="flex h-[76px] w-[106px] shrink-0 flex-col items-center justify-center rounded-[16px] bg-[#FBF2DE] text-center">
                          <span className="font-uwind-mono text-[11px] font-bold text-[#7A5216]">
                            {badge.dayLabel.slice(0, 3)} · {badge.dateShort}
                          </span>
                          <span className="mt-1 font-uwind-mono text-[11.5px] font-semibold text-[#6B4812]">
                            {booking.timeStart} {tzLabel}
                          </span>
                        </div>

                        <div className="flex items-start gap-3.5">
                          <div
                            style={{ backgroundColor: psy?.avatarBg ?? '#FAF1DF' }}
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[13px]"
                          >
                            <img
                              src={psy?.avatar ?? '/care/mascots/psikolog-2.png'}
                              alt={psy?.name ?? 'Psikolog'}
                              className="h-10 w-10 object-contain"
                            />
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex h-6 items-center rounded-full bg-[#FBF0D9] px-2.5 text-[11px] font-bold text-[#7A5216]">
                                Menunggu Konfirmasi
                              </span>
                              <span className="font-uwind-mono text-[11px] font-semibold text-[#5E6E6B]">
                                REF {booking.refCode}
                              </span>
                            </div>
                            <h2 className="mt-1.5 text-[16px] font-bold text-[#111817]">
                              {psy?.name ?? 'Psikolog Mitra'} · {psy?.categoryTag ?? 'Konseling'}
                            </h2>
                            <p className="mt-0.5 text-[12.5px] text-[#5E6E6B]">
                              {booking.format === 'video'
                                ? 'Online Video Call (50 menit)'
                                : 'Online Chat Terstruktur (50 menit)'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onViewTicket(booking)}
                          className="inline-flex h-9 items-center justify-center rounded-[10px] border border-[#DCE8E4] bg-white px-4 text-[12px] font-semibold text-[#111817] hover:bg-[#F5F9F8]"
                        >
                          Lihat Tiket
                        </button>
                        {allowDemoConfirm && (
                          <button
                            type="button"
                            onClick={() => onConfirmDemoStatus(booking.id)}
                            className="inline-flex h-9 items-center justify-center rounded-[10px] bg-[#E8F3EE] px-3.5 text-[12px] font-semibold text-[#234A42] hover:bg-[#D8ECE3]"
                          >
                            Tandai Terkonfirmasi
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={mutatingBookingId === booking.id}
                          onClick={() => {
                            if (confirmCancelId === booking.id) {
                              setConfirmCancelId(null);
                              onCancel(booking.id);
                            } else {
                              setConfirmCancelId(booking.id);
                            }
                          }}
                          className={`inline-flex h-9 items-center justify-center rounded-[10px] px-4 text-[12px] font-semibold transition-colors disabled:opacity-50 ${
                            confirmCancelId === booking.id
                              ? 'bg-[#8E3522] text-white hover:bg-[#752B1B]'
                              : 'bg-[#FBECE8] text-[#8E3522] hover:bg-[#F5DDD6]'
                          }`}
                        >
                          {mutatingBookingId === booking.id
                            ? 'Memproses...'
                            : confirmCancelId === booking.id
                              ? 'Yakin Batalkan?'
                              : 'Batalkan'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {showCompleted && completed.length > 0 && (
            <section>
              <p className="font-uwind-mono text-[11px] font-bold uppercase tracking-[0.05em] text-[#566562]">
                RIWAYAT SELESAI ({completed.length})
              </p>
              <div className="mt-2.5 flex flex-col gap-3">
                {completed.map((booking) => {
                  const psy = resolvePsychologist(booking.psychologistId);
                  const badge = formatCareBadgeDate(booking.dateIso);
                  const isEditing = editingReflectionId === booking.id;
                  return (
                    <article
                      key={booking.id}
                      className="flex flex-col justify-between gap-4 rounded-[20px] border border-[#E5EEEC] bg-white p-5 md:flex-row md:items-center"
                    >
                      <div className="flex flex-wrap items-start gap-4">
                        <div className="flex h-[84px] w-[106px] shrink-0 flex-col items-center justify-center rounded-[16px] bg-[#F3F7F6] text-center">
                          <span className="font-uwind-mono text-[10px] font-bold text-[#5E6E6B]">
                            {badge.dayLabel}
                          </span>
                          <span className="mt-0.5 text-[20px] font-bold leading-[24px] text-[#111817]">
                            {badge.dateShort}
                          </span>
                          <span className="mt-1 font-uwind-mono text-[11px] font-semibold text-[#5E6E6B]">
                            {booking.timeStart} {tzLabel}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex h-6 items-center rounded-full bg-[#EEF4F2] px-2.5 text-[11px] font-bold text-[#4B5B58]">
                              Selesai
                            </span>
                            <span className="inline-flex h-6 items-center rounded-full bg-[#E8F3EE] px-2.5 text-[11px] font-bold text-[#234A42]">
                              Catatan Pribadi
                            </span>
                          </div>
                          <h2 className="mt-1.5 text-[16px] font-bold text-[#111817]">
                            {psy?.name ?? 'Psikolog Mitra'} ·{' '}
                            {booking.format === 'video' ? 'Video Call' : 'Chat'} (50 mnt)
                          </h2>
                          {isEditing ? (
                            <div className="mt-2 flex flex-col gap-2">
                              <textarea
                                rows={2}
                                value={reflectionDraft}
                                onChange={(e) => setReflectionDraft(e.target.value)}
                                placeholder="Tulis catatan pribadimu setelah sesi..."
                                className="w-full rounded-[10px] border border-[#8DA5A0] p-2.5 text-[13px] text-[#111817] placeholder:text-[#5C6E6A] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={mutatingBookingId === booking.id}
                                  onClick={() => {
                                    onSaveReflection(booking.id, reflectionDraft);
                                    setEditingReflectionId(null);
                                  }}
                                  className="inline-flex h-9 items-center justify-center rounded-[8px] bg-[#2F5952] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#244741] disabled:opacity-50"
                                >
                                  Simpan Catatan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingReflectionId(null)}
                                  className="inline-flex h-9 items-center justify-center rounded-[8px] bg-[#F2F7F5] px-3.5 text-[12px] font-semibold text-[#4B5B58] transition-colors hover:bg-[#E4EEEB]"
                                >
                                  Batal
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="mt-2 border-l-2 border-[#7FB098] pl-3 text-[13px] text-[#354643]">
                              {booking.reflectionNote
                                ? `Catatanmu: "${booking.reflectionNote}"`
                                : 'Belum ada catatan pribadi setelah sesi ini.'}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col gap-2 md:w-[210px]">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingReflectionId(booking.id);
                            setReflectionDraft(booking.reflectionNote ?? '');
                          }}
                          className="inline-flex h-9 items-center justify-center rounded-[10px] border border-[#DCE8E4] bg-white text-[12px] font-semibold text-[#111817] hover:bg-[#F5F9F8]"
                        >
                          Buka Catatan Pribadi
                        </button>
                        <button
                          type="button"
                          onClick={() => onBookAgain(booking.psychologistId)}
                          className="inline-flex h-9 items-center justify-center rounded-[10px] bg-[#F4F8F7] text-[12px] font-semibold text-[#111817] hover:bg-[#E7F0EE]"
                        >
                          Jadwalkan Lagi
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
          {!hasVisibleFiltered && (
            <section className="flex flex-col items-center rounded-[20px] border border-dashed border-[#D2E2DC] bg-[#F8FBFA] px-6 py-10 text-center">
              <p className="text-[15px] font-bold text-[#111817]">
                Belum ada sesi pada kategori ini
              </p>
              <p className="mt-1 max-w-[400px] text-[13px] text-[#566562]">
                Coba lihat tab Semua Sesi atau jadwalkan sesi baru dengan psikolog mitra.
              </p>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-4 inline-flex h-9 items-center justify-center rounded-[10px] border border-[#DCE8E4] bg-white px-4 text-[12.5px] font-semibold text-[#234A42] transition-colors hover:bg-[#EEF6F2]"
              >
                Tampilkan Semua Sesi
              </button>
            </section>
          )}
        </div>
      )}

      {declined.length > 0 && filter === 'all' && (
        <section>
          <p className="font-uwind-mono text-[11px] font-bold uppercase tracking-[0.05em] text-[#8E3522]">
            PERLU PILIH SLOT ALTERNATIF ({declined.length})
          </p>
          <div className="mt-2.5 flex flex-col gap-3">
            {declined.map((booking) => {
              const psy = resolvePsychologist(booking.psychologistId);
              return (
                <article
                  key={booking.id}
                  className="flex flex-col justify-between gap-3 rounded-[18px] border border-[#F2D5CF] bg-[#FDF7F6] p-4 md:flex-row md:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-6 items-center rounded-full bg-[#FBECE8] px-2.5 text-[11px] font-bold text-[#8E3522]">
                        Ditolak Psikolog
                      </span>
                      <span className="font-uwind-mono text-[11px] font-semibold text-[#5E6E6B]">
                        REF {booking.refCode}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[14.5px] font-bold text-[#111817] tabular-nums">
                      {psy?.name ?? 'Psikolog Mitra'} · {formatCareFullDate(booking.dateIso)} ({booking.timeStart} {tzLabel})
                    </p>
                    {booking.psychologistResponseNote && (
                      <p className="mt-1 text-[12.5px] text-[#7D3022]">
                        Catatan: "{booking.psychologistResponseNote}"
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onBookAgain(booking.psychologistId)}
                    className="inline-flex h-9 shrink-0 items-center justify-center rounded-[10px] bg-[#2F5952] px-4 text-[12.5px] font-semibold text-white hover:bg-[#244741]"
                  >
                    Pilih Jadwal Lain
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <CareEmergencyStrip />
    </div>
  );
}
