/**
 * Timezone-safe local date & time utilities.
 * All date strings use YYYY-MM-DD in the user's LOCAL timezone (never UTC-shifted).
 */

export function pad2(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

export function toLocalDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = pad2(date.getMonth() + 1);
  const d = pad2(date.getDate());
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function parseLocalDateTime(dateStr: string, timeStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
}

export function addDays(dateStr: string, days: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + days);
  return toLocalDateStr(dt);
}

export function daysBetween(fromDateStr: string, toDateStr: string): number {
  const a = parseLocalDate(fromDateStr);
  const b = parseLocalDate(toDateStr);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function getDayOfWeek(dateStr: string): number {
  return parseLocalDate(dateStr).getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
}

/** Returns Monday of the week containing `dateStr` */
export function startOfWeekMonday(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return toLocalDateStr(dt);
}

export function getWeekDates(anchorDateStr: string): string[] {
  const monday = startOfWeekMonday(anchorDateStr);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Returns 42 dates (6 full Monday-Sunday weeks) for a month calendar grid */
export function getMonthGridDates(year: number, monthIndex0: number): {
  dateStr: string;
  inCurrentMonth: boolean;
}[] {
  const firstOfMonth = new Date(year, monthIndex0, 1);
  const firstStr = toLocalDateStr(firstOfMonth);
  const gridStart = startOfWeekMonday(firstStr);
  return Array.from({ length: 42 }, (_, i) => {
    const dateStr = addDays(gridStart, i);
    const dt = parseLocalDate(dateStr);
    return {
      dateStr,
      inCurrentMonth: dt.getMonth() === monthIndex0,
    };
  });
}

export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function durationMinutes(startTime: string, endTime: string): number {
  const diff = timeToMinutes(endTime) - timeToMinutes(startTime);
  return diff > 0 ? diff : 0;
}

export function formatDuration(minutes: number): string {
  if (minutes <= 0) return '0 min';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

export function formatHoursDecimal(minutes: number): string {
  return `${(minutes / 60).toFixed(1)} h`;
}

export function formatSpanishDate(dateStr: string, includeYear = false): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(includeYear ? { year: 'numeric' } : {}),
  });
}

export function formatShortDate(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatMonthYear(year: number, monthIndex0: number): string {
  const dt = new Date(year, monthIndex0, 1);
  const raw = dt.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function isDateInRange(dateStr: string, startStr: string, endStr: string): boolean {
  return dateStr >= startStr && dateStr <= endStr;
}

export function getLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
  } catch {
    return 'Local';
  }
}

export function getCurrentTimeStr(): string {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}
