import type {
  AlarmSoundId,
  CalendarEvent,
  FixedCommitment,
  HolidayRange,
  SchedulePreferences,
  Subject,
  Task,
} from '../types';
import {
  addDays,
  daysBetween,
  durationMinutes,
  formatShortDate,
  getDayOfWeek,
  minutesToTime,
  startOfWeekMonday,
  timeToMinutes,
  toLocalDateStr,
} from '../utils/date';
import { createId } from '../utils/id';
import {
  computeFreeIntervals,
  detectOverlapsOnDate,
  getEventsForDate,
  suggestNextFreeSlot,
} from '../utils/overlap';
import {
  computeSubjectDemands,
  getBlockedIntervalsForDate,
  redistributeMissedItems,
  type RedistributionProposal,
  type SubjectDemand,
} from './scheduler';

export interface WeeklyAvailabilityReport {
  sleepHours: number;
  classHours: number;
  workHours: number;
  studyHours: number;
  personalHours: number;
  freeHours: number;
  utilizationPercent: number;
}

export interface WorkloadWeekAlert {
  weekStart: string;
  weekEnd: string;
  label: string;
  examsCount: number;
  deliveriesCount: number;
  tasksDueCount: number;
  loadScore: number; // 0..100
  level: 'low' | 'moderate' | 'high' | 'critical';
  highlights: string[];
}

export interface AssistantProposal {
  id: string;
  type: 'resolve_overlap' | 'add_break' | 'redistribute_missed' | 'adapt_habit' | 'schedule_study';
  severity: 'info' | 'warning' | 'action';
  title: string;
  description: string;
  impactLabel: string;
  payload?: {
    eventToUpdate?: { id: string; date: string; startTime: string; endTime: string };
    eventToAdd?: CalendarEvent;
    prefsPatch?: Partial<SchedulePreferences>;
  };
}

export interface HabitInsight {
  plannedVsActualRatio: number | null; // e.g., 1.15 means takes 15% longer than planned
  bestWindow: 'morning' | 'afternoon' | 'evening' | null;
  completionRate: number;
  summary: string;
}

export interface AssistantAnalysis {
  availability: WeeklyAvailabilityReport;
  workloadWeeks: WorkloadWeekAlert[];
  subjectRecommendations: SubjectDemand[];
  proposals: AssistantProposal[];
  habitInsight: HabitInsight;
}

