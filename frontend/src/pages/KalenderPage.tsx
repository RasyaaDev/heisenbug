import { useEffect, useMemo, useState } from 'react';
import { KalenderDayDetailView } from '../components/kalender/KalenderDayDetailView';
import {
  KalenderEventFormView,
  type KalenderEventFormState,
} from '../components/kalender/KalenderEventFormView';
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
import { formatFullIndonesianDate, getTodayIsoDate, loadHydrationCount } from '../utils/dashboardUtils';
import { loadCareBookings } from '../utils/careStorage';
import {
  buildMergedCalendarEvents,
  buildMonthGridDates,
  deleteCustomCalendarEvent,
  getWeekDates,
  hhmmToMinutes,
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
  const todayIso = useMemo(() => getTodayIsoDate(timezone), [timezone]);
  const fullDateLabel = useMemo(() => formatFullIndonesianDate(todayIso), [todayIso]);

  const initialDateObj = useMemo(() => parseIsoDateUtc(todayIso), [todayIso]);
  const [view, setView] = useState<KalenderViewMode>('week');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [miniYear, setMiniYear] = useState<number>(initialDateObj.getUTCFullYear());
  const [miniMonth, setMiniMonth] = useState<number>(initialDateObj.getUTCMonth());
  const [plans, setPlans] = useState<PlanHistoryItem[]>([]);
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
  const [formState, setFormState] = useState<KalenderEventFormState>({
    title: '',
    date: todayIso,
    startTime: '15:30',
    endTime: '16:15',
    category: 'meeting',
    mentalLoad: 3,
    note: '',
  });
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setShellConfig({
      activeNav: 'kalender',
      showTopBar: true,
      dateLabel: fullDateLabel,
      onSelectNav: undefined,
    });
  }, [setShellConfig, fullDateLabel]);

  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        const res = await getPlanHistory({ limit: 60 });
        if (active) setPlans(res.data.items);
      } catch {
        if (active) setPlans([]);
      }
      if (active) {
        setCustomEvents(loadCustomCalendarEvents());
        setCareBookings(loadCareBookings());
      }
    }
    void loadData();
    return () => {
      active = false;
    };
  }, [historyRevision]);

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const monthGridDates = useMemo(
    () => buildMonthGridDates(miniYear, miniMonth),
    [miniYear, miniMonth],
  );

  const visibleDates = useMemo(() => {
    const union = new Set<string>([...weekDates, ...monthGridDates, selectedDate]);
    return Array.from(union);
  }, [weekDates, monthGridDates, selectedDate]);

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
    if (view === 'add' || view === 'edit') {
      setFormState((prev) => ({ ...prev, date: iso }));
    }
  }

  function handleShiftWeek(deltaWeeks: number) {
    const nextIso = shiftIsoDate(selectedDate, deltaWeeks * 7);
    setSelectedDate(nextIso);
    syncMiniCalendarToIso(nextIso);
  }

  function handleOpenAddEvent(initialDate?: string) {
    const targetDate = initialDate ?? selectedDate;
    setFormError(null);
    setFormState({
      title: '',
      date: targetDate,
      startTime: '15:30',
      endTime: '16:15',
      category: 'meeting',
      mentalLoad: 3,
      note: '',
    });
    setView('add');
  }

  function handleOpenEditEvent(evt: CalendarEventItem) {
    if (evt.source !== 'custom') {
      setSelectedDate(evt.date);
      syncMiniCalendarToIso(evt.date);
      setView('day');
      return;
    }
    setFormError(null);
    setFormState({
      id: evt.id,
      title: evt.title,
      date: evt.date,
      startTime: evt.startTime,
      endTime: evt.endTime,
      category: evt.category,
      mentalLoad: evt.mentalLoad,
      note: evt.note,
    });
    setSelectedDate(evt.date);
    syncMiniCalendarToIso(evt.date);
    setView('edit');
  }

  function handleSaveEvent() {
    const cleanedTitle = formState.title.trim();
    if (cleanedTitle.length < 2) {
      setFormError('Judul acara minimal 2 karakter ya.');
      return;
    }
    if (hhmmToMinutes(formState.endTime) <= hhmmToMinutes(formState.startTime)) {
      setFormError('Jam selesai harus lebih lambat dari jam mulai.');
      return;
    }

    const updated = upsertCustomCalendarEvent({
      id: view === 'edit' ? formState.id : undefined,
      title: cleanedTitle,
      date: formState.date,
      startTime: formState.startTime,
      endTime: formState.endTime,
      category: formState.category,
      mentalLoad: formState.mentalLoad,
      note: formState.note.trim(),
      subtitleTag:
        formState.category === 'meeting'
          ? 'Meeting'
          : formState.category === 'fokus'
            ? 'Fokus'
            : formState.category === 'care'
              ? 'Sesi Care · Privat'
              : 'Rehat Fisik',
    });
    setCustomEvents(updated);
    setSelectedDate(formState.date);
    syncMiniCalendarToIso(formState.date);
    showNotice(view === 'edit' ? 'Perubahan acara tersimpan di kalender.' : 'Acara baru ditambahkan ke kalender.');
    setView('week');
  }

  function handleDeleteEvent() {
    if (!formState.id) return;
    const remaining = deleteCustomCalendarEvent(formState.id);
    setCustomEvents(remaining);
    showNotice('Acara dihapus dari kalender.');
    setView('week');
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
        draftPreview={{
          title: formState.title,
          date: formState.date,
          startTime: formState.startTime,
          endTime: formState.endTime,
          category: formState.category,
          mentalLoad: formState.mentalLoad,
        }}
        onOpenEventDetail={handleOpenEditEvent}
        onOpenTodayDetail={() => {
          setSelectedDate(todayIso);
          syncMiniCalendarToIso(todayIso);
          setView('day');
        }}
      />

      {view === 'month' ? (
        <KalenderMonthView
          year={miniYear}
          monthIndex={miniMonth}
          todayIso={todayIso}
          workDays={workDays}
          events={allMergedEvents}
          onShiftMonth={handleChangeMiniMonth}
          onSwitchView={setView}
          onOpenAddEvent={() => handleOpenAddEvent()}
          onOpenDayDetail={(iso) => {
            setSelectedDate(iso);
            syncMiniCalendarToIso(iso);
            setView('day');
          }}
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
          onSelectDate={(iso) => {
            setSelectedDate(iso);
            syncMiniCalendarToIso(iso);
          }}
          onBackToCalendar={() => setView('week')}
          onEditCustomEvent={handleOpenEditEvent}
          onOpenAddEvent={() => handleOpenAddEvent(selectedDate)}
        />
      ) : view === 'add' || view === 'edit' ? (
        <KalenderEventFormView
          mode={view}
          form={formState}
          todayIso={todayIso}
          timezone={timezone}
          errorMessage={formError}
          onChange={(patch) => {
            setFormError(null);
            setFormState((prev) => ({ ...prev, ...patch }));
          }}
          onSubmit={handleSaveEvent}
          onCancel={() => setView('week')}
          onDelete={view === 'edit' ? handleDeleteEvent : undefined}
        />
      ) : (
        <KalenderWeekView
          weekDates={weekDates}
          todayIso={todayIso}
          selectedDate={selectedDate}
          events={filteredWeekEvents}
          showShutdownLine={filters.showShutdownLine}
          workEnd={workEnd}
          timezone={timezone}
          onShiftWeek={handleShiftWeek}
          onSwitchView={setView}
          onOpenAddEvent={() => handleOpenAddEvent()}
          onOpenDayDetail={(iso) => {
            setSelectedDate(iso);
            syncMiniCalendarToIso(iso);
            setView('day');
          }}
          onClickEvent={handleOpenEditEvent}
        />
      )}
    </div>
  );
}
