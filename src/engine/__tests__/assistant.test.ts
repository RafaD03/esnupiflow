import { describe, expect, it } from 'vitest';
import type { CalendarEvent, Subject } from '../../types';
import { createDefaultPreferences } from '../../utils/constants';
import { durationMinutes } from '../../utils/date';
import { analyzeStudentWorkspace, buildUnforeseenReorganization } from '../assistant';

const baseDate = '2026-11-02'; // Monday

const baseSubjects: Subject[] = [
  {
    id: 's1',
    yearId: 'y1',
    name: 'Cálculo',
    code: 'CAL',
    semester: 'Semestre 1',
    credits: 6,
    difficulty: 4,
    priority: 'high',
    targetGrade: 8.5,
    color: '#7C6CF0',
    topics: [],
    assessments: [
      {
        id: 'a1',
        title: 'Parcial 1',
        type: 'exam',
        date: '2026-11-04',
        weight: 40,
        convocatoria: 'Continua',
        grade: null,
        completed: false,
      },
      {
        id: 'a2',
        title: 'Práctica 1',
        type: 'delivery',
        date: '2026-11-05',
        weight: 20,
        convocatoria: 'Continua',
        grade: null,
        completed: false,
      },
    ],
  },
  {
    id: 's2',
    yearId: 'y1',
    name: 'Física',
    code: 'FIS',
    semester: 'Semestre 1',
    credits: 6,
    difficulty: 5,
    priority: 'critical',
    targetGrade: 8.0,
    color: '#5B9A8B',
    topics: [],
    assessments: [
      {
        id: 'a3',
        title: 'Examen Tema 1-3',
        type: 'exam',
        date: '2026-11-06',
        weight: 50,
        convocatoria: 'Continua',
        grade: null,
        completed: false,
      },
    ],
  },
];

function makeEvent(overrides: Partial<CalendarEvent> & Pick<CalendarEvent, 'id' | 'startTime' | 'endTime'>): CalendarEvent {
  return {
    yearId: 'y1',
    title: 'Evento',
    category: 'study',
    date: baseDate,
    priority: 'medium',
    status: 'scheduled',
    recurrence: 'none',
    alarmEnabled: false,
    alarmOffsetMinutes: 0,
    alarmSound: 'lavender',
    ...overrides,
  };
}