export function analyzeStudentWorkspace(params: {
  yearId: string;
  subjects: Subject[];
  events: CalendarEvent[];
  tasks: Task[];
  commitments: FixedCommitment[];
  holidays: HolidayRange[];
  prefs: SchedulePreferences;
  defaultSound: AlarmSoundId;
  dismissedIds: string[];
  todayStr?: string;
}): AssistantAnalysis {
  const {
    yearId,
    subjects,
    events,
    tasks,
    commitments,
    holidays,
    prefs,
    defaultSound,
    dismissedIds,
    todayStr = toLocalDateStr(new Date()),
  } = params;

  const weekStart = startOfWeekMonday(todayStr);

  // 1. Weekly Availability Breakdown
  const sleepStart = timeToMinutes(prefs.sleepStart);
  const sleepEnd = timeToMinutes(prefs.sleepEnd);
  const dailySleepMins =
    sleepStart > sleepEnd ? 1440 - sleepStart + sleepEnd : sleepEnd - sleepStart;
  const sleepHours = Number(((dailySleepMins * 7) / 60).toFixed(1));

  let classMins = 0;
  let workMins = 0;
  let studyMins = 0;
  let personalMins = 0;
  let freeMins = 0;

  for (let i = 0; i < 7; i++) {
    const d = addDays(weekStart, i);
    const dow = getDayOfWeek(d);
    const dayEvs = getEventsForDate(events, d);

    for (const ev of dayEvs) {
      const dur = durationMinutes(ev.startTime, ev.endTime);
      if (ev.category === 'class') classMins += dur;
      else if (ev.category === 'work') workMins += dur;
      else if (ev.category === 'study' || ev.category === 'exam') studyMins += dur;
      else if (ev.category === 'personal' || ev.category === 'break') personalMins += dur;
    }

    // Add fixed commitments that aren't already mirrored as events
    for (const c of commitments) {
      if (!c.enabled || !c.daysOfWeek.includes(dow)) continue;
      const dur = durationMinutes(c.startTime, c.endTime);
      const alreadyMirrored = dayEvs.some(
        (e) => e.startTime === c.startTime && e.endTime === c.endTime && e.title === c.title
      );
      if (!alreadyMirrored) {
        if (c.category === 'class') classMins += dur;
        else if (c.category === 'work') workMins += dur;
        else personalMins += dur;
      }
    }

    const blocked = getBlockedIntervalsForDate(d, events, commitments, prefs, false);
    const dayFree = computeFreeIntervals(blocked, 0, 1440).reduce(
      (s, iv) => s + (iv.end - iv.start),
      0
    );
    freeMins += dayFree;
  }

  const awakeWeeklyHours = Math.max(1, 168 - sleepHours);
  const committedHours = (classMins + workMins + studyMins + personalMins) / 60;
  const utilizationPercent = Math.min(
    100,
    Math.round((committedHours / awakeWeeklyHours) * 100)
  );

  const availability: WeeklyAvailabilityReport = {
    sleepHours,
    classHours: Number((classMins / 60).toFixed(1)),
    workHours: Number((workMins / 60).toFixed(1)),
    studyHours: Number((studyMins / 60).toFixed(1)),
    personalHours: Number((personalMins / 60).toFixed(1)),
    freeHours: Number((freeMins / 60).toFixed(1)),
    utilizationPercent,
  };

  // 2. Heavy Academic Workload Week Detection (next 4 weeks)
  const workloadWeeks: WorkloadWeekAlert[] = [];
  for (let w = 0; w < 4; w++) {
    const wStart = addDays(weekStart, w * 7);
    const wEnd = addDays(wStart, 6);

    let examsCount = 0;
    let deliveriesCount = 0;
    const highlights: string[] = [];

    for (const subj of subjects) {
      for (const a of subj.assessments) {
        if (a.completed) continue;
        if (a.date >= wStart && a.date <= wEnd) {
          if (a.type === 'exam') {
            examsCount += 1;
            highlights.push(`Examen: ${subj.name} — ${a.title} (${formatShortDate(a.date)})`);
          } else {
            deliveriesCount += 1;
            highlights.push(`Entrega: ${subj.name} — ${a.title} (${formatShortDate(a.date)})`);
          }
        }
      }
    }

    const weekTasks = tasks.filter(
      (t) => !t.completed && t.dueDate >= wStart && t.dueDate <= wEnd
    );
    const tasksDueCount = weekTasks.length;
    if (weekTasks.length > 0 && highlights.length < 4) {
      highlights.push(`${weekTasks.length} tarea(s) con entrega esta semana`);
    }

    const loadScore = Math.min(
      100,
      examsCount * 35 + deliveriesCount * 22 + tasksDueCount * 10
    );
    const level: WorkloadWeekAlert['level'] =
      loadScore >= 75
        ? 'critical'
        : loadScore >= 45
          ? 'high'
          : loadScore >= 20
            ? 'moderate'
            : 'low';

    workloadWeeks.push({
      weekStart: wStart,
      weekEnd: wEnd,
      label: w === 0 ? 'Esta semana' : w === 1 ? 'Próxima semana' : `Del ${formatShortDate(wStart)} al ${formatShortDate(wEnd)}`,
      examsCount,
      deliveriesCount,
      tasksDueCount,
      loadScore,
      level,
      highlights,
    });
  }

  // 3. Subject study recommendations
  const subjectRecommendations = computeSubjectDemands(subjects, tasks, todayStr);

  // 4. Proposals (overlaps, breaks, missed items, habit tuning)
  const proposals: AssistantProposal[] = [];

  // 4a. Detect overlaps over the next 14 days
  for (let i = 0; i < 14; i++) {
    const d = addDays(todayStr, i);
    const overlaps = detectOverlapsOnDate(events, d);
    for (const pair of overlaps) {
      const movable =
        pair.b.category === 'study' || pair.b.isAutoGenerated ? pair.b : pair.a;
      const fixed = movable.id === pair.a.id ? pair.b : pair.a;
      const propId = `overlap_${movable.id}_${fixed.id}_${d}`;
      if (dismissedIds.includes(propId)) continue;

      const dur = Math.max(30, durationMinutes(movable.startTime, movable.endTime));
      const suggestion = suggestNextFreeSlot(
        events,
        commitments,
        d,
        dur,
        fixed.endTime,
        prefs.sleepStart,
        movable.id
      );

      proposals.push({
        id: propId,
        type: 'resolve_overlap',
        severity: 'warning',
        title: `Solapamiento detectado el ${formatShortDate(d)}`,
        description: `"${movable.title}" (${movable.startTime}–${movable.endTime}) coincide con "${fixed.title}" (${fixed.startTime}–${fixed.endTime}).`,
        impactLabel: suggestion
          ? `Mover "${movable.title}" a ${suggestion.startTime}–${suggestion.endTime}`
          : 'Revisar manualmente en calendario',
        payload: suggestion
          ? {
              eventToUpdate: {
                id: movable.id,
                date: d,
                startTime: suggestion.startTime,
                endTime: suggestion.endTime,
              },
            }
          : undefined,
      });
    }
  }

  // 4b. Detect long study stretches without breaks (next 7 days)
  for (let i = 0; i < 7; i++) {
    const d = addDays(todayStr, i);
    const dayStudy = getEventsForDate(events, d).filter(
      (e) => e.category === 'study' && e.status === 'scheduled'
    );
    for (let idx = 0; idx < dayStudy.length - 1; idx++) {
      const curr = dayStudy[idx];
      const next = dayStudy[idx + 1];
      const gap = timeToMinutes(next.startTime) - timeToMinutes(curr.endTime);
      const totalRun =
        durationMinutes(curr.startTime, curr.endTime) +
        durationMinutes(next.startTime, next.endTime);
      if (gap < 10 && totalRun >= 110) {
        const propId = `break_${curr.id}_${next.id}`;
        if (dismissedIds.includes(propId)) continue;
        const breakStart = curr.endTime;
        const breakEnd = minutesToTime(timeToMinutes(curr.endTime) + 15);
        const shiftedEnd = minutesToTime(
          timeToMinutes(breakEnd) + durationMinutes(next.startTime, next.endTime)
        );
        proposals.push({
          id: propId,
          type: 'add_break',
          severity: 'info',
          title: `Sugerencia de descanso el ${formatShortDate(d)}`,
          description: `Tienes ${Math.round(totalRun)} min seguidos de estudio ("${curr.title}" y "${next.title}") sin pausa. Un descanso de 15 min mejora la retención.`,
          impactLabel: `Desplazar "${next.title}" a ${breakEnd}–${shiftedEnd}`,
          payload: {
            eventToUpdate: {
              id: next.id,
              date: d,
              startTime: breakEnd,
              endTime: shiftedEnd,
            },
            eventToAdd: {
              id: createId('ev'),
              yearId,
              title: 'Descanso sugerido',
              category: 'break',
              date: d,
              startTime: breakStart,
              endTime: breakEnd,
              objective: 'Pausa cognitiva de 15 min',
              priority: 'low',
              status: 'scheduled',
              recurrence: 'none',
              alarmEnabled: false,
              alarmOffsetMinutes: 0,
              alarmSound: defaultSound,
              isAutoGenerated: true,
            },
          },
        });
        break;
      }
    }
  }

  // 4c. Detect missed study events and propose smart redistribution
  const missedEvents = events.filter(
    (e) => e.yearId === yearId && e.category === 'study' && e.status === 'missed'
  );
  if (missedEvents.length > 0) {
    const redists = redistributeMissedItems({
      yearId,
      missedEvents: missedEvents.slice(0, 3),
      tasksToSchedule: [],
      allEvents: events,
      commitments,
      holidays,
      subjects,
      prefs,
      defaultSound,
      fromDate: todayStr,
    });
    for (const r of redists) {
      const propId = `redist_${r.sourceId}`;
      if (dismissedIds.includes(propId)) continue;
      proposals.push({
        id: propId,
        type: 'redistribute_missed',
        severity: 'action',
        title: `Reprogramar sesión pendiente: ${r.proposedEvent.title}`,
        description: r.reason,
        impactLabel: `Añadir el ${formatShortDate(r.proposedEvent.date)} (${r.proposedEvent.startTime}–${r.proposedEvent.endTime})`,
        payload: {
          eventToAdd: r.proposedEvent,
        },
      });
    }
  }

  // 5. Habit & Performance Adaptation Analysis
  const pastStudyEvents = events.filter(
    (e) =>
      e.yearId === yearId &&
      e.category === 'study' &&
      (e.status === 'completed' || e.status === 'missed')
  );
  const completedStudy = pastStudyEvents.filter((e) => e.status === 'completed');
  const completionRate =
    pastStudyEvents.length > 0
      ? Math.round((completedStudy.length / pastStudyEvents.length) * 100)
      : 100;

  let plannedSum = 0;
  let actualSum = 0;
  const windowStats: Record<'morning' | 'afternoon' | 'evening', { done: number; total: number }> = {
    morning: { done: 0, total: 0 },
    afternoon: { done: 0, total: 0 },
    evening: { done: 0, total: 0 },
  };

  for (const ev of pastStudyEvents) {
    const startH = timeToMinutes(ev.startTime) / 60;
    const win: 'morning' | 'afternoon' | 'evening' =
      startH < 14 ? 'morning' : startH < 19.5 ? 'afternoon' : 'evening';
    windowStats[win].total += 1;
    if (ev.status === 'completed') {
      windowStats[win].done += 1;
      const planned = durationMinutes(ev.startTime, ev.endTime);
      plannedSum += planned;
      actualSum += ev.actualMinutes || planned;
    }
  }

  const plannedVsActualRatio =
    plannedSum > 0 ? Number((actualSum / plannedSum).toFixed(2)) : null;

  let bestWindow: 'morning' | 'afternoon' | 'evening' | null = null;
  let bestRate = -1;
  for (const w of ['morning', 'afternoon', 'evening'] as const) {
    if (windowStats[w].total >= 2) {
      const rate = windowStats[w].done / windowStats[w].total;
      if (rate > bestRate) {
        bestRate = rate;
        bestWindow = w;
      }
    }
  }

  let habitSummary = 'A medida que completes sesiones, adaptaré tus franjas y duraciones óptimas.';
  if (pastStudyEvents.length >= 3) {
    const windowNames = { morning: 'mañanas', afternoon: 'tardes', evening: 'noches' };
    habitSummary = `Cumples el ${completionRate}% de tus sesiones planificadas.`;
    if (bestWindow) {
      habitSummary += ` Tu mayor rendimiento ocurre por las ${windowNames[bestWindow]} (${Math.round(bestRate * 100)}%).`;
    }
    if (plannedVsActualRatio && plannedVsActualRatio > 1.15) {
      habitSummary += ` Sueles dedicar un ${Math.round((plannedVsActualRatio - 1) * 100)}% más de tiempo del previsto.`;
    }
  }

  // Propose habit adaptation if bestWindow differs from current preferredWindow
  if (
    bestWindow &&
    prefs.preferredWindow !== bestWindow &&
    !dismissedIds.includes(`habit_win_${bestWindow}`)
  ) {
    const windowNames = { morning: 'Mañana', afternoon: 'Tarde', evening: 'Noche' };
    proposals.push({
      id: `habit_win_${bestWindow}`,
      type: 'adapt_habit',
      severity: 'info',
      title: `Tu franja más efectiva es: ${windowNames[bestWindow]}`,
      description: `Tu tasa de cumplimiento es mayor en horario de ${windowNames[bestWindow].toLowerCase()}. ¿Quieres priorizar esta franja en el generador automático?`,
      impactLabel: `Cambiar franja preferida a ${windowNames[bestWindow]}`,
      payload: {
        prefsPatch: { preferredWindow: bestWindow },
      },
    });
  }

  // Propose reducing daily max study if completion rate < 65%
  if (
    pastStudyEvents.length >= 4 &&
    completionRate < 65 &&
    prefs.maxDailyStudyMinutes > 150 &&
    !dismissedIds.includes('habit_reduce_load')
  ) {
    const suggestedCap = Math.max(120, prefs.maxDailyStudyMinutes - 45);
    proposals.push({
      id: 'habit_reduce_load',
      type: 'adapt_habit',
      severity: 'warning',
      title: 'Ajustar carga diaria para evitar sobrecarga',
      description: `Tu cumplimiento reciente es del ${completionRate}%. Reducir el límite diario a ${(suggestedCap / 60).toFixed(1)} h hará tus horarios más realistas y sostenibles.`,
      impactLabel: `Ajustar máximo diario a ${(suggestedCap / 60).toFixed(1)} h`,
      payload: {
        prefsPatch: { maxDailyStudyMinutes: suggestedCap },
      },
    });
  }

  // Propose urgent study session if an exam is <= 5 days away and has 0 study sessions scheduled in next 3 days
  for (const demand of subjectRecommendations.slice(0, 2)) {
    if (demand.nextDeadlineDays !== null && demand.nextDeadlineDays <= 5) {
      let scheduledSoon = 0;
      for (let i = 0; i <= Math.min(3, demand.nextDeadlineDays); i++) {
        const d = addDays(todayStr, i);
        scheduledSoon += getEventsForDate(events, d).filter(
          (e) => e.category === 'study' && e.subjectId === demand.subject.id
        ).length;
      }
      const propId = `urgent_study_${demand.subject.id}_${todayStr}`;
      if (scheduledSoon === 0 && !dismissedIds.includes(propId)) {
        const slot = suggestNextFreeSlot(
          events,
          commitments,
          todayStr,
          prefs.sessionDurationMinutes || 60,
          '09:00',
          prefs.sleepStart
        );
        if (slot) {
          proposals.push({
            id: propId,
            type: 'schedule_study',
            severity: 'action',
            title: `Sesión recomendada: ${demand.subject.name}`,
            description: `${demand.nextDeadlineTitle} es en ${demand.nextDeadlineDays} días y aún no tienes bloques de estudio próximos.`,
            impactLabel: `Añadir hoy ${slot.startTime}–${slot.endTime}`,
            payload: {
              eventToAdd: {
                id: createId('ev'),
                yearId,
                title: `Repaso prioritario: ${demand.subject.name}`,
                category: 'study',
                date: todayStr,
                startTime: slot.startTime,
                endTime: slot.endTime,
                subjectId: demand.subject.id,
                objective: `Preparación prioritaria para ${demand.nextDeadlineTitle}`,
                color: demand.subject.color,
                priority: 'high',
                status: 'scheduled',
                recurrence: 'none',
                alarmEnabled: true,
                alarmOffsetMinutes: 10,
                alarmSound: defaultSound,
                isAutoGenerated: true,
              },
            },
          });
        }
      }
    }
  }

  return {
    availability,
    workloadWeeks,
    subjectRecommendations,
    proposals,
    habitInsight: {
      plannedVsActualRatio,
      bestWindow,
      completionRate,
      summary: habitSummary,
    },
  };
}

