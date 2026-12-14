import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KalenderDayDetailView } from '../components/kalender/KalenderDayDetailView';
import {
  KalenderDayModal,
  type KalenderModalEventInput,
} from '../components/kalender/KalenderDayModal';
import {
  KalenderLeftSidebar,
  type KalenderFilters,
  type KalenderViewMode,
} from '../components/kalender/KalenderLeftSidebar';
import { KalenderMonthView } from '../components/kalender/KalenderMonthView';
import { KalenderWeekView } from '../components/kalender/KalenderWeekView';
import { useAuth } from '../context/AuthContext';
import { useAppShell } from '../layouts/AppLayout';
import { getPlanHistory } from '../lib/api';
import type { PlanHistoryItem } from '../types/api';
import { formatFullIndonesianDate, loadHydrationCount, useTodayIsoDate } from '../utils/dashboardUtils';
import { loadCareBookings } from '../utils/careStorage';
import {
  buildMergedCalendarEvents,
  buildMonthGridDates,
  deleteCustomCalendarEvent,
  getWeekDates,
  loadCustomCalendarEvents,
  parseIsoDateUtc,
  shiftIsoDate,
  upsertCustomCalendarEvent,
  type CalendarEventItem,
} from '../utils/kalenderStorage';
import { normalizeHhmm, normalizeWorkDays } from '../utils/onboardingUtils';
import { loadRehatSessions } from '../utils/rehatStorage';

