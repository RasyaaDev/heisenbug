import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type {
  CareBookingPsychologistDto,
  CareSessionFormat,
  SharedLoadDayPoint,
  UpdatePsychologistBookingPayload,
} from '../../types/api';
import { formatCareFullDate, formatSlotShortDate } from '../../utils/careStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import {
  getBookingStatusStyle,
  getClientAvatarUrl,
  getLoadBarColor,
  getLoadLevelLabel,
} from './psychologistHelpers';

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

interface CurvePoint {
  x: number;
  y: number;
  index: number;
  point: SharedLoadDayPoint;
}

const CURVE_WIDTH = 560;
const CURVE_HEIGHT = 156;
const CURVE_PLOT_TOP = 24;
const CURVE_PLOT_BOTTOM = 134;
const Y_SCALE_LEVELS = [5, 4, 3, 2, 1] as const;

function normalizeMeetingUrl(raw: string): string | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  return /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
}

function getDefaultMeetingLink(booking: CareBookingPsychologistDto): string {
  const slug = booking.ref_code.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
  return booking.meeting_link ?? `https://meet.uwind.app/care/${slug}`;
}

function getBookingSyncKey(booking: CareBookingPsychologistDto | null): string | null {
  if (!booking) return null;
  return [
    booking.id,
    booking.updated_at ?? '',
    booking.status,
    booking.meeting_link ?? '',
    booking.psychologist_response_note,
    booking.clinical_notes,
  ].join('|');
}

function xForPointIndex(index: number, total: number): number {
  if (total <= 1) return CURVE_WIDTH / 2;
  const step = CURVE_WIDTH / total;
  return step * (index + 0.5);
}

function yForLoadLevel(level: number): number {
  const clamped = Math.max(1, Math.min(5, level));
  return CURVE_PLOT_BOTTOM - ((clamped - 1) / 4) * (CURVE_PLOT_BOTTOM - CURVE_PLOT_TOP);
}

