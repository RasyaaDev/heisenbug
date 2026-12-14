import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CareConfirmView } from '../components/care/CareConfirmView';
import { CareDirectoryView } from '../components/care/CareDirectoryView';
import { CareProfileView } from '../components/care/CareProfileView';
import { CareReceiptView } from '../components/care/CareReceiptView';
import { CareScheduleView } from '../components/care/CareScheduleView';
import { CareSessionsView } from '../components/care/CareSessionsView';
import { CARE_CATEGORY_META } from '../components/psychologist/psychologistHelpers';
import { useAuth } from '../context/AuthContext';
import { useAppShell } from '../layouts/AppLayout';
import {
  ApiClientError,
  createClientCareBooking,
  getCarePsychologists,
  getClientCareBookings,
  updateClientCareBooking,
} from '../lib/api';
import type { CareBookingClientDto, PsychologistProfileDto } from '../types/api';
import {
  PSYCHOLOGIST_CATALOG,
  buildCareDateOptions,
  createCareBooking,
  getPsychologistById,
  loadCareBookings,
  rescheduleCareBooking,
  saveCareReflection,
  updateCareBookingStatus,
  type CareBooking,
  type CareSessionFormat,
  type PsychologistProfile,
} from '../utils/careStorage';
import { formatFullIndonesianDate, getFirstName, getTodayIsoDate } from '../utils/dashboardUtils';
import { loadSettingsPrefs } from '../utils/settingsStorage';

type CareViewStage = 'directory' | 'profile' | 'schedule' | 'confirm' | 'receipt' | 'sessions';

function mapApiPsychologistToView(item: PsychologistProfileDto): PsychologistProfile {
  const meta = CARE_CATEGORY_META[item.category];
  const suitable: [string, string, string] = [
    item.suitable_for[0] ?? 'Butuh ruang aman untuk mengurai tekanan harian.',
    item.suitable_for[1] ?? 'Ingin menyusun batas energi kerja dan istirahat.',
    item.suitable_for[2] ?? 'Mencari pendampingan psikologis yang terstruktur.',
  ];
  const formatText =
    item.formats.length === 2
      ? 'Video & Chat'
      : item.formats[0] === 'chat'
        ? 'Chat Terstruktur'
        : 'Video Call';
  return {
    id: item.id,
    name: item.display_name,
    fullName: item.full_title,
    category: item.category,
    categoryTag: meta.tag,
    profileTag: meta.tag,
    tagBg: meta.bg,
    tagInk: meta.ink,
    avatarBg: meta.avatarBg,
    avatar: item.avatar_url || '/care/mascots/psikolog-1.png',
    metaLine: `${item.sipp_number} · ${formatText} · 50 mnt`,
    formats: item.formats,
    summary: item.summary,
    approach: item.approach,
    suitableFor: suitable,
    education: item.education,
    sippNote: item.sipp_number,
    languages: item.languages,
    defaultSlotOffsetDays: 0,
    defaultSlotTime: item.availability.slots[0] ?? '16:00',
    availability: item.availability,
    bookedSlots: item.booked_slots ?? [],
  };
}

function mapApiBookingToView(item: CareBookingClientDto): CareBooking {
  return {
    id: item.id,
    refCode: item.ref_code,
    psychologistId: item.psychologist_id,
    format: item.format,
    dateIso: item.session_date,
    timeStart: item.time_start,
    timeEnd: item.time_end,
    note: item.client_note,
    shareWeeklyLoad: item.share_weekly_load,
    status: item.status,
    createdAt: item.created_at ?? new Date().toISOString(),
    reflectionNote: item.client_reflection || undefined,
    meetingLink: item.meeting_link,
    psychologistResponseNote: item.psychologist_response_note || undefined,
    source: 'api',
  };
}

