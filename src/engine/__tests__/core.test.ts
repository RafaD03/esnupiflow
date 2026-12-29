import { describe, expect, it } from 'vitest';
import type { CalendarEvent, FixedCommitment, HolidayRange, Subject } from '../../types';
import { createDefaultPreferences } from '../../utils/constants';
import { addDays, durationMinutes, startOfWeekMonday } from '../../utils/date';
import { calculateSubjectGrade, calculateWeightedGPA } from '../../utils/grades';
import { generateICS, validateBackupData } from '../../utils/ics';
import { detectOverlapsOnDate, eventOccursOnDate, findOverlappingEvents, suggestNextFreeSlot } from '../../utils/overlap';
import { generateSmartSchedule, redistributeMissedItems } from '../scheduler';

const sampleSubjects: Subject[] = [
  {
    id: 's1',
    yearId: 'y1',
    name: 'Algoritmos',
    code: 'ALG',
    semester: 'Semestre 1',
    credits: 6,
    difficulty: 5,
    priority: 'critical',
    targetGrade: 8.5,
    color: '#7C6CF0',
    topics: [
      { id: 't1', unit: 'Tema 1', title: 'Grafos', completed: false, estimatedMinutes: 180, studiedMinutes: 0 },
    ],
    assessments: [
      { id: 'a1', title: 'Parcial 1', type: 'exam', date: '2026-10-10', weight: 40, convocatoria: 'Continua', grade: 8.0, completed: true },
      { id: 'a2', title: 'Examen Final', type: 'exam', date: '2026-11-05', weight: 60, convocatoria: 'Ordinaria', grade: null, completed: false },
    ],
  },
  {
    id: 's2',
    yearId: 'y1',
    name: 'Historia del Arte',
    code: 'HAR',
    semester: 'Semestre 1',
    credits: 3,
    difficulty: 2,
    priority: 'low',
    targetGrade: 9.0,
    color: '#5B9A8B',
    topics: [],
    assessments: [
      { id: 'a3', title: 'Trabajo', type: 'delivery', date: '2026-10-12', weight: 100, convocatoria: 'Continua', grade: 9.5, completed: true },
    ],
  },
];

