import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CareConfirmView } from '../components/care/CareConfirmView';
import { CareDirectoryView } from '../components/care/CareDirectoryView';
import { CareProfileView } from '../components/care/CareProfileView';
import { CareReceiptView } from '../components/care/CareReceiptView';
import { CareScheduleView } from '../components/care/CareScheduleView';
import { CareSessionsView } from '../components/care/CareSessionsView';
import { useAuth } from '../context/AuthContext';
import { useAppShell } from '../layouts/AppLayout';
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

export function CarePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, onboardingProfile } = useAuth();
  const { setShellConfig, showNotice } = useAppShell();

  const timezone = onboardingProfile?.timezone || user?.timezone || 'Asia/Jakarta';
  const todayIso = useMemo(() => getTodayIsoDate(timezone), [timezone]);
  const fullDateLabel = useMemo(() => formatFullIndonesianDate(todayIso), [todayIso]);
  const dateOptions = useMemo(() => buildCareDateOptions(todayIso), [todayIso]);
  const firstOpenDate = useMemo(
    () => dateOptions.find((d) => d.status === 'open')?.isoDate ?? todayIso,
    [dateOptions, todayIso],
  );

  const [stage, setStage] = useState<CareViewStage>(() =>
    searchParams.get('view') === 'sessions' ? 'sessions' : 'directory',
  );
  const [bookings, setBookings] = useState<CareBooking[]>(() => loadCareBookings());
  const [selectedPsy, setSelectedPsy] = useState<PsychologistProfile>(
    () => PSYCHOLOGIST_CATALOG[0]!,
  );
  const [selectedFormat, setSelectedFormat] = useState<CareSessionFormat>('video');
  const [selectedDateIso, setSelectedDateIso] = useState<string>(firstOpenDate);
  const [selectedTimeStart, setSelectedTimeStart] = useState<string>('16:00');
  const [selectedTimeEnd, setSelectedTimeEnd] = useState<string>('16:50');
  const [bookingNote, setBookingNote] = useState<string>('');
  const [shareWeeklyLoad, setShareWeeklyLoad] = useState<boolean>(
    () => loadSettingsPrefs().privacy.shareWeeklyLoadWithCare,
  );
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<CareBooking | null>(null);

  useEffect(() => {
    if (searchParams.get('view') === 'sessions') {
      setStage('sessions');
    }
  }, [searchParams]);

  useEffect(() => {
    setShellConfig({
      activeNav: 'care',
      showTopBar: stage !== 'directory',
      dateLabel: fullDateLabel,
      onSelectNav: undefined,
    });
  }, [setShellConfig, stage, fullDateLabel]);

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
  }

  function preparePsychologist(psy: PsychologistProfile) {
    setSelectedPsy(psy);
    setSelectedFormat(psy.formats.includes('video') ? 'video' : 'chat');
    setSelectedDateIso(firstOpenDate);
    setSelectedTimeStart('16:00');
    setSelectedTimeEnd('16:50');
    setReschedulingId(null);
  }

  function handleSubmitBooking() {
    if (reschedulingId) {
      const updated = rescheduleCareBooking(reschedulingId, {
        dateIso: selectedDateIso,
        timeStart: selectedTimeStart,
        timeEnd: selectedTimeEnd,
        format: selectedFormat,
      });
      setBookings(loadCareBookings());
      setReschedulingId(null);
      if (updated) {
        setActiveReceipt(updated);
        showNotice('Jadwal sesi berhasil diperbarui dan disinkronkan ke Kalender.');
        goStage('receipt');
      }
      return;
    }

    const created = createCareBooking({
      psychologistId: selectedPsy.id,
      format: selectedFormat,
      dateIso: selectedDateIso,
      timeStart: selectedTimeStart,
      timeEnd: selectedTimeEnd,
      note: bookingNote,
      shareWeeklyLoad,
    });
    setBookings(loadCareBookings());
    setActiveReceipt(created);
    setBookingNote('');
    showNotice('Permintaan booking terkirim dan otomatis ditambahkan ke Kalender.');
    goStage('receipt');
  }

  if (stage === 'profile') {
    return (
      <CareProfileView
        psychologist={selectedPsy}
        dateOptions={dateOptions}
        selectedFormat={selectedFormat}
        selectedDateIso={selectedDateIso}
        selectedTimeStart={selectedTimeStart}
        timezone={timezone}
        onSelectFormat={setSelectedFormat}
        onSelectDate={setSelectedDateIso}
        onSelectTime={(start, end) => {
          setSelectedTimeStart(start);
          setSelectedTimeEnd(end);
        }}
        onBack={() => goStage('directory')}
        onContinueToSchedule={() => goStage('schedule')}
      />
    );
  }

  if (stage === 'schedule') {
    return (
      <CareScheduleView
        psychologist={selectedPsy}
        dateOptions={dateOptions}
        selectedFormat={selectedFormat}
        selectedDateIso={selectedDateIso}
        selectedTimeStart={selectedTimeStart}
        selectedTimeEnd={selectedTimeEnd}
        timezone={timezone}
        onSelectFormat={setSelectedFormat}
        onSelectDate={setSelectedDateIso}
        onSelectTime={(start, end) => {
          setSelectedTimeStart(start);
          setSelectedTimeEnd(end);
        }}
        onBack={() => goStage(reschedulingId ? 'sessions' : 'profile')}
        onContinue={() => goStage('confirm')}
      />
    );
  }

  if (stage === 'confirm') {
    return (
      <CareConfirmView
        psychologist={selectedPsy}
        userEmail={user.email}
        selectedFormat={selectedFormat}
        selectedDateIso={selectedDateIso}
        selectedTimeStart={selectedTimeStart}
        selectedTimeEnd={selectedTimeEnd}
        note={bookingNote}
        shareWeeklyLoad={shareWeeklyLoad}
        timezone={timezone}
        onNoteChange={setBookingNote}
        onShareWeeklyLoadChange={setShareWeeklyLoad}
        onBackToSchedule={() => goStage('schedule')}
        onSubmitBooking={handleSubmitBooking}
      />
    );
  }

  if (stage === 'receipt' && activeReceipt) {
    return (
      <CareReceiptView
        booking={activeReceipt}
        userEmail={user.email}
        timezone={timezone}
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
        onBackToDirectory={() => goStage('directory')}
        onViewTicket={(booking) => {
          setActiveReceipt(booking);
          goStage('receipt');
        }}
        onReschedule={(booking) => {
          const psy = getPsychologistById(booking.psychologistId);
          if (psy) setSelectedPsy(psy);
          setSelectedFormat(booking.format);
          setSelectedDateIso(booking.dateIso);
          setSelectedTimeStart(booking.timeStart);
          setSelectedTimeEnd(booking.timeEnd);
          setReschedulingId(booking.id);
          goStage('schedule');
        }}
        onCancel={(bookingId) => {
          setBookings(updateCareBookingStatus(bookingId, 'cancelled'));
          showNotice('Sesi konseling dibatalkan dan dihapus dari Kalender.');
        }}
        onConfirmDemoStatus={(bookingId) => {
          setBookings(updateCareBookingStatus(bookingId, 'confirmed'));
          showNotice('Status sesi diperbarui menjadi Terkonfirmasi.');
        }}
        onSaveReflection={(bookingId, note) => {
          setBookings(saveCareReflection(bookingId, note));
          showNotice('Catatan pribadi tersimpan.');
        }}
        onBookAgain={(psychologistId) => {
          const psy = getPsychologistById(psychologistId);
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
