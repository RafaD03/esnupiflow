import type { AppState, CalendarEvent, Subject } from '../types';
import { CATEGORY_META } from './constants';

function escapeIcsText(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function toIcsLocalDateTime(dateStr: string, timeStr: string): string {
  const [y, m, d] = dateStr.split('-');
  const [hh, mm] = timeStr.split(':');
  return `${y}${m}${d}T${hh}${mm}00`;
}

function toIcsUtcStamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * Generates an RFC 5545 compliant .ics file with VALARM reminders and RRULEs.
 * Compatible with Google Calendar, Apple Calendar, Outlook, and mobile OS alarms.
 */
export function generateICS(
  events: CalendarEvent[],
  subjects: Subject[],
  calendarName = 'esnupiflow'
): string {
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const dtStamp = toIcsUtcStamp();

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//esnupiflow//Organizador Universitario Inteligente//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  for (const ev of events) {
    if (ev.status === 'cancelled') continue;
    const subject = ev.subjectId ? subjectMap.get(ev.subjectId) : undefined;
    const catLabel = CATEGORY_META[ev.category]?.label || ev.category;
    const summary = subject ? `[${subject.code || subject.name}] ${ev.title}` : ev.title;
    const descParts = [
      `Categoría: ${catLabel}`,
      subject ? `Asignatura: ${subject.name}` : '',
      ev.objective ? `Objetivo: ${ev.objective}` : '',
      ev.description || '',
    ].filter(Boolean);

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@esnupiflow.app`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART:${toIcsLocalDateTime(ev.date, ev.startTime)}`);
    lines.push(`DTEND:${toIcsLocalDateTime(ev.date, ev.endTime)}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    if (descParts.length > 0) {
      lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
    }
    lines.push(`CATEGORIES:${escapeIcsText(catLabel)}`);

    if (ev.recurrence !== 'none') {
      let rrule = '';
      if (ev.recurrence === 'daily') rrule = 'FREQ=DAILY';
      if (ev.recurrence === 'weekly') rrule = 'FREQ=WEEKLY';
      if (ev.recurrence === 'weekdays') rrule = 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR';
      if (rrule) {
        if (ev.recurrenceEndDate) {
          const until = ev.recurrenceEndDate.replace(/-/g, '') + 'T235959';
          rrule += `;UNTIL=${until}`;
        }
        lines.push(`RRULE:${rrule}`);
      }
    }

    if (ev.alarmEnabled) {
      const offset = Math.max(0, ev.alarmOffsetMinutes || 0);
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push(`DESCRIPTION:${escapeIcsText(`Recordatorio esnupiflow: ${summary}`)}`);
      lines.push(`TRIGGER:-PT${offset}M`);
      lines.push('END:VALARM');
    }

    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Validates an imported JSON backup file before restoring AppState.
 */
export function validateBackupData(raw: unknown): { valid: boolean; error?: string; data?: AppState } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'El archivo no contiene un objeto JSON válido.' };
  }
  const obj = raw as Partial<AppState>;
  if (!Array.isArray(obj.years) || obj.years.length === 0) {
    return { valid: false, error: 'La copia de seguridad no contiene cursos académicos válidos.' };
  }
  if (!Array.isArray(obj.subjects) || !Array.isArray(obj.events) || !Array.isArray(obj.tasks)) {
    return { valid: false, error: 'Faltan estructuras principales (asignaturas, eventos o tareas).' };
  }
  if (!obj.activeYearId || !obj.years.some((y) => y.id === obj.activeYearId)) {
    obj.activeYearId = obj.years[0].id;
  }
  return { valid: true, data: obj as AppState };
}
