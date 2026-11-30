export function toMysqlDateTime(input: string | Date): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    throw new Error('Invalid date value');
  }
  return d.toISOString().slice(0, 23).replace('T', ' ');
}

export function fromMysqlDateTime(value: Date | string | null | undefined): string | null {
  if (value == null) return null;
  if (value instanceof Date) {
    return value.toISOString();
  }
  const normalized = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

export function isValidIanaTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function fromMysqlDateOnly(value: Date | string): string {
  if (typeof value === 'string') {
    return value.slice(0, 10);
  }
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function fromMysqlTimeOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.slice(0, 5);
}

const INDONESIAN_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;

export function getIndonesianDayInfo(yyyyMmDd: string): { dayName: string; isWeekend: boolean } {
  const [yStr, mStr, dStr] = yyyyMmDd.split('-');
  const date = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr)));
  const dow = date.getUTCDay();
  return {
    dayName: INDONESIAN_DAYS[dow] ?? 'Hari',
    isWeekend: dow === 0 || dow === 6,
  };
}