describe('StudyFlow Core Domain & Intelligence Engine', () => {
  it('computes weighted subject grade, needed remaining score, and credit-weighted GPA', () => {
    const s1Grade = calculateSubjectGrade(sampleSubjects[0]);
    expect(s1Grade.currentAverage).toBe(8.0);
    expect(s1Grade.evaluatedWeight).toBe(40);
    expect(s1Grade.remainingWeight).toBe(60);
    // Needed on 60% to reach 8.5 when 40% is 8.0 (3.2 pts): (8.5 - 3.2) / 0.6 = 8.83
    expect(s1Grade.neededAverageForTarget).toBeCloseTo(8.83, 2);

    const gpa = calculateWeightedGPA(sampleSubjects);
    // (8.0 * 6 + 9.5 * 3) / 9 = 76.5 / 9 = 8.5
    expect(gpa.weightedAverage).toBe(8.5);
    expect(gpa.totalCredits).toBe(9);
  });

  it('handles local dates cleanly without UTC off-by-one shifts', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
    expect(startOfWeekMonday('2026-11-01')).toBe('2026-10-26'); // Nov 1 2026 is Sunday -> Mon Oct 26
    expect(durationMinutes('09:30', '11:00')).toBe(90);
  });

  it('detects overlapping events and suggests a conflict-free next slot', () => {
    const events: CalendarEvent[] = [
      {
        id: 'e1',
        yearId: 'y1',
        title: 'Clase',
        category: 'class',
        date: '2026-11-02',
        startTime: '09:00',
        endTime: '11:00',
        priority: 'medium',
        status: 'scheduled',
        recurrence: 'none',
        alarmEnabled: false,
        alarmOffsetMinutes: 0,
        alarmSound: 'lavender',
      },
      {
        id: 'e2',
        yearId: 'y1',
        title: 'Choque',
        category: 'study',
        date: '2026-11-02',
        startTime: '10:30',
        endTime: '11:30',
        priority: 'high',
        status: 'scheduled',
        recurrence: 'none',
        alarmEnabled: false,
        alarmOffsetMinutes: 0,
        alarmSound: 'lavender',
      },
    ];

    expect(findOverlappingEvents(events, '2026-11-02', '10:00', '10:45').length).toBe(2);
    expect(detectOverlapsOnDate(events, '2026-11-02').length).toBe(1);

    const suggested = suggestNextFreeSlot(events, [], '2026-11-02', 60, '09:00', '22:00', 'e2');
    expect(suggested).toEqual({ startTime: '11:00', endTime: '12:00' });
  });

  it('generates realistic non-overlapping study schedule respecting caps, commitments, and holidays', () => {
    const prefs = {
      ...createDefaultPreferences('y1'),
      maxDailyStudyMinutes: 180,
      minDailyFreeMinutes: 180,
      sessionDurationMinutes: 60,
      studyOnHolidays: false,
    };

    const commitments: FixedCommitment[] = [
      {
        id: 'c1',
        yearId: 'y1',
        title: 'Turno trabajo',
        category: 'work',
        daysOfWeek: [1, 2, 3, 4, 5],
        startTime: '09:00',
        endTime: '14:00',
        enabled: true,
      },
    ];

    const holidays: HolidayRange[] = [
      {
        id: 'h1',
        yearId: 'y1',
        name: 'Festivo',
        startDate: '2026-11-03',
        endDate: '2026-11-03',
        allowOptionalStudy: false,
      },
    ];

    const res = generateSmartSchedule({
      yearId: 'y1',
      startDate: '2026-11-02',
      numDays: 5,
      subjects: sampleSubjects,
      tasks: [],
      events: [],
      commitments,
      holidays,
      prefs,
      defaultSound: 'lavender',
      includeBreaks: true,
    });

    const studySessions = res.proposedEvents.filter((e) => e.category === 'study');
    expect(studySessions.length).toBeGreaterThan(0);

    // Must not schedule anything on holiday 2026-11-03
    expect(res.proposedEvents.some((e) => e.date === '2026-11-03')).toBe(false);

    // Must never exceed maxDailyStudyMinutes per day & zero overlaps
    const byDate = new Map<string, CalendarEvent[]>();
    for (const ev of res.proposedEvents) {
      byDate.set(ev.date, [...(byDate.get(ev.date) || []), ev]);
    }
    for (const [dateStr, dayList] of byDate.entries()) {
      expect(detectOverlapsOnDate(dayList, dateStr).length).toBe(0);
      const studySum = dayList
        .filter((e) => e.category === 'study')
        .reduce((s, e) => s + durationMinutes(e.startTime, e.endTime), 0);
      expect(studySum).toBeLessThanOrEqual(prefs.maxDailyStudyMinutes);
    }

    // Difficult/exam-close subject Algoritmos must receive more time than Historia del Arte
    const algMins = res.subjectDemands.find((d) => d.subject.id === 's1')!.recommendedWeeklyMinutes;
    const harMins = res.subjectDemands.find((d) => d.subject.id === 's2')!.recommendedWeeklyMinutes;
    expect(algMins).toBeGreaterThan(harMins);

    // Every study session has a concrete objective
    expect(studySessions.every((s) => Boolean(s.objective && s.objective.length > 5))).toBe(true);
  });

  it('redistributes missed sessions without overloading already-full next day', () => {
    const prefs = {
      ...createDefaultPreferences('y1'),
      maxDailyStudyMinutes: 120,
      minDailyFreeMinutes: 120,
    };

    const existingEvents: CalendarEvent[] = [
      // Missed session today (Nov 2)
      {
        id: 'ev_missed',
        yearId: 'y1',
        title: 'Estudio: Algoritmos',
        category: 'study',
        date: '2026-11-02',
        startTime: '16:00',
        endTime: '17:00',
        subjectId: 's1',
        objective: 'Grafos',
        priority: 'high',
        status: 'missed',
        recurrence: 'none',
        alarmEnabled: true,
        alarmOffsetMinutes: 10,
        alarmSound: 'lavender',
      },
      // Tomorrow (Nov 3) already at max 120 min study!
      {
        id: 'ev_full_tomorrow',
        yearId: 'y1',
        title: 'Estudio existente',
        category: 'study',
        date: '2026-11-03',
        startTime: '16:00',
        endTime: '18:00',
        subjectId: 's1',
        priority: 'high',
        status: 'scheduled',
        recurrence: 'none',
        alarmEnabled: false,
        alarmOffsetMinutes: 0,
        alarmSound: 'lavender',
      },
    ];

    const proposals = redistributeMissedItems({
      yearId: 'y1',
      missedEvents: [existingEvents[0]],
      tasksToSchedule: [],
      allEvents: existingEvents,
      commitments: [],
      holidays: [],
      subjects: sampleSubjects,
      prefs,
      defaultSound: 'lavender',
      fromDate: '2026-11-02',
    });

    expect(proposals.length).toBe(1);
    // Must skip Nov 3 (already at 120m cap) and schedule on Nov 4!
    expect(proposals[0].proposedEvent.date).toBe('2026-11-04');
  });

  it('exports valid RFC 5545 ICS with VALARM & validates JSON backups', () => {
    const ics = generateICS(
      [
        {
          id: 'ev_ics_1',
          yearId: 'y1',
          title: 'Examen Final',
          category: 'exam',
          date: '2026-11-05',
          startTime: '09:30',
          endTime: '11:30',
          subjectId: 's1',
          priority: 'critical',
          status: 'scheduled',
          recurrence: 'weekly',
          alarmEnabled: true,
          alarmOffsetMinutes: 30,
          alarmSound: 'bright',
        },
      ],
      sampleSubjects
    );

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('DTSTART:20261105T093000');
    expect(ics).toContain('RRULE:FREQ=WEEKLY');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('TRIGGER:-PT30M');
    expect(ics).toContain('END:VCALENDAR');

    expect(validateBackupData(null).valid).toBe(false);
    expect(validateBackupData({ years: [] }).valid).toBe(false);
    expect(
      validateBackupData({
        years: [{ id: 'y1' }],
        subjects: [],
        events: [],
        tasks: [],
      }).valid
    ).toBe(true);
  });

  it('expands recurring daily and weekdays events respecting recurrenceEndDate', () => {
    const dailyEvent: CalendarEvent = {
      id: 'rec_daily',
      yearId: 'y1',
      title: 'Repaso diario',
      category: 'study',
      date: '2026-11-02', // Monday
      startTime: '08:00',
      endTime: '08:30',
      priority: 'medium',
      status: 'scheduled',
      recurrence: 'daily',
      recurrenceEndDate: '2026-11-04', // Wednesday
      alarmEnabled: false,
      alarmOffsetMinutes: 0,
      alarmSound: 'lavender',
    };

    expect(eventOccursOnDate(dailyEvent, '2026-11-01')).toBe(false); // before start
    expect(eventOccursOnDate(dailyEvent, '2026-11-02')).toBe(true);
    expect(eventOccursOnDate(dailyEvent, '2026-11-03')).toBe(true);
    expect(eventOccursOnDate(dailyEvent, '2026-11-04')).toBe(true); // inclusive end
    expect(eventOccursOnDate(dailyEvent, '2026-11-05')).toBe(false); // after end

    const weekdayEvent: CalendarEvent = {
      ...dailyEvent,
      id: 'rec_weekdays',
      title: 'Clase entre semana',
      date: '2026-11-06', // Friday
      recurrence: 'weekdays',
      recurrenceEndDate: '2026-11-10', // Tuesday
    };

    expect(eventOccursOnDate(weekdayEvent, '2026-11-06')).toBe(true);  // Fri
    expect(eventOccursOnDate(weekdayEvent, '2026-11-07')).toBe(false); // Sat
    expect(eventOccursOnDate(weekdayEvent, '2026-11-08')).toBe(false); // Sun
    expect(eventOccursOnDate(weekdayEvent, '2026-11-09')).toBe(true);  // Mon
    expect(eventOccursOnDate(weekdayEvent, '2026-11-10')).toBe(true);  // Tue
    expect(eventOccursOnDate(weekdayEvent, '2026-11-11')).toBe(false); // Wed (after end)
  });

  it('handles calculateWeightedGPA when no assessments are graded and when a subject has 0 credits', () => {
    const ungradedSubject: Subject = {
      ...sampleSubjects[0],
      id: 's_ungraded',
      credits: 6,
      assessments: [
        { id: 'u1', title: 'Final', type: 'exam', date: '2026-12-10', weight: 100, convocatoria: 'Ordinaria', grade: null, completed: false },
      ],
    };

    const ungradedGpa = calculateWeightedGPA([ungradedSubject]);
    expect(ungradedGpa.weightedAverage).toBeNull();
    expect(ungradedGpa.gradedCredits).toBe(0);
    expect(ungradedGpa.totalCredits).toBe(6);
    expect(ungradedGpa.gradedSubjectCount).toBe(0);

    const zeroCreditSubject: Subject = {
      ...sampleSubjects[1],
      id: 's_zero_credits',
      credits: 0,
      assessments: [
        { id: 'z1', title: 'Seminario', type: 'delivery', date: '2026-11-15', weight: 100, convocatoria: 'Continua', grade: 9.0, completed: true },
      ],
    };

    const zeroCreditGpa = calculateWeightedGPA([zeroCreditSubject]);
    expect(zeroCreditGpa.totalCredits).toBe(0);
    // Zero-credit graded subjects fall back to weight 1 for averaging
    expect(zeroCreditGpa.gradedCredits).toBe(1);
    expect(zeroCreditGpa.weightedAverage).toBe(9.0);
    expect(zeroCreditGpa.gradedSubjectCount).toBe(1);
  });
});