function buildSmoothCurvePath(points: CurvePoint[]): string {
  const first = points[0];
  if (!first) return '';
  if (points.length === 1) {
    const left = Math.max(12, first.x - 48);
    const right = Math.min(CURVE_WIDTH - 12, first.x + 48);
    return `M ${left.toFixed(1)} ${first.y.toFixed(1)} Q ${first.x.toFixed(1)} ${(first.y - 3).toFixed(1)} ${right.toFixed(1)} ${first.y.toFixed(1)}`;
  }
  let d = `M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p1 = points[i];
    const p2 = points[i + 1];
    if (!p1 || !p2) continue;
    const p0 = points[Math.max(0, i - 1)] ?? p1;
    const p3 = points[Math.min(points.length - 1, i + 2)] ?? p2;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.max(CURVE_PLOT_TOP, Math.min(CURVE_PLOT_BOTTOM, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.max(CURVE_PLOT_TOP, Math.min(CURVE_PLOT_BOTTOM, p2.y - (p3.y - p1.y) / 6));

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function pickDefaultPeakDate(booking: CareBookingPsychologistDto | null): string | null {
  const snapshot = booking?.shared_load_snapshot;
  if (!booking?.share_weekly_load || !snapshot || snapshot.points.length === 0) return null;
  if (snapshot.peak_day) {
    const byPeakDay = snapshot.points.find(
      (pt) => pt.day_label === snapshot.peak_day && pt.load_level === snapshot.peak_load,
    );
    if (byPeakDay) return byPeakDay.date;
    const byLabel = snapshot.points.find((pt) => pt.day_label === snapshot.peak_day);
    if (byLabel) return byLabel.date;
  }
  let best = snapshot.points[0]!;
  for (const pt of snapshot.points) {
    if (pt.load_level >= best.load_level) {
      best = pt;
    }
  }
  return best.date;
}

function FormatIcon({ format }: { format: CareSessionFormat }) {
  if (format === 'video') {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="6.5" width="13" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.9" />
        <path
          d="M16 10.2L21 7.5V16.5L16 13.8V10.2Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 6.5A2.5 2.5 0 0 1 7.5 4H16.5A2.5 2.5 0 0 1 19 6.5V13.5A2.5 2.5 0 0 1 16.5 16H10L6 19.5V16H7.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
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
  const svgGradId = useId().replace(/:/g, '');
  const strokeGradientId = `psyLoadStroke-${svgGradId}`;
  const fillGradientId = `psyLoadFill-${svgGradId}`;

  const [filter, setFilter] = useState<BookingFilter>(filterHint?.filter ?? 'all');
  const [formatFilter, setFormatFilter] = useState<'all' | CareSessionFormat>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId ?? bookings[0]?.id ?? null,
  );
  const [selectedDayDate, setSelectedDayDate] = useState<string | null>(null);

  const [meetingLinkDraft, setMeetingLinkDraft] = useState('');
  const [responseNoteDraft, setResponseNoteDraft] = useState('');
  const [clinicalNotesDraft, setClinicalNotesDraft] = useState('');
  const [syncedBookingKey, setSyncedBookingKey] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmDeclineId, setConfirmDeclineId] = useState<string | null>(null);

  const listRef = useRef<HTMLElement | null>(null);
  const detailRef = useRef<HTMLElement | null>(null);
  const selectedBookingRef = useRef<CareBookingPsychologistDto | null>(null);
  const prevBookingIdRef = useRef<string | null>(null);
  const prevSyncKeyRef = useRef<string | null>(null);
  const baselineRef = useRef<{ meeting: string; response: string; clinical: string }>({
    meeting: '',
    response: '',
    clinical: '',
  });
  const pendingSaveBookingIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (filterHint) {
      setFilter(filterHint.filter);
    }
  }, [filterHint]);

  useEffect(() => {
    if (!confirmDeclineId) return;
    const t = window.setTimeout(() => setConfirmDeclineId(null), 6000);
    return () => window.clearTimeout(t);
  }, [confirmDeclineId]);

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
      if (formatFilter !== 'all' && b.format !== formatFilter) return false;
      if (q) {
        const hay = `${b.client_name} ${b.client_email} ${b.ref_code} ${b.client_note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, filter, formatFilter, query]);

  const selectedBooking = useMemo(
    () => filtered.find((b) => b.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId],
  );

  const currentBookingKey = getBookingSyncKey(selectedBooking);
  selectedBookingRef.current = selectedBooking;

  useEffect(() => {
    const activeBooking = selectedBookingRef.current;
    if (!activeBooking) {
      prevBookingIdRef.current = null;
      prevSyncKeyRef.current = null;
      baselineRef.current = { meeting: '', response: '', clinical: '' };
      setSyncedBookingKey(null);
      setSelectedDayDate(null);
      setCopiedLink(false);
      setConfirmDeclineId(null);
      return;
    }

    const nextMeeting = getDefaultMeetingLink(activeBooking);
    const nextResponse = activeBooking.psychologist_response_note;
    const nextClinical = activeBooking.clinical_notes;

    const switchedBooking = prevBookingIdRef.current !== activeBooking.id;
    const forceSyncAfterSave = pendingSaveBookingIdRef.current === activeBooking.id;
    const serverChanged = prevSyncKeyRef.current !== currentBookingKey;

    if (switchedBooking) {
      setMeetingLinkDraft(nextMeeting);
      setResponseNoteDraft(nextResponse);
      setClinicalNotesDraft(nextClinical);
      setSelectedDayDate(pickDefaultPeakDate(activeBooking));
      setCopiedLink(false);
      setConfirmDeclineId(null);
      prevBookingIdRef.current = activeBooking.id;
      prevSyncKeyRef.current = currentBookingKey;
      baselineRef.current = {
        meeting: nextMeeting,
        response: nextResponse,
        clinical: nextClinical,
      };
      setSyncedBookingKey(currentBookingKey);
      return;
    }

    if (forceSyncAfterSave) {
      pendingSaveBookingIdRef.current = null;
      setMeetingLinkDraft(nextMeeting);
      setResponseNoteDraft(nextResponse);
      setClinicalNotesDraft(nextClinical);
      setConfirmDeclineId(null);
      prevSyncKeyRef.current = currentBookingKey;
      baselineRef.current = {
        meeting: nextMeeting,
        response: nextResponse,
        clinical: nextClinical,
      };
      setSyncedBookingKey(currentBookingKey);
      return;
    }

    if (serverChanged) {
      const prevBase = baselineRef.current;
      setMeetingLinkDraft((cur) => (cur === prevBase.meeting ? nextMeeting : cur));
      setResponseNoteDraft((cur) => (cur === prevBase.response ? nextResponse : cur));
      setClinicalNotesDraft((cur) => (cur === prevBase.clinical ? nextClinical : cur));
      prevSyncKeyRef.current = currentBookingKey;
      baselineRef.current = {
        meeting: nextMeeting,
        response: nextResponse,
        clinical: nextClinical,
      };
      setSyncedBookingKey(currentBookingKey);
    }
  }, [currentBookingKey]);

  const hasUnsavedChanges = useMemo(() => {
    if (!selectedBooking || syncedBookingKey !== currentBookingKey) return false;
    if (selectedBooking.status === 'pending' || selectedBooking.status === 'confirmed') {
      if (meetingLinkDraft !== getDefaultMeetingLink(selectedBooking)) return true;
      if (responseNoteDraft !== selectedBooking.psychologist_response_note) return true;
    }
    if (selectedBooking.status === 'confirmed' || selectedBooking.status === 'completed') {
      if (clinicalNotesDraft !== selectedBooking.clinical_notes) return true;
    }
    return false;
  }, [
    selectedBooking,
    syncedBookingKey,
    currentBookingKey,
    meetingLinkDraft,
    responseNoteDraft,
    clinicalNotesDraft,
  ]);

  const counts = useMemo(
    () => ({
      all: bookings.length,
      pending: bookings.filter((b) => b.status === 'pending').length,
      confirmed: bookings.filter((b) => b.status === 'confirmed').length,
      completed: bookings.filter((b) => b.status === 'completed').length,
      closed: bookings.filter((b) => b.status === 'declined' || b.status === 'cancelled').length,
    }),
    [bookings],
  );

  const statusTabs: Array<{ id: BookingFilter; label: string; count: number; dotColor: string }> = [
    { id: 'all', label: 'Semua', count: counts.all, dotColor: '#2F5952' },
    { id: 'pending', label: 'Menunggu', count: counts.pending, dotColor: '#C28A2E' },
    { id: 'confirmed', label: 'Terkonfirmasi', count: counts.confirmed, dotColor: '#2F5952' },
    { id: 'completed', label: 'Selesai', count: counts.completed, dotColor: '#566562' },
    { id: 'closed', label: 'Ditolak/Batal', count: counts.closed, dotColor: '#A84831' },
  ];

  const loadSnapshot =
    selectedBooking?.share_weekly_load &&
    selectedBooking.shared_load_snapshot &&
    selectedBooking.shared_load_snapshot.points.length > 0
      ? selectedBooking.shared_load_snapshot
      : null;

  const curvePoints = useMemo<CurvePoint[]>(() => {
    if (!loadSnapshot) return [];
    const total = loadSnapshot.points.length;
    return loadSnapshot.points.map((point, index) => ({
      x: xForPointIndex(index, total),
      y: yForLoadLevel(point.load_level),
      index,
      point,
    }));
  }, [loadSnapshot]);

  const curvePath = useMemo(() => buildSmoothCurvePath(curvePoints), [curvePoints]);

  const areaPath = useMemo(() => {
    const first = curvePoints[0];
    const last = curvePoints[curvePoints.length - 1];
    if (!first || !last || !curvePath) return '';
    const floorY = CURVE_PLOT_BOTTOM + 14;
    if (curvePoints.length === 1) {
      const left = Math.max(12, first.x - 48);
      const right = Math.min(CURVE_WIDTH - 12, first.x + 48);
      return `${curvePath} L ${right.toFixed(1)} ${floorY} L ${left.toFixed(1)} ${floorY} Z`;
    }
    return `${curvePath} L ${last.x.toFixed(1)} ${floorY} L ${first.x.toFixed(1)} ${floorY} Z`;
  }, [curvePoints, curvePath]);

  const activeCurvePoint = useMemo<CurvePoint | null>(() => {
    if (curvePoints.length === 0) return null;
    if (selectedDayDate) {
      const matched = curvePoints.find((cp) => cp.point.date === selectedDayDate);
      if (matched) return matched;
    }
    const peakDate = pickDefaultPeakDate(selectedBooking);
    if (peakDate) {
      const matchedPeak = curvePoints.find((cp) => cp.point.date === peakDate);
      if (matchedPeak) return matchedPeak;
    }
    return curvePoints[0] ?? null;
  }, [curvePoints, selectedDayDate, selectedBooking]);

  async function handleCopyLink(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      return;
    }
  }

  async function submitBookingUpdate(
    bookingId: string,
    payload: UpdatePsychologistBookingPayload,
  ) {
    pendingSaveBookingIdRef.current = bookingId;
    try {
      await onUpdateBooking(bookingId, payload);
    } catch {
      pendingSaveBookingIdRef.current = null;
    }
  }

  function handleSelectRow(bookingId: string) {
    setSelectedId(bookingId);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.requestAnimationFrame(() => {
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  function handleScrollBackToList() {
    listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleResetFilters() {
    setQuery('');
    setFilter('all');
    setFormatFilter('all');
  }

  function handleCurveKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (curvePoints.length === 0) return;
    const currentIdx = activeCurvePoint ? activeCurvePoint.index : 0;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = curvePoints[Math.min(curvePoints.length - 1, currentIdx + 1)];
      if (next) setSelectedDayDate(next.point.date);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = curvePoints[Math.max(0, currentIdx - 1)];
      if (prev) setSelectedDayDate(prev.point.date);
    }
  }

  const trimmedMeetingDraft = meetingLinkDraft.trim();
  const canCopyMeetingLink = trimmedMeetingDraft.length > 0;
  const isMutatingSelected = selectedBooking ? mutatingId === selectedBooking.id : false;
  const hasActiveFilter = query.trim().length > 0 || filter !== 'all' || formatFilter !== 'all';

  const showClientResponseForm =
    selectedBooking?.status === 'pending' || selectedBooking?.status === 'confirmed';
  const showSavedResponseSummary =
    selectedBooking !== null &&
    !showClientResponseForm &&
    (Boolean(selectedBooking.psychologist_response_note) || Boolean(selectedBooking.meeting_link));
  const showClinicalNotes =
    selectedBooking?.status === 'confirmed' || selectedBooking?.status === 'completed';
  const showActionCard = showClientResponseForm || showSavedResponseSummary || showClinicalNotes;

  return (
    <div className="flex w-full flex-col">
      <div>
        <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#111817]">
          Permintaan &amp; Sesi
        </h1>

        <div className="mt-3.5 flex flex-wrap items-center gap-2 rounded-[16px] border border-[#DCE8E4] bg-white p-1.5 sm:flex-nowrap sm:rounded-full sm:px-3">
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
              role="searchbox"
              aria-label="Cari klien atau kode booking Care"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari klien atau #UW-CARE..."
              className="h-10 w-full min-w-0 rounded-[10px] border border-transparent bg-transparent px-1.5 text-[13.5px] text-[#111817] placeholder:text-[#5C6E6A] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:h-9"
            />
            {query.trim().length > 0 && (
              <button
                type="button"
                aria-label="Hapus kata kunci pencarian"
                onClick={() => setQuery('')}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-transparent text-[#5E6E6B] transition-colors hover:bg-[#EEF4F2] hover:text-[#111817] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:h-8 sm:w-8"
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            )}
          </div>

          <div className="hidden h-6 w-px bg-[#E5EEEC] sm:block" />

          <select
            aria-label="Filter format sesi"
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value as 'all' | CareSessionFormat)}
            className="min-h-[44px] rounded-[10px] border border-transparent bg-transparent px-2.5 text-[12.5px] font-semibold text-[#111817] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:h-9 sm:min-h-0"
          >
            <option value="all">Semua Format</option>
            <option value="video">Video Call</option>
            <option value="chat">Chat Terstruktur</option>
          </select>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full border border-[#DCE8E4] bg-[#F7FAF9] px-4 text-[12.5px] font-semibold text-[#234A42] transition-colors hover:bg-[#E8F3EE] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:h-9 sm:min-h-0"
            >
              Reset Filter
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Filter status sesi"
          className="mt-3 flex flex-wrap items-center gap-2"
        >
          {statusTabs.map((tab) => {
            const active = filter === tab.id;
            const highlightPending = tab.id === 'pending' && tab.count > 0 && !active;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:h-9 sm:min-h-0 ${
                  active
                    ? 'border-[#2F5952] bg-[#2F5952] text-white'
                    : 'border-[#DDE8E4] bg-white text-[#111817] hover:bg-[#F5FAF8]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: active ? '#F2D08B' : tab.dotColor }}
                />
                <span>{tab.label}</span>
                <span
                  className={`font-uwind-mono text-[11.5px] font-semibold ${
                    active
                      ? 'text-white/90'
                      : highlightPending
                        ? 'text-[#7A5216]'
                        : 'text-[#566562]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
        <aside
          ref={listRef}
          aria-label="Antrean sesi klien"
          className="rounded-[20px] border border-[#E3ECEA] bg-[#F7FAF9]/75 p-3.5"
        >
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="text-[13px] font-bold text-[#111817]">Antrean</h2>
            <span className="font-uwind-mono text-[12px] font-medium text-[#566562]">
              {filtered.length} sesi
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="mt-3 flex flex-col items-center rounded-[16px] border border-dashed border-[#D4E4DE] bg-white px-5 py-10 text-center">
              <p className="text-[13.5px] font-semibold text-[#111817]">Tidak ada sesi</p>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#D4E4DE] bg-[#F7FAF9] px-4 text-[12.5px] font-semibold text-[#234A42] transition-colors hover:bg-[#E8F3EE] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:h-9 sm:min-h-0"
                >
                  Reset Filter
                </button>
              )}
            </div>
          ) : (
            <div className="mt-3 max-h-[680px] space-y-2.5 overflow-y-auto pr-0.5">
              {filtered.map((item) => {
                const active = selectedBooking?.id === item.id;
                const statusStyle = getBookingStatusStyle(item.status);
                const avatarSrc = getClientAvatarUrl(item.client_id || item.client_name);
                const itemHasSnapshot =
                  item.share_weekly_load &&
                  item.shared_load_snapshot &&
                  item.shared_load_snapshot.points.length > 0;
                const avgLoad = itemHasSnapshot ? item.shared_load_snapshot!.average_load : null;
                const accentColor = item.status === 'pending' ? '#C28A2E' : '#2F5952';

                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    onClick={() => handleSelectRow(item.id)}
                    className={`relative flex w-full flex-col overflow-hidden rounded-[16px] border p-3.5 text-left transition-all focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 ${
                      active
                        ? 'border-[#2F5952] bg-white shadow-[0_6px_18px_-12px_rgba(24,52,46,0.35)] ring-1 ring-[#2F5952]/15'
                        : 'border-[#E3ECEA] bg-white/90 hover:border-[#BFD5CD] hover:bg-white'
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: accentColor }}
                        className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full"
                      />
                    )}

                    <div className="flex items-start gap-2.5">
                      <img
                        src={avatarSrc}
                        alt=""
                        aria-hidden="true"
                        className="h-10 w-10 shrink-0 rounded-[12px] border border-[#DCE8E4] bg-[#EFF5F1] object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-[13.5px] font-bold text-[#111817]">
                            {item.client_name}
                          </p>
                          <span
                            style={{
                              backgroundColor: statusStyle.bg,
                              borderColor: statusStyle.border,
                              color: statusStyle.ink,
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold"
                          >
                            <span
                              aria-hidden="true"
                              style={{ backgroundColor: statusStyle.dot }}
                              className="h-1.5 w-1.5 rounded-full"
                            />
                            {statusStyle.shortLabel}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-uwind-mono text-[11px] font-medium text-[#566562]">
                          {item.ref_code}
                        </p>
                      </div>
                    </div>

                    <p className="mt-2 truncate font-uwind-mono text-[11.5px] font-medium text-[#4B5B58]">
                      {formatSlotShortDate(item.session_date)} · {item.time_start} {tzLabel} ·{' '}
                      {item.format === 'video' ? 'Video' : 'Chat'}
                      {avgLoad !== null ? ` · Beban ${avgLoad}/5` : ''}
                    </p>

                    {item.client_note.trim().length > 0 && (
                      <p className="mt-1.5 line-clamp-1 text-[11.5px] leading-[17px] text-[#566562]">
                        {item.client_note}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {selectedBooking ? (
          <section ref={detailRef} className="flex min-w-0 flex-col space-y-4">
            <div className="lg:hidden">
              <button
                type="button"
                onClick={handleScrollBackToList}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#DCE8E4] bg-white px-4 text-[13px] font-semibold text-[#234A42] transition-colors hover:bg-[#EFF5F1] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M15 18L9 12L15 6"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Kembali ke daftar sesi</span>
              </button>
            </div>

            <article className="overflow-hidden rounded-[20px] border border-[#E3ECEA] bg-white">
              <div className="border-b border-[#EAF1EE] bg-gradient-to-r from-[#F4FAF7] via-[#F9FCFB] to-[#FFFFFF] px-5 py-4 sm:px-6">
                <div className="flex min-w-0 items-start gap-3.5">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[14px] border border-[#D4E4DE] bg-white p-0.5">
                    <img
                      src={getClientAvatarUrl(
                        selectedBooking.client_id || selectedBooking.client_name,
                      )}
                      alt={selectedBooking.client_name}
                      className="h-full w-full rounded-[11px] object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {(() => {
                        const style = getBookingStatusStyle(selectedBooking.status);
                        return (
                          <span
                            style={{
                              backgroundColor: style.bg,
                              borderColor: style.border,
                              color: style.ink,
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold"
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
                      <span className="font-uwind-mono text-[12px] font-medium text-[#566562]">
                        {selectedBooking.ref_code}
                      </span>
                      {hasUnsavedChanges && (
                        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#7A5216]">
                          <span
                            aria-hidden="true"
                            className="h-1.5 w-1.5 rounded-full bg-[#C28A2E]"
                          />
                          Belum disimpan
                        </span>
                      )}
                    </div>

                    <h2 className="mt-1.5 truncate text-[20px] font-bold tracking-[-0.015em] text-[#111817]">
                      {selectedBooking.client_name}
                    </h2>
                    <p className="truncate text-[13px] text-[#566562]">
                      {selectedBooking.client_email}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3.5 p-5 sm:px-6">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-[12px] border border-[#E6EFEC] bg-[#F8FBFA] px-4 py-2.5 text-[13px]">
                  <span className="font-semibold text-[#111817]">
                    {formatCareFullDate(selectedBooking.session_date)}
                  </span>
                  <span className="font-uwind-mono font-semibold text-[#2F5952]">
                    {selectedBooking.time_start} - {selectedBooking.time_end} {tzLabel}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#354643]">
                    <span className="text-[#2F5952]">
                      <FormatIcon format={selectedBooking.format} />
                    </span>
                    <span>
                      {selectedBooking.format === 'video' ? 'Video Call' : 'Chat Terstruktur'}
                    </span>
                  </span>
                </div>

                <div className="rounded-[14px] border border-[#E9E3D7] border-l-[3px] border-l-[#2F5952] bg-[#FCFBF7] px-4 py-3">
                  <p className="text-[12px] font-semibold text-[#356059]">Catatan Klien</p>
                  <p
                    className={`mt-1 text-[13.5px] leading-[21px] ${
                      selectedBooking.client_note.trim() ? 'text-[#2B3A37]' : 'text-[#566562]'
                    }`}
                  >
                    {selectedBooking.client_note.trim()
                      ? selectedBooking.client_note
                      : 'Tidak ada catatan awal.'}
                  </p>
                </div>
              </div>
            </article>

            <article className="rounded-[20px] border border-[#E3ECEA] bg-white p-5 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[15px] font-bold tracking-[-0.01em] text-[#111817]">
                  Beban Mental 7 Hari
                </h3>
                {loadSnapshot && (
                  <span className="font-uwind-mono text-[12.5px] font-semibold text-[#566562]">
                    Rata-rata {loadSnapshot.average_load}/5
                  </span>
                )}
              </div>

              {loadSnapshot ? (
                <div className="mt-3.5 rounded-[16px] border border-[#E6EFEC] bg-[#FCFDFD] p-4">
                  <div className="flex items-stretch">
                    <div
                      aria-hidden="true"
                      className="relative w-6 shrink-0 select-none border-r border-[#DCE8E4] pr-2 text-right font-uwind-mono text-[11px] font-semibold text-[#566562]"
                    >
                      {Y_SCALE_LEVELS.map((level) => {
                        const pct = (yForLoadLevel(level) / CURVE_HEIGHT) * 100;
                        return (
                          <span
                            key={level}
                            style={{ top: `${pct}%` }}
                            className="absolute right-2 -translate-y-1/2 leading-none"
                          >
                            {level}
                          </span>
                        );
                      })}
                    </div>

                    <div
                      role="region"
                      aria-label="Kurva interaktif beban mental 7 hari"
                      onKeyDown={handleCurveKeyDown}
                      className="relative h-[168px] min-w-0 flex-1 select-none"
                    >
                      <svg
                        viewBox={`0 0 ${CURVE_WIDTH} ${CURVE_HEIGHT}`}
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        className="pointer-events-none block h-full w-full"
                      >
                        <defs>
                          <linearGradient id={strokeGradientId} x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#356059" />
                            <stop offset="52%" stopColor="#C87429" />
                            <stop offset="100%" stopColor="#2F5952" />
                          </linearGradient>
                          <linearGradient id={fillGradientId} x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor="#2F5952" stopOpacity="0.16" />
                            <stop offset="100%" stopColor="#2F5952" stopOpacity="0.01" />
                          </linearGradient>
                        </defs>

                        {Y_SCALE_LEVELS.map((level) => {
                          const yLine = yForLoadLevel(level);
                          return (
                            <line
                              key={level}
                              x1={0}
                              y1={yLine}
                              x2={CURVE_WIDTH}
                              y2={yLine}
                              stroke="#E6EFEC"
                              strokeWidth="1"
                              strokeDasharray="4 4"
                              vectorEffect="non-scaling-stroke"
                            />
                          );
                        })}

                        {areaPath && <path d={areaPath} fill={`url(#${fillGradientId})`} />}
                        {curvePath && (
                          <path
                            d={curvePath}
                            fill="none"
                            stroke={`url(#${strokeGradientId})`}
                            strokeWidth="3"
                            strokeLinecap="round"
                            vectorEffect="non-scaling-stroke"
                          />
                        )}
                      </svg>

                      {activeCurvePoint && (
                        <div
                          aria-hidden="true"
                          style={{
                            left: `${((activeCurvePoint.index + 0.5) / Math.max(1, curvePoints.length)) * 100}%`,
                          }}
                          className="pointer-events-none absolute bottom-2 top-2 -translate-x-1/2 border-l border-dashed border-[#8EA9A1]"
                        />
                      )}

                      {curvePoints.map((cp) => {
                        const total = Math.max(1, curvePoints.length);
                        const leftPct = ((cp.index + 0.5) / total) * 100;
                        const topPct = (cp.y / CURVE_HEIGHT) * 100;
                        const isFocused = activeCurvePoint?.point.date === cp.point.date;
                        const nodeColor = getLoadBarColor(cp.point.load_level);
                        const levelLabel = getLoadLevelLabel(cp.point.load_level);

                        return (
                          <button
                            key={cp.point.date}
                            type="button"
                            aria-pressed={isFocused}
                            aria-label={`${cp.point.day_label}, ${formatSlotShortDate(cp.point.date)}: skala ${cp.point.load_level} dari 5, ${levelLabel}`}
                            onClick={() => setSelectedDayDate(cp.point.date)}
                            style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                            className="group absolute z-20 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-transparent focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30"
                          >
                            <span
                              style={{
                                backgroundColor: isFocused ? '#FFFFFF' : nodeColor,
                                borderColor: isFocused ? nodeColor : '#FFFFFF',
                              }}
                              className={`block rounded-full border-2 shadow-xs transition-transform ${
                                isFocused
                                  ? 'h-4 w-4 scale-105'
                                  : 'h-3 w-3 group-hover:scale-125'
                              }`}
                            />
                          </button>
                        );
                      })}

                      {activeCurvePoint && (() => {
                        const total = Math.max(1, curvePoints.length);
                        const leftPct = ((activeCurvePoint.index + 0.5) / total) * 100;
                        const topPct = (activeCurvePoint.y / CURVE_HEIGHT) * 100;
                        const horizontalShift =
                          leftPct < 14
                            ? '-translate-x-[18%]'
                            : leftPct > 86
                              ? '-translate-x-[82%]'
                              : '-translate-x-1/2';
                        const verticalShift =
                          activeCurvePoint.point.load_level >= 5
                            ? 'translate-y-[14px]'
                            : '-translate-y-[calc(100%+12px)]';

                        return (
                          <div
                            aria-hidden="true"
                            style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                            className={`pointer-events-none absolute z-30 inline-flex items-center gap-1 rounded-full bg-[#16312C] px-2.5 py-1 font-uwind-mono text-[11px] font-bold text-white shadow-sm ${horizontalShift} ${verticalShift}`}
                          >
                            <span>{activeCurvePoint.point.load_level}/5</span>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  <div
                    style={{
                      gridTemplateColumns: `repeat(${Math.max(1, curvePoints.length)}, minmax(0, 1fr))`,
                    }}
                    className="mt-3 grid gap-1.5 sm:pl-6"
                  >
                    {curvePoints.map((cp) => {
                      const isFocused = activeCurvePoint?.point.date === cp.point.date;
                      const isHeavy = cp.point.load_level >= 4;
                      const levelLabel = getLoadLevelLabel(cp.point.load_level);
                      return (
                        <button
                          key={cp.point.date}
                          type="button"
                          aria-pressed={isFocused}
                          aria-label={`Pilih ${cp.point.day_label}: beban ${cp.point.load_level} dari 5 (${levelLabel})`}
                          onClick={() => setSelectedDayDate(cp.point.date)}
                          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-[11px] border px-1 py-1.5 transition-colors focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:min-h-[40px] ${
                            isFocused
                              ? isHeavy
                                ? 'border-[#C87429] bg-[#FBF2E0]'
                                : 'border-[#2F5952] bg-[#E8F3EE]'
                              : 'border-[#E6EFEC] bg-white hover:border-[#BFD5CD] hover:bg-[#F7FAF9]'
                          }`}
                        >
                          <span
                            className={`text-[11px] font-bold ${
                              isFocused
                                ? isHeavy
                                  ? 'text-[#7A5216]'
                                  : 'text-[#234A42]'
                                : 'text-[#4B5B58]'
                            }`}
                          >
                            {cp.point.day_label}
                          </span>
                          <span className="font-uwind-mono text-[11px] font-bold text-[#111817]">
                            {cp.point.load_level}/5
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-[13px] text-[#566562]">
                  Klien tidak membagikan skor beban 7 hari.
                </p>
              )}
            </article>

            {showActionCard && (
              <article className="space-y-5 rounded-[20px] border border-[#E3ECEA] bg-white p-5 sm:px-6">
                {(showClientResponseForm || showSavedResponseSummary) && (
                  <div>
                    <h3 className="text-[15px] font-bold tracking-[-0.01em] text-[#111817]">
                      Tautan &amp; Pesan Klien
                    </h3>

                    {showClientResponseForm ? (
                      <>
                        <div className="mt-3.5 grid grid-cols-1 gap-4 xl:grid-cols-2">
                          <div>
                            <label
                              htmlFor="psy-meeting-link"
                              className="block text-[12.5px] font-semibold text-[#111817]"
                            >
                              Link ruang sesi
                            </label>
                            <div className="mt-1.5 flex items-center gap-2">
                              <input
                                id="psy-meeting-link"
                                type="url"
                                value={meetingLinkDraft}
                                onChange={(e) => setMeetingLinkDraft(e.target.value)}
                                placeholder="https://meet.uwind.app/care/..."
                                className="min-h-[44px] min-w-0 flex-1 rounded-[11px] border border-[#9DB3AE] bg-white px-3.5 font-uwind-mono text-[12.5px] text-[#111817] placeholder:text-[#5E6E6B] transition-colors focus:border-[#2F5952] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:h-10 sm:min-h-0"
                              />
                              {canCopyMeetingLink && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopyLink(
                                      normalizeMeetingUrl(meetingLinkDraft) ?? trimmedMeetingDraft,
                                    )
                                  }
                                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[11px] border border-[#D4E4DE] bg-white px-3.5 text-[12.5px] font-semibold text-[#234A42] transition-colors hover:bg-[#EFF5F1] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:h-10 sm:min-h-0"
                                >
                                  {copiedLink ? (
                                    <>
                                      <svg
                                        width="14"
                                        height="14"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        aria-hidden="true"
                                      >
                                        <path
                                          d="M5 13L9.5 17.5L19 7"
                                          stroke="currentColor"
                                          strokeWidth="2.1"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      </svg>
                                      <span>Tersalin</span>
                                    </>
                                  ) : (
                                    <>
                                      <svg
                                        width="14"
                                        height="14"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        aria-hidden="true"
                                      >
                                        <rect
                                          x="9"
                                          y="9"
                                          width="11"
                                          height="11"
                                          rx="2"
                                          stroke="currentColor"
                                          strokeWidth="1.9"
                                        />
                                        <path
                                          d="M6 15H5A2 2 0 0 1 3 13V5A2 2 0 0 1 5 3H13A2 2 0 0 1 15 5V6"
                                          stroke="currentColor"
                                          strokeWidth="1.9"
                                          strokeLinecap="round"
                                        />
                                      </svg>
                                      <span>Salin</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="psy-response-note"
                              className="block text-[12.5px] font-semibold text-[#111817]"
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
                              className="mt-1.5 min-h-[44px] w-full rounded-[11px] border border-[#9DB3AE] bg-white px-3.5 text-[13px] text-[#111817] placeholder:text-[#5E6E6B] transition-colors focus:border-[#2F5952] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:h-10 sm:min-h-0"
                            />
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5 border-t border-[#EDF3F1] pt-4">
                          {selectedBooking.status === 'pending' && (
                            <>
                              {confirmDeclineId === selectedBooking.id ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isMutatingSelected}
                                    onClick={() => setConfirmDeclineId(null)}
                                    className="inline-flex min-h-[44px] items-center justify-center rounded-[11px] border border-[#D4E4DE] bg-white px-4 text-[13px] font-semibold text-[#234A42] transition-colors hover:bg-[#EFF5F1] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 disabled:opacity-50 sm:h-10 sm:min-h-0"
                                  >
                                    Batal
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isMutatingSelected}
                                    onClick={() => {
                                      setConfirmDeclineId(null);
                                      void submitBookingUpdate(selectedBooking.id, {
                                        status: 'declined',
                                        psychologist_response_note:
                                          responseNoteDraft.trim() ||
                                          'Mohon maaf, slot ini bentrok dengan jadwal praktik lain. Silakan pilih slot alternatif.',
                                      });
                                    }}
                                    className="inline-flex min-h-[44px] items-center justify-center rounded-[11px] bg-[#8E3427] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#752B1B] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 disabled:opacity-50 sm:h-10 sm:min-h-0"
                                  >
                                    {isMutatingSelected ? 'Menolak...' : 'Yakin Tolak Sesi?'}
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isMutatingSelected}
                                  onClick={() => setConfirmDeclineId(selectedBooking.id)}
                                  className="inline-flex min-h-[44px] items-center justify-center rounded-[11px] border border-[#F0D4CE] bg-[#FDF2F0] px-4 text-[13px] font-semibold text-[#8E3427] transition-colors hover:bg-[#F7DDD8] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 disabled:opacity-50 sm:h-10 sm:min-h-0"
                                >
                                  Tolak Permintaan
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={isMutatingSelected}
                                onClick={() => {
                                  const normalized = normalizeMeetingUrl(meetingLinkDraft);
                                  if (normalized) setMeetingLinkDraft(normalized);
                                  void submitBookingUpdate(selectedBooking.id, {
                                    status: 'confirmed',
                                    meeting_link: normalized,
                                    psychologist_response_note: responseNoteDraft.trim(),
                                  });
                                }}
                                className="inline-flex min-h-[44px] items-center justify-center rounded-[11px] bg-[#2F5952] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#234A42] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 disabled:opacity-50 sm:h-10 sm:min-h-0"
                              >
                                {isMutatingSelected ? 'Menyimpan...' : 'Konfirmasi & Kirim Tautan'}
                              </button>
                            </>
                          )}

                          {selectedBooking.status === 'confirmed' && (
                            <>
                              <button
                                type="button"
                                disabled={isMutatingSelected}
                                onClick={() => {
                                  const normalized = normalizeMeetingUrl(meetingLinkDraft);
                                  if (normalized) setMeetingLinkDraft(normalized);
                                  void submitBookingUpdate(selectedBooking.id, {
                                    meeting_link: normalized,
                                    psychologist_response_note: responseNoteDraft.trim(),
                                    clinical_notes: clinicalNotesDraft.trim(),
                                  });
                                }}
                                className="inline-flex min-h-[44px] items-center justify-center rounded-[11px] border border-[#D4E4DE] bg-white px-4 text-[13px] font-semibold text-[#234A42] transition-colors hover:bg-[#EFF5F1] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 disabled:opacity-50 sm:h-10 sm:min-h-0"
                              >
                                {isMutatingSelected ? 'Menyimpan...' : 'Simpan Tautan & Pesan'}
                              </button>
                              <button
                                type="button"
                                disabled={isMutatingSelected}
                                onClick={() =>
                                  void submitBookingUpdate(selectedBooking.id, {
                                    status: 'completed',
                                    psychologist_response_note: responseNoteDraft.trim(),
                                    clinical_notes: clinicalNotesDraft.trim(),
                                  })
                                }
                                className="inline-flex min-h-[44px] items-center justify-center rounded-[11px] bg-[#2F5952] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#234A42] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 disabled:opacity-50 sm:h-10 sm:min-h-0"
                              >
                                {isMutatingSelected ? 'Menyimpan...' : 'Tandai Sesi Selesai'}
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="mt-3 space-y-1.5 rounded-[14px] border border-[#E6EFEC] bg-[#F8FBFA] px-4 py-3">
                        {selectedBooking.psychologist_response_note && (
                          <p className="text-[13px] leading-[20px] text-[#354643]">
                            {selectedBooking.psychologist_response_note}
                          </p>
                        )}
                        {selectedBooking.meeting_link && (
                          <p className="truncate font-uwind-mono text-[12px] text-[#566562]">
                            {selectedBooking.meeting_link}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {showClinicalNotes && (
                  <div className="rounded-[16px] border border-[#D8E7E1] bg-[#F4FAF7] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="psy-clinical-notes"
                        className="text-[13.5px] font-bold text-[#111817]"
                      >
                        Catatan Klinis Privat
                      </label>
                      <span className="font-uwind-mono text-[11.5px] font-medium text-[#566562]">
                        {clinicalNotesDraft.length}/3000
                      </span>
                    </div>

                    <textarea
                      id="psy-clinical-notes"
                      rows={4}
                      maxLength={3000}
                      value={clinicalNotesDraft}
                      onChange={(e) => setClinicalNotesDraft(e.target.value)}
                      placeholder="Tulis catatan sesi..."
                      className="mt-2.5 w-full resize-none rounded-[12px] border border-[#9DB3AE] bg-white p-3.5 text-[13.5px] leading-[21px] text-[#111817] placeholder:text-[#5E6E6B] transition-colors focus:border-[#2F5952] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30"
                    />

                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2.5">
                      <button
                        type="button"
                        disabled={isMutatingSelected}
                        onClick={() =>
                          void submitBookingUpdate(selectedBooking.id, {
                            clinical_notes: clinicalNotesDraft.trim(),
                          })
                        }
                        className="inline-flex min-h-[44px] items-center justify-center rounded-[11px] bg-[#2F5952] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#234A42] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 disabled:opacity-50 sm:h-10 sm:min-h-0"
                      >
                        {isMutatingSelected ? 'Menyimpan...' : 'Simpan Catatan Klinis'}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            )}
          </section>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-[#D4E4DE] bg-[#F8FBFA] px-6 py-16 text-center">
            <p className="text-[14px] font-semibold text-[#566562]">
              {filtered.length === 0 ? 'Tidak ada sesi' : 'Pilih sesi untuk melihat detail'}
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-3.5 inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#D4E4DE] bg-white px-4 text-[12.5px] font-semibold text-[#234A42] transition-colors hover:bg-[#EFF5F1] focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30 sm:h-9 sm:min-h-0"
              >
                Reset Filter
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
