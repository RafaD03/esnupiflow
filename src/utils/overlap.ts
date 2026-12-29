import type { CalendarEvent, FixedCommitment } from '../types';
import { getDayOfWeek, minutesToTime, timeToMinutes } from './date';

export interface TimeInterval {
  start: number; // minutes from 00:00
  end: number;   // minutes from 00:00
}

export interface EventInstance extends CalendarEvent {
  instanceDate: string; // YYYY-MM-DD (same as date for non-recurring)
  isRecurringInstance: boolean;
}

/**
 * Checks if a CalendarEvent occurs on `targetDate` (YYYY-MM-DD).
 */
export function eventOccursOnDate(event: CalendarEvent, targetDate: string): boolean {
  if (event.status === 'cancelled') return false;
  if (event.date === targetDate) return true;
  if (event.recurrence === 'none') return false;
  if (targetDate < event.date) return false;
  if (event.recurrenceEndDate && targetDate > event.recurrenceEndDate) return false;

  const targetDow = getDayOfWeek(targetDate);
  const originDow = getDayOfWeek(event.date);

  if (event.recurrence === 'daily') return true;
  if (event.recurrence === 'weekdays') return targetDow >= 1 && targetDow <= 5;
  if (event.recurrence === 'weekly') return targetDow === originDow;

  return false;
}

/**
 * Returns all calendar event instances occurring on `targetDate`, sorted by startTime.
 */
export function getEventsForDate(
  events: CalendarEvent[],
  targetDate: string
): EventInstance[] {
  const result: EventInstance[] = [];
  for (const ev of events) {
    if (eventOccursOnDate(ev, targetDate)) {
      result.push({
        ...ev,
        instanceDate: targetDate,
        isRecurringInstance: ev.date !== targetDate,
      });
    }
  }
  return result.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
}

/**
 * Returns true if two intervals [s1, e1) and [s2, e2) strictly overlap.
 */
export function intervalsOverlap(a: TimeInterval, b: TimeInterval): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Finds existing events overlapping a proposed date/startTime/endTime.
 */
export function findOverlappingEvents(
  events: CalendarEvent[],
  date: string,
  startTime: string,
  endTime: string,
  excludeEventId?: string
): EventInstance[] {
  const candidate: TimeInterval = {
    start: timeToMinutes(startTime),
    end: timeToMinutes(endTime),
  };
  if (candidate.end <= candidate.start) return [];

  const dayEvents = getEventsForDate(events, date);
  return dayEvents.filter((ev) => {
    if (excludeEventId && ev.id === excludeEventId) return false;
    return intervalsOverlap(candidate, {
      start: timeToMinutes(ev.startTime),
      end: timeToMinutes(ev.endTime),
    });
  });
}

/**
 * Finds all pairs of overlapping events on a given date.
 */
export function detectOverlapsOnDate(
  events: CalendarEvent[],
  date: string
): Array<{ a: EventInstance; b: EventInstance }> {
  const list = getEventsForDate(events, date);
  const pairs: Array<{ a: EventInstance; b: EventInstance }> = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (
        intervalsOverlap(
          { start: timeToMinutes(a.startTime), end: timeToMinutes(a.endTime) },
          { start: timeToMinutes(b.startTime), end: timeToMinutes(b.endTime) }
        )
      ) {
        pairs.push({ a, b });
      }
    }
  }
  return pairs;
}

/**
 * Merges overlapping or adjacent intervals into sorted disjoint blocks.
 */
export function mergeIntervals(intervals: TimeInterval[]): TimeInterval[] {
  const valid = intervals
    .filter((iv) => iv.end > iv.start)
    .map((iv) => ({
      start: Math.max(0, iv.start),
      end: Math.min(1440, iv.end),
    }))
    .sort((a, b) => a.start - b.start);

  if (valid.length === 0) return [];
  const merged: TimeInterval[] = [valid[0]];
  for (let i = 1; i < valid.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = valid[i];
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

/**
 * Computes free time intervals within [dayStart, dayEnd] after subtracting blocked intervals.
 */
export function computeFreeIntervals(
  blocked: TimeInterval[],
  dayStart = 0,
  dayEnd = 1440
): TimeInterval[] {
  const merged = mergeIntervals(blocked);
  const free: TimeInterval[] = [];
  let cursor = dayStart;

  for (const b of merged) {
    if (b.end <= dayStart) continue;
    if (b.start >= dayEnd) break;
    const clampedStart = Math.max(b.start, dayStart);
    const clampedEnd = Math.min(b.end, dayEnd);
    if (clampedStart > cursor) {
      free.push({ start: cursor, end: clampedStart });
    }
    cursor = Math.max(cursor, clampedEnd);
  }

  if (cursor < dayEnd) {
    free.push({ start: cursor, end: dayEnd });
  }
  return free;
}

/**
 * Suggests the next non-overlapping slot on `date` for a desired duration starting at/after `afterTime`.
 */
export function suggestNextFreeSlot(
  events: CalendarEvent[],
  commitments: FixedCommitment[],
  date: string,
  durationMins: number,
  afterTime = '08:00',
  latestEnd = '22:30',
  excludeEventId?: string
): { startTime: string; endTime: string } | null {
  const dow = getDayOfWeek(date);
  const blocked: TimeInterval[] = [];

  for (const ev of getEventsForDate(events, date)) {
    if (excludeEventId && ev.id === excludeEventId) continue;
    blocked.push({ start: timeToMinutes(ev.startTime), end: timeToMinutes(ev.endTime) });
  }

  for (const c of commitments) {
    if (!c.enabled || !c.daysOfWeek.includes(dow)) continue;
    blocked.push({ start: timeToMinutes(c.startTime), end: timeToMinutes(c.endTime) });
  }

  const dayStart = timeToMinutes(afterTime);
  const dayEnd = timeToMinutes(latestEnd);
  const free = computeFreeIntervals(blocked, dayStart, dayEnd);

  for (const slot of free) {
    if (slot.end - slot.start >= durationMins) {
      return {
        startTime: minutesToTime(slot.start),
        endTime: minutesToTime(slot.start + durationMins),
      };
    }
  }
  return null;
}