export function CarePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isDemo, onboardingProfile } = useAuth();
  const { setShellConfig, showNotice } = useAppShell();

  const timezone = onboardingProfile?.timezone || user?.timezone || 'Asia/Jakarta';
  const todayIso = useMemo(() => getTodayIsoDate(timezone), [timezone]);
  const fullDateLabel = useMemo(() => formatFullIndonesianDate(todayIso), [todayIso]);

  const [stage, setStage] = useState<CareViewStage>(() =>
    searchParams.get('view') === 'sessions' ? 'sessions' : 'directory',
  );
  const [loadingCare, setLoadingCare] = useState<boolean>(() => !isDemo);
  const [submittingBooking, setSubmittingBooking] = useState<boolean>(false);
  const [mutatingBookingId, setMutatingBookingId] = useState<string | null>(null);
  const [apiPsychologists, setApiPsychologists] = useState<PsychologistProfile[]>([]);
  const [apiBookings, setApiBookings] = useState<CareBooking[]>([]);
  const [localBookings, setLocalBookings] = useState<CareBooking[]>(() => loadCareBookings());
  const [selectedPsy, setSelectedPsy] = useState<PsychologistProfile | null>(
    () => (isDemo ? PSYCHOLOGIST_CATALOG[0]! : null),
  );
  const [selectedFormat, setSelectedFormat] = useState<CareSessionFormat>('video');
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);
  const [selectedTimeStart, setSelectedTimeStart] = useState<string>('16:00');
  const [selectedTimeEnd, setSelectedTimeEnd] = useState<string>('16:50');
  const [bookingNote, setBookingNote] = useState<string>('');
  const [shareWeeklyLoad, setShareWeeklyLoad] = useState<boolean>(
    () => loadSettingsPrefs().privacy.shareWeeklyLoadWithCare,
  );
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<CareBooking | null>(null);

  const refreshCareApi = useCallback(
    async (silent = false) => {
      if (isDemo || !user) {
        setLoadingCare(false);
        return;
      }
      if (!silent) {
        setLoadingCare(true);
      }
      try {
        const [psyRes, bookingRes] = await Promise.all([
          getCarePsychologists(),
          getClientCareBookings(),
        ]);
        const mappedPsys = psyRes.data.psychologists.map(mapApiPsychologistToView);
        setApiPsychologists(mappedPsys);
        setApiBookings(bookingRes.data.bookings.map(mapApiBookingToView));
        setSelectedPsy((prev) => {
          if (prev) {
            return mappedPsys.find((p) => p.id === prev.id) ?? prev;
          }
          return mappedPsys[0] ?? null;
        });
      } catch {
        showNotice('Gagal memuat data psikolog mitra dari server.');
      } finally {
        setLoadingCare(false);
      }
    },
    [isDemo, user, showNotice],
  );

  useEffect(() => {
    void refreshCareApi(false);
    if (isDemo) return;

    function handleFocus() {
      if (document.visibilityState === 'visible') {
        void refreshCareApi(true);
      }
    }
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [refreshCareApi, isDemo]);

  const allPsychologists = useMemo(
    () => (isDemo ? [...PSYCHOLOGIST_CATALOG] : apiPsychologists),
    [isDemo, apiPsychologists],
  );

  const bookings = useMemo(
    () => (isDemo ? localBookings : apiBookings),
    [isDemo, localBookings, apiBookings],
  );

  const activePsychologist = selectedPsy ?? allPsychologists[0] ?? null;

  const dateOptions = useMemo(
    () =>
      buildCareDateOptions(
        todayIso,
        activePsychologist?.availability,
        activePsychologist?.bookedSlots,
      ),
    [todayIso, activePsychologist],
  );

  const pickFirstAvailableSlotForDate = useCallback(
    (isoDate: string, opts = dateOptions) => {
      const target = opts.find((d) => d.isoDate === isoDate);
      const firstOpenSlot = target?.slots.find((s) => !s.full);
      if (firstOpenSlot) {
        setSelectedTimeStart(firstOpenSlot.start);
        setSelectedTimeEnd(firstOpenSlot.end);
      }
    },
    [dateOptions],
  );

  const resolvePsychologist = useCallback(
    (id: string): PsychologistProfile | undefined =>
      allPsychologists.find((p) => p.id === id) ?? getPsychologistById(id),
    [allPsychologists],
  );

  useEffect(() => {
    if (searchParams.get('view') === 'sessions') {
      setStage('sessions');
    }
  }, [searchParams]);

  useEffect(() => {
    setShellConfig({
      activeNav: 'care',
      showTopBar: true,
      dateLabel: fullDateLabel,
      onSelectNav: undefined,
    });
  }, [setShellConfig, fullDateLabel]);

  if (!user) {
    return null;
  }

  const firstName = user.piko_nickname?.trim() || getFirstName(user.nama);
  const activeSessionCount = bookings.filter(
    (b) => b.status === 'confirmed' || b.status === 'pending',
  ).length;

  function goStage(next: CareViewStage) {
    setStage(next);
    if (next === 'sessions') {
      setSearchParams({ view: 'sessions' }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function preparePsychologist(psy: PsychologistProfile) {
    const psyDates = buildCareDateOptions(todayIso, psy.availability, psy.bookedSlots);
    const openDay = psyDates.find((d) => d.status === 'open') ?? psyDates[0];
    const openSlot = openDay?.slots.find((s) => !s.full);
    setSelectedPsy(psy);
    setSelectedFormat(psy.formats.includes('video') ? 'video' : 'chat');
    setSelectedDateIso(openDay?.isoDate ?? todayIso);
    setSelectedTimeStart(openSlot?.start ?? psy.defaultSlotTime ?? '16:00');
    setSelectedTimeEnd(openSlot?.end ?? '16:50');
    setReschedulingId(null);
  }

  async function handleSubmitBooking() {
    if (!activePsychologist || submittingBooking) return;
    setSubmittingBooking(true);

    try {
      if (reschedulingId) {
        if (!isDemo) {
          try {
            const res = await updateClientCareBooking(reschedulingId, {
              action: 'reschedule',
              format: selectedFormat,
              session_date: selectedDateIso,
              time_start: selectedTimeStart,
              time_end: selectedTimeEnd,
            });
            const mapped = mapApiBookingToView(res.data.booking);
            setApiBookings((prev) => prev.map((b) => (b.id === mapped.id ? mapped : b)));
            void refreshCareApi(true);
            setReschedulingId(null);
            setActiveReceipt(mapped);
            showNotice('Jadwal sesi berhasil diperbarui dan dikirim ke psikolog mitra.');
            goStage('receipt');
            return;
          } catch (err) {
            showNotice(
              err instanceof ApiClientError
                ? err.message
                : 'Gagal memperbarui jadwal sesi. Coba lagi sebentar ya.',
            );
            return;
          }
        }

        const updated = rescheduleCareBooking(reschedulingId, {
          dateIso: selectedDateIso,
          timeStart: selectedTimeStart,
          timeEnd: selectedTimeEnd,
          format: selectedFormat,
        });
        setLocalBookings(loadCareBookings());
        setReschedulingId(null);
        if (updated) {
          setActiveReceipt(updated);
          showNotice('Jadwal sesi berhasil diperbarui dan disinkronkan ke Kalender.');
          goStage('receipt');
        }
        return;
      }

      if (!isDemo) {
        try {
          const res = await createClientCareBooking({
            psychologist_id: activePsychologist.id,
            format: selectedFormat,
            session_date: selectedDateIso,
            time_start: selectedTimeStart,
            time_end: selectedTimeEnd,
            client_note: bookingNote.trim(),
            share_weekly_load: shareWeeklyLoad,
          });
          const mapped = mapApiBookingToView(res.data.booking);
          setApiBookings((prev) => [mapped, ...prev.filter((b) => b.id !== mapped.id)]);
          void refreshCareApi(true);
          setActiveReceipt(mapped);
          setBookingNote('');
          showNotice('Permintaan booking terkirim langsung ke Portal Psikolog Mitra.');
          goStage('receipt');
          return;
        } catch (err) {
          showNotice(
            err instanceof ApiClientError
              ? err.message
              : 'Gagal mengirim permintaan booking ke server. Coba lagi ya.',
          );
          void refreshCareApi(true);
          return;
        }
      }

      const created = createCareBooking({
        psychologistId: activePsychologist.id,
        format: selectedFormat,
        dateIso: selectedDateIso,
        timeStart: selectedTimeStart,
        timeEnd: selectedTimeEnd,
        note: bookingNote,
        shareWeeklyLoad,
      });
      setLocalBookings(loadCareBookings());
      setActiveReceipt(created);
      setBookingNote('');
      showNotice('Permintaan booking terkirim dan otomatis ditambahkan ke Kalender.');
      goStage('receipt');
    } finally {
      setSubmittingBooking(false);
    }
  }

  if (loadingCare && !isDemo) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-[#566562]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#DCE8E6] border-t-[#2F5952]" />
        <p className="text-[13.5px]">Memuat daftar psikolog mitra...</p>
      </div>
    );
  }

  if (stage === 'profile' && activePsychologist) {
    return (
      <CareProfileView
        psychologist={activePsychologist}
        dateOptions={dateOptions}
        selectedFormat={selectedFormat}
        selectedDateIso={selectedDateIso}
        selectedTimeStart={selectedTimeStart}
        timezone={timezone}
        onSelectFormat={setSelectedFormat}
        onSelectDate={(iso) => {
          setSelectedDateIso(iso);
          pickFirstAvailableSlotForDate(iso);
        }}
        onSelectTime={(start, end) => {
          setSelectedTimeStart(start);
          setSelectedTimeEnd(end);
        }}
        onBack={() => goStage('directory')}
        onContinueToSchedule={() => goStage('schedule')}
      />
    );
  }

  if (stage === 'schedule' && activePsychologist) {
    return (
      <CareScheduleView
        psychologist={activePsychologist}
        dateOptions={dateOptions}
        selectedFormat={selectedFormat}
        selectedDateIso={selectedDateIso}
        selectedTimeStart={selectedTimeStart}
        selectedTimeEnd={selectedTimeEnd}
        timezone={timezone}
        isRescheduling={Boolean(reschedulingId)}
        onSelectFormat={setSelectedFormat}
        onSelectDate={(iso) => {
          setSelectedDateIso(iso);
          pickFirstAvailableSlotForDate(iso);
        }}
        onSelectTime={(start, end) => {
          setSelectedTimeStart(start);
          setSelectedTimeEnd(end);
        }}
        onBack={() => goStage(reschedulingId ? 'sessions' : 'profile')}
        onContinue={() => goStage('confirm')}
      />
    );
  }

  if (stage === 'confirm' && activePsychologist) {
    return (
      <CareConfirmView
        psychologist={activePsychologist}
        userEmail={user.email}
        selectedFormat={selectedFormat}
        selectedDateIso={selectedDateIso}
        selectedTimeStart={selectedTimeStart}
        selectedTimeEnd={selectedTimeEnd}
        note={bookingNote}
        shareWeeklyLoad={shareWeeklyLoad}
        timezone={timezone}
        isRescheduling={Boolean(reschedulingId)}
        submitting={submittingBooking}
        onNoteChange={setBookingNote}
        onShareWeeklyLoadChange={setShareWeeklyLoad}
        onBackToSchedule={() => goStage('schedule')}
        onSubmitBooking={() => void handleSubmitBooking()}
      />
    );
  }

  if (stage === 'receipt' && activeReceipt) {
    return (
      <CareReceiptView
        booking={activeReceipt}
        userEmail={user.email}
        timezone={timezone}
        resolvePsychologist={resolvePsychologist}
        onViewDirectory={() => goStage('directory')}
        onOpenSessions={() => goStage('sessions')}
      />
    );
  }

  if (stage === 'sessions') {
    return (
      <CareSessionsView
        bookings={bookings}
        timezone={timezone}
        allowDemoConfirm={isDemo}
        mutatingBookingId={mutatingBookingId}
        resolvePsychologist={resolvePsychologist}
        onBackToDirectory={() => goStage('directory')}
        onViewTicket={(booking) => {
          setActiveReceipt(booking);
          goStage('receipt');
        }}
        onReschedule={(booking) => {
          const psy = resolvePsychologist(booking.psychologistId);
          if (psy) preparePsychologist(psy);
          setSelectedFormat(booking.format);
          setSelectedDateIso(booking.dateIso);
          setSelectedTimeStart(booking.timeStart);
          setSelectedTimeEnd(booking.timeEnd);
          setReschedulingId(booking.id);
          goStage('schedule');
        }}
        onCancel={(bookingId) => {
          if (!isDemo) {
            setMutatingBookingId(bookingId);
            void updateClientCareBooking(bookingId, { action: 'cancel' })
              .then(() => {
                setApiBookings((prev) =>
                  prev.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b)),
                );
                void refreshCareApi(true);
                showNotice('Sesi konseling dibatalkan.');
              })
              .catch((err) => {
                showNotice(
                  err instanceof ApiClientError
                    ? err.message
                    : 'Gagal membatalkan sesi. Coba lagi sebentar.',
                );
              })
              .finally(() => setMutatingBookingId(null));
            return;
          }
          setLocalBookings(updateCareBookingStatus(bookingId, 'cancelled'));
          showNotice('Sesi konseling dibatalkan dan dihapus dari Kalender.');
        }}
        onConfirmDemoStatus={(bookingId) => {
          if (!isDemo) return;
          setLocalBookings(updateCareBookingStatus(bookingId, 'confirmed'));
          showNotice('Status sesi diperbarui menjadi Terkonfirmasi.');
        }}
        onSaveReflection={(bookingId, note) => {
          if (!isDemo) {
            setMutatingBookingId(bookingId);
            void updateClientCareBooking(bookingId, {
              action: 'reflection',
              client_reflection: note,
            })
              .then(() => {
                setApiBookings((prev) =>
                  prev.map((b) => (b.id === bookingId ? { ...b, reflectionNote: note } : b)),
                );
                void refreshCareApi(true);
                showNotice('Catatan pribadi tersimpan.');
              })
              .catch((err) => {
                showNotice(
                  err instanceof ApiClientError
                    ? err.message
                    : 'Gagal menyimpan catatan pribadi.',
                );
              })
              .finally(() => setMutatingBookingId(null));
            return;
          }
          setLocalBookings(saveCareReflection(bookingId, note));
          showNotice('Catatan pribadi tersimpan.');
        }}
        onBookAgain={(psychologistId) => {
          const psy = resolvePsychologist(psychologistId);
          if (psy) {
            preparePsychologist(psy);
            goStage('schedule');
          } else {
            goStage('directory');
          }
        }}
      />
    );
  }

  return (
    <CareDirectoryView
      firstName={firstName}
      todayIso={todayIso}
      timezone={timezone}
      activeSessionCount={activeSessionCount}
      psychologists={allPsychologists}
      onOpenSessions={() => goStage('sessions')}
      onSelectProfile={(psy) => {
        preparePsychologist(psy);
        goStage('profile');
      }}
      onSelectSchedule={(psy) => {
        preparePsychologist(psy);
        goStage('schedule');
      }}
    />
  );
}