export type UnforeseenScenario = 'no_study_today' | 'extra_shift' | 'low_energy';

export interface UnforeseenPlanResult {
  affectedEvents: CalendarEvent[];
  proposals: RedistributionProposal[];
  summary: string;
}

/**
 * Interactive "Tengo un imprevisto" reorganizer:
 * Displaces affected scheduled study sessions on `targetDate` and safely spreads them
 * across upcoming days without overloading any day.
 */
export function buildUnforeseenReorganization(params: {
  yearId: string;
  scenario: UnforeseenScenario;
  targetDate: string;
  blockStart?: string;
  blockEnd?: string;
  events: CalendarEvent[];
  commitments: FixedCommitment[];
  holidays: HolidayRange[];
  subjects: Subject[];
  prefs: SchedulePreferences;
  defaultSound: AlarmSoundId;
}): UnforeseenPlanResult {
  const {
    yearId,
    scenario,
    targetDate,
    blockStart = '16:00',
    blockEnd = '20:00',
    events,
    commitments,
    holidays,
    subjects,
    prefs,
    defaultSound,
  } = params;

  const dayStudy = events.filter(
    (e) =>
      e.yearId === yearId &&
      e.date === targetDate &&
      e.category === 'study' &&
      e.status === 'scheduled'
  );

  let affected: CalendarEvent[] = [];
  if (scenario === 'no_study_today') {
    affected = dayStudy;
  } else if (scenario === 'extra_shift') {
    const bStart = timeToMinutes(blockStart);
    const bEnd = timeToMinutes(blockEnd);
    affected = dayStudy.filter(
      (e) => timeToMinutes(e.startTime) < bEnd && bStart < timeToMinutes(e.endTime)
    );
  } else if (scenario === 'low_energy') {
    // Keep only the first (or highest-priority) session and move the rest
    affected = dayStudy.slice(1);
  }

  if (affected.length === 0) {
    return {
      affectedEvents: [],
      proposals: [],
      summary: 'No hay sesiones de estudio afectadas en esa fecha o franja. ¡Tu horario ya está libre!',
    };
  }

  const remainingEvents = events.filter((e) => !affected.some((a) => a.id === e.id));
  const proposals = redistributeMissedItems({
    yearId,
    missedEvents: affected,
    tasksToSchedule: [],
    allEvents: remainingEvents,
    commitments,
    holidays,
    subjects,
    prefs,
    defaultSound,
    fromDate: addDays(targetDate, 1),
    excludeDates: [targetDate],
  });

  const daysUntil = daysBetween(toLocalDateStr(new Date()), targetDate);
  const whenLabel = daysUntil === 0 ? 'hoy' : formatShortDate(targetDate);
  return {
    affectedEvents: affected,
    proposals,
    summary: `Se han reubicado ${proposals.length} de ${affected.length} sesiones afectadas de ${whenLabel} en los próximos días disponibles sin superar tu límite diario.`,
  };
}