export function KalenderPage() {
  const { user, onboardingProfile } = useAuth();
  const { setShellConfig, showNotice, historyRevision } = useAppShell();

  const timezone = onboardingProfile?.timezone || user?.timezone || 'Asia/Jakarta';
  const todayIso = useTodayIsoDate(timezone);
  const fullDateLabel = useMemo(() => formatFullIndonesianDate(todayIso), [todayIso]);

  const initialDateObj = useMemo(() => parseIsoDateUtc(todayIso), [todayIso]);
  const [view, setView] = useState<KalenderViewMode>('month');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [miniYear, setMiniYear] = useState<number>(initialDateObj.getUTCFullYear());
  const [miniMonth, setMiniMonth] = useState<number>(initialDateObj.getUTCMonth());
  const prevTodayRef = useRef(todayIso);

  useEffect(() => {
    if (prevTodayRef.current === todayIso) return;
    prevTodayRef.current = todayIso;
    const dt = parseIsoDateUtc(todayIso);
    setSelectedDate(todayIso);
    setMiniYear(dt.getUTCFullYear());
    setMiniMonth(dt.getUTCMonth());
  }, [todayIso]);
  const [plans, setPlans] = useState<PlanHistoryItem[]>([]);
  const [loadingPlans, setLoadingPlans] = useState<boolean>(true);
  const [plansError, setPlansError] = useState<string | null>(null);
  const [customEvents, setCustomEvents] = useState<CalendarEventItem[]>(() =>
    loadCustomCalendarEvents(),
  );
  const [careBookings, setCareBookings] = useState(() => loadCareBookings());
  const [filters, setFilters] = useState<KalenderFilters>({
    fokus: true,
    meeting: true,
    rehat: true,
    care: true,
    showShutdownLine: false,
  });
  const [dayModalDate, setDayModalDate] = useState<string | null>(null);
  const [modalAnchorEl, setModalAnchorEl] = useState<HTMLElement | null>(null);
  const [modalFocusedEvent, setModalFocusedEvent] = useState<CalendarEventItem | null>(null);
  const [modalEditEvent, setModalEditEvent] = useState<CalendarEventItem | null>(null);
  const [modalCreateMode, setModalCreateMode] = useState<boolean>(false);

  useEffect(() => {
    setShellConfig({
      activeNav: 'kalender',
      showTopBar: true,
      dateLabel: fullDateLabel,
      onSelectNav: undefined,
    });
  }, [setShellConfig, fullDateLabel]);

  const fetchCalendarPlans = useCallback(async () => {
    setLoadingPlans(true);
    setPlansError(null);
    try {
      const res = await getPlanHistory({ limit: 60 });
      setPlans(res.data.items);
    } catch {
      setPlans([]);
      setPlansError('Riwayat jadwal harian gagal dimuat. Acara lokalmu tetap tampil.');
    } finally {
      setLoadingPlans(false);
    }
    setCustomEvents(loadCustomCalendarEvents());
    setCareBookings(loadCareBookings());
  }, []);

  useEffect(() => {
    void fetchCalendarPlans();
  }, [fetchCalendarPlans, historyRevision]);

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const monthGridDates = useMemo(
    () => buildMonthGridDates(miniYear, miniMonth),
    [miniYear, miniMonth],
  );

  const visibleDates = useMemo(() => {
    const union = new Set<string>([...weekDates, ...monthGridDates, selectedDate]);
    if (dayModalDate) union.add(dayModalDate);
    return Array.from(union);
  }, [weekDates, monthGridDates, selectedDate, dayModalDate]);

  const allMergedEvents = useMemo(
    () =>
      buildMergedCalendarEvents(
        visibleDates,
        plans,
        customEvents,
        careBookings,
        onboardingProfile,
      ),
    [visibleDates, plans, customEvents, careBookings, onboardingProfile],
  );

  const filteredWeekEvents = useMemo(
    () =>
      allMergedEvents.filter((evt) => {
        if (evt.category === 'fokus' && !filters.fokus) return false;
        if (evt.category === 'meeting' && !filters.meeting) return false;
        if (evt.category === 'rehat' && !filters.rehat) return false;
        if (evt.category === 'care' && !filters.care) return false;
        return true;
      }),
    [allMergedEvents, filters],
  );

  const nextUpcomingEvent = useMemo(() => {
    const candidates = filteredWeekEvents.filter(
      (evt) => evt.source !== 'break' && evt.date >= todayIso,
    );
    return candidates[0] ?? filteredWeekEvents.find((evt) => evt.source !== 'break') ?? null;
  }, [filteredWeekEvents, todayIso]);

  const monthPrefix = `${miniYear}-${String(miniMonth + 1).padStart(2, '0')}-`;
  const monthNonBreakEvents = useMemo(
    () => allMergedEvents.filter((e) => e.source !== 'break' && e.date.startsWith(monthPrefix)),
    [allMergedEvents, monthPrefix],
  );
  const monthCareCount = useMemo(
    () => monthNonBreakEvents.filter((e) => e.category === 'care').length,
    [monthNonBreakEvents],
  );

  const dayPlan = useMemo(
    () => plans.find((p) => p.plan_date === selectedDate) ?? null,
    [plans, selectedDate],
  );
  const dayEvents = useMemo(
    () => allMergedEvents.filter((e) => e.date === selectedDate),
    [allMergedEvents, selectedDate],
  );
  const dayRehatCount = useMemo(
    () => loadRehatSessions().filter((s) => s.date === selectedDate).length,
    [selectedDate, view],
  );
  const dayHydrationCount = useMemo(() => loadHydrationCount(selectedDate), [selectedDate, view]);

  const modalDayPlan = useMemo(
    () => (dayModalDate ? plans.find((p) => p.plan_date === dayModalDate) ?? null : null),
    [plans, dayModalDate],
  );
  const modalDayEvents = useMemo(
    () => (dayModalDate ? allMergedEvents.filter((e) => e.date === dayModalDate) : []),
    [allMergedEvents, dayModalDate],
  );

  const workDays = normalizeWorkDays(onboardingProfile?.work_days);
  const workEnd = normalizeHhmm(onboardingProfile?.work_end, '17:00');

  function syncMiniCalendarToIso(iso: string) {
    const dt = parseIsoDateUtc(iso);
    setMiniYear(dt.getUTCFullYear());
    setMiniMonth(dt.getUTCMonth());
  }

  function handleChangeMiniMonth(delta: number) {
    const dt = new Date(Date.UTC(miniYear, miniMonth + delta, 1));
    setMiniYear(dt.getUTCFullYear());
    setMiniMonth(dt.getUTCMonth());
  }

  function handleSelectDate(iso: string) {
    setSelectedDate(iso);
    syncMiniCalendarToIso(iso);
  }

  function handleShiftWeek(deltaWeeks: number) {
    const nextIso = shiftIsoDate(selectedDate, deltaWeeks * 7);
    setSelectedDate(nextIso);
    syncMiniCalendarToIso(nextIso);
  }

  function handleOpenDayModal(
    iso: string,
    editEvent: CalendarEventItem | null = null,
    anchorEl: HTMLElement | null = null,
    focusedEvent: CalendarEventItem | null = null,
    createMode = false,
  ) {
    if (
      dayModalDate === iso &&
      anchorEl &&
      modalAnchorEl === anchorEl &&
      !editEvent &&
      modalCreateMode === createMode &&
      (focusedEvent?.id ?? null) === (modalFocusedEvent?.id ?? null)
    ) {
      setDayModalDate(null);
      setModalAnchorEl(null);
      setModalFocusedEvent(null);
      setModalEditEvent(null);
      setModalCreateMode(false);
      return;
    }
    setSelectedDate(iso);
    syncMiniCalendarToIso(iso);
    setModalAnchorEl(anchorEl);
    setModalEditEvent(editEvent);
    setModalFocusedEvent(focusedEvent);
    setModalCreateMode(createMode);
    setDayModalDate(iso);
  }

  function handleClickCalendarEvent(
    evt: CalendarEventItem,
    anchorEl: HTMLElement | null = null,
  ) {
    handleOpenDayModal(evt.date, null, anchorEl, evt);
  }

  function handleSaveModalEvent(input: KalenderModalEventInput): CalendarEventItem | undefined {
    const existingIds = new Set(customEvents.map((item) => item.id));
    const updated = upsertCustomCalendarEvent({
      id: input.id,
      title: input.title,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      category: input.category,
      mentalLoad: input.mentalLoad,
      note: input.note,
      subtitleTag:
        input.category === 'meeting'
          ? 'Meeting'
          : input.category === 'fokus'
            ? 'Fokus'
            : input.category === 'care'
              ? 'Sesi Care · Privat'
              : 'Rehat Fisik',
    });
    const saved = input.id
      ? updated.find((item) => item.id === input.id)
      : updated.find((item) => !existingIds.has(item.id)) ?? updated[updated.length - 1];
    setCustomEvents(updated);
    setModalEditEvent(null);
    setModalCreateMode(false);
    if (saved) {
      setModalFocusedEvent(saved);
    }
    showNotice(input.id ? 'Perubahan acara tersimpan di kalender.' : 'Acara baru ditambahkan ke kalender.');
    return saved;
  }

  function handleDeleteModalEvent(eventId: string) {
    const remaining = deleteCustomCalendarEvent(eventId);
    setCustomEvents(remaining);
    setModalEditEvent(null);
    setModalFocusedEvent(null);
    showNotice('Acara dihapus dari kalender.');
  }

  return (
    <div className="flex w-full flex-col gap-5 lg:flex-row lg:items-start">
      <KalenderLeftSidebar
        view={view}
        selectedDate={selectedDate}
        todayIso={todayIso}
        miniYear={miniYear}
        miniMonth={miniMonth}
        onChangeMiniMonth={handleChangeMiniMonth}
        onSelectDate={handleSelectDate}
        filters={filters}
        onToggleFilter={(key) =>
          setFilters((prev) => ({
            ...prev,
            [key]: !prev[key],
          }))
        }
        onboardingProfile={onboardingProfile}
        timezone={timezone}
        nextUpcomingEvent={nextUpcomingEvent}
        monthEventsCount={monthNonBreakEvents.length}
        monthCareCount={monthCareCount}
        dayPlan={dayPlan}
        dayRehatCount={dayRehatCount}
        dayHydrationCount={dayHydrationCount}
        onOpenEventDetail={(evt, anchorEl) => handleClickCalendarEvent(evt, anchorEl ?? null)}
        onOpenTodayDetail={(anchorEl) => handleOpenDayModal(todayIso, null, anchorEl ?? null)}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {loadingPlans && (
          <div
            role="status"
            className="flex items-center justify-between rounded-[10px] border border-[#E5EEEC] bg-white px-4 py-2 text-[12.5px] font-medium text-[#566562]"
          >
            <span>Memuat jadwal harianmu...</span>
          </div>
        )}

        {plansError && !loadingPlans && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#EABEB4] bg-[#FBECE8] px-4 py-2.5 text-[12.5px] font-medium text-[#7D3022]"
          >
            <span>{plansError}</span>
            <button
              type="button"
              onClick={() => void fetchCalendarPlans()}
              className="rounded-[6px] bg-white px-3 py-1 text-[12px] font-bold text-[#7D3022] hover:bg-[#FFF8F6]"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {view === 'month' ? (
          <KalenderMonthView
            year={miniYear}
            monthIndex={miniMonth}
            todayIso={todayIso}
            selectedDate={selectedDate}
            activePopupDate={dayModalDate}
            workDays={workDays}
            events={allMergedEvents}
            onShiftMonth={handleChangeMiniMonth}
            onSwitchView={setView}
            onOpenDayDetail={(iso, anchorEl) => handleOpenDayModal(iso, null, anchorEl ?? null)}
            onClickEvent={(evt, anchorEl) => handleClickCalendarEvent(evt, anchorEl ?? null)}
          />
        ) : view === 'day' ? (
          <KalenderDayDetailView
            selectedDate={selectedDate}
            todayIso={todayIso}
            dayPlan={dayPlan}
            dayEvents={dayEvents}
            rehatCount={dayRehatCount}
            hydrationCount={dayHydrationCount}
            workEnd={workEnd}
            timezone={timezone}
            onSelectDate={handleSelectDate}
            onBackToCalendar={() => setView('month')}
            onEditCustomEvent={(evt, anchorEl) =>
              handleOpenDayModal(evt.date, evt, anchorEl ?? null)
            }
            onOpenAddEvent={(anchorEl) => handleOpenDayModal(selectedDate, null, anchorEl ?? null)}
          />
        ) : (
          <KalenderWeekView
            weekDates={weekDates}
            todayIso={todayIso}
            selectedDate={selectedDate}
            activePopupDate={dayModalDate}
            events={filteredWeekEvents}
            showShutdownLine={filters.showShutdownLine}
            workEnd={workEnd}
            timezone={timezone}
            onShiftWeek={handleShiftWeek}
            onSwitchView={setView}
            onOpenDayDetail={(iso, anchorEl) => handleOpenDayModal(iso, null, anchorEl ?? null)}
            onAddEventForDate={(iso, anchorEl) =>
              handleOpenDayModal(iso, null, anchorEl ?? null, null, true)
            }
            onClickEvent={(evt, anchorEl) => handleClickCalendarEvent(evt, anchorEl ?? null)}
          />
        )}
      </div>

      <KalenderDayModal
        openDate={dayModalDate}
        anchorEl={modalAnchorEl}
        todayIso={todayIso}
        workDays={workDays}
        workEnd={workEnd}
        timezone={timezone}
        onboardingProfile={onboardingProfile}
        dayPlan={modalDayPlan}
        dayEvents={modalDayEvents}
        initialFocusedEvent={modalFocusedEvent}
        initialEditEvent={modalEditEvent}
        initialCreateMode={modalCreateMode}
        onClose={() => {
          setDayModalDate(null);
          setModalAnchorEl(null);
          setModalFocusedEvent(null);
          setModalEditEvent(null);
          setModalCreateMode(false);
        }}
        onSaveEvent={handleSaveModalEvent}
        onDeleteEvent={handleDeleteModalEvent}
        onOpenFullDayView={(iso) => {
          setSelectedDate(iso);
          syncMiniCalendarToIso(iso);
          setView('day');
          setDayModalDate(null);
          setModalAnchorEl(null);
          setModalFocusedEvent(null);
          setModalEditEvent(null);
          setModalCreateMode(false);
        }}
      />
    </div>
  );
}