describe('Assistant Analysis Engine', () => {
  it('detects overlapping events and proposes a non-overlapping resolve_overlap slot', () => {
    const classEvent = makeEvent({
      id: 'ev_class',
      title: 'Clase Cálculo',
      category: 'class',
      startTime: '09:00',
      endTime: '11:00',
    });
    const studyEvent = makeEvent({
      id: 'ev_study',
      title: 'Estudio Cálculo',
      category: 'study',
      startTime: '10:00',
      endTime: '11:30',
      subjectId: 's1',
    });

    const result = analyzeStudentWorkspace({
      yearId: 'y1',
      subjects: [],
      events: [classEvent, studyEvent],
      tasks: [],
      commitments: [],
      holidays: [],
      prefs: createDefaultPreferences('y1'),
      defaultSound: 'lavender',
      dismissedIds: [],
      todayStr: baseDate,
    });

    const overlapProposal = result.proposals.find((p) => p.type === 'resolve_overlap');
    expect(overlapProposal).toBeDefined();
    expect(overlapProposal?.id).toBe(`overlap_ev_study_ev_class_${baseDate}`);
    expect(overlapProposal?.payload?.eventToUpdate).toEqual({
      id: 'ev_study',
      date: baseDate,
      startTime: '11:00',
      endTime: '12:30',
    });
  });

  it('detects consecutive study blocks >= 110 min with < 10 min gap and generates add_break', () => {
    const block1 = makeEvent({
      id: 'ev_b1',
      title: 'Bloque 1',
      category: 'study',
      startTime: '15:00',
      endTime: '16:00',
    });
    const block2 = makeEvent({
      id: 'ev_b2',
      title: 'Bloque 2',
      category: 'study',
      startTime: '16:05',
      endTime: '17:00',
    });

    const result = analyzeStudentWorkspace({
      yearId: 'y1',
      subjects: [],
      events: [block1, block2],
      tasks: [],
      commitments: [],
      holidays: [],
      prefs: createDefaultPreferences('y1'),
      defaultSound: 'lavender',
      dismissedIds: [],
      todayStr: baseDate,
    });

    const breakProposal = result.proposals.find((p) => p.type === 'add_break');
    expect(breakProposal).toBeDefined();
    expect(breakProposal?.id).toBe('break_ev_b1_ev_b2');
    expect(breakProposal?.payload?.eventToAdd?.category).toBe('break');
    expect(breakProposal?.payload?.eventToAdd?.startTime).toBe('16:00');
    expect(breakProposal?.payload?.eventToAdd?.endTime).toBe('16:15');
    expect(breakProposal?.payload?.eventToUpdate).toEqual({
      id: 'ev_b2',
      date: baseDate,
      startTime: '16:15',
      endTime: '17:10',
    });
  });

  it('detects heavy workload weeks when multiple exams and deliveries cluster in a week', () => {
    const result = analyzeStudentWorkspace({
      yearId: 'y1',
      subjects: baseSubjects,
      events: [],
      tasks: [],
      commitments: [],
      holidays: [],
      prefs: createDefaultPreferences('y1'),
      defaultSound: 'lavender',
      dismissedIds: [],
      todayStr: baseDate,
    });

    expect(result.workloadWeeks.length).toBe(4);
    const thisWeek = result.workloadWeeks[0];
    expect(thisWeek.examsCount).toBe(2);
    expect(thisWeek.deliveriesCount).toBe(1);
    // 2 * 35 + 1 * 22 = 92 -> critical
    expect(thisWeek.loadScore).toBe(92);
    expect(thisWeek.level).toBe('critical');
    expect(thisWeek.highlights.length).toBe(3);
  });

  it('respects dismissedIds so rejected suggestions do not reappear', () => {
    const events: CalendarEvent[] = [
      makeEvent({ id: 'ev_c', category: 'class', startTime: '09:00', endTime: '11:00' }),
      makeEvent({ id: 'ev_s', category: 'study', startTime: '10:00', endTime: '11:00' }),
      makeEvent({ id: 'ev_b1', category: 'study', startTime: '15:00', endTime: '16:00' }),
      makeEvent({ id: 'ev_b2', category: 'study', startTime: '16:00', endTime: '17:00' }),
    ];

    const dismissedIds = [
      `overlap_ev_s_ev_c_${baseDate}`,
      'break_ev_b1_ev_b2',
    ];

    const result = analyzeStudentWorkspace({
      yearId: 'y1',
      subjects: [],
      events,
      tasks: [],
      commitments: [],
      holidays: [],
      prefs: createDefaultPreferences('y1'),
      defaultSound: 'lavender',
      dismissedIds,
      todayStr: baseDate,
    });

    expect(result.proposals.some((p) => p.id === dismissedIds[0])).toBe(false);
    expect(result.proposals.some((p) => p.id === dismissedIds[1])).toBe(false);
  });

  it('computes habitInsight bestWindow and completionRate from study history', () => {
    const events: CalendarEvent[] = [
      // Morning: 2/2 completed (100%)
      makeEvent({ id: 'h1', date: '2026-10-28', startTime: '09:00', endTime: '10:00', status: 'completed', actualMinutes: 60 }),
      makeEvent({ id: 'h2', date: '2026-10-29', startTime: '10:00', endTime: '11:00', status: 'completed', actualMinutes: 60 }),
      // Afternoon: 1/2 completed (50%)
      makeEvent({ id: 'h3', date: '2026-10-28', startTime: '16:00', endTime: '17:00', status: 'completed', actualMinutes: 60 }),
      makeEvent({ id: 'h4', date: '2026-10-29', startTime: '16:00', endTime: '17:00', status: 'missed' }),
    ];

    const result = analyzeStudentWorkspace({
      yearId: 'y1',
      subjects: [],
      events,
      tasks: [],
      commitments: [],
      holidays: [],
      prefs: createDefaultPreferences('y1'),
      defaultSound: 'lavender',
      dismissedIds: ['redist_h4'],
      todayStr: baseDate,
    });

    expect(result.habitInsight.completionRate).toBe(75);
    expect(result.habitInsight.bestWindow).toBe('morning');
    expect(result.habitInsight.plannedVsActualRatio).toBe(1);
  });
});

describe('buildUnforeseenReorganization', () => {
  const daySessions: CalendarEvent[] = [
    makeEvent({ id: 'u1', title: 'Sesión 1', startTime: '09:00', endTime: '10:00', subjectId: 's1' }),
    makeEvent({ id: 'u2', title: 'Sesión 2', startTime: '16:00', endTime: '17:00', subjectId: 's1' }),
    makeEvent({ id: 'u3', title: 'Sesión 3', startTime: '18:00', endTime: '19:00', subjectId: 's2' }),
  ];

  it('no_study_today displaces all sessions on targetDate without exceeding maxDailyStudyMinutes', () => {
    const prefs = {
      ...createDefaultPreferences('y1'),
      maxDailyStudyMinutes: 120,
      minDailyFreeMinutes: 60,
    };

    const res = buildUnforeseenReorganization({
      yearId: 'y1',
      scenario: 'no_study_today',
      targetDate: baseDate,
      events: daySessions,
      commitments: [],
      holidays: [],
      subjects: baseSubjects,
      prefs,
      defaultSound: 'lavender',
    });

    expect(res.affectedEvents.map((e) => e.id)).toEqual(['u1', 'u2', 'u3']);
    expect(res.proposals.length).toBe(3);

    const minsByDate = new Map<string, number>();
    for (const p of res.proposals) {
      expect(p.proposedEvent.date).not.toBe(baseDate);
      expect(p.proposedEvent.date > baseDate).toBe(true);
      const dur = durationMinutes(p.proposedEvent.startTime, p.proposedEvent.endTime);
      minsByDate.set(p.proposedEvent.date, (minsByDate.get(p.proposedEvent.date) ?? 0) + dur);
    }
    for (const total of minsByDate.values()) {
      expect(total).toBeLessThanOrEqual(prefs.maxDailyStudyMinutes);
    }
  });

  it('extra_shift displaces only sessions overlapping [blockStart, blockEnd]', () => {
    const res = buildUnforeseenReorganization({
      yearId: 'y1',
      scenario: 'extra_shift',
      targetDate: baseDate,
      blockStart: '15:30',
      blockEnd: '17:30',
      events: daySessions,
      commitments: [],
      holidays: [],
      subjects: baseSubjects,
      prefs: createDefaultPreferences('y1'),
      defaultSound: 'lavender',
    });

    expect(res.affectedEvents.map((e) => e.id)).toEqual(['u2']);
    expect(res.proposals.length).toBe(1);
    expect(res.proposals[0].proposedEvent.date > baseDate).toBe(true);
  });

  it('low_energy keeps the first session and displaces the remaining ones', () => {
    const res = buildUnforeseenReorganization({
      yearId: 'y1',
      scenario: 'low_energy',
      targetDate: baseDate,
      events: daySessions,
      commitments: [],
      holidays: [],
      subjects: baseSubjects,
      prefs: createDefaultPreferences('y1'),
      defaultSound: 'lavender',
    });

    expect(res.affectedEvents.map((e) => e.id)).toEqual(['u2', 'u3']);
    expect(res.proposals.length).toBe(2);
    expect(res.proposals.every((p) => p.proposedEvent.date > baseDate)).toBe(true);
  });
});
