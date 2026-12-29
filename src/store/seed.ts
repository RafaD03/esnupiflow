import type { AppState } from '../types';
import { createDefaultPreferences, DEFAULT_POMODORO_CONFIG } from '../utils/constants';
import { addDays, startOfWeekMonday, toLocalDateStr } from '../utils/date';

/**
 * Creates a completely clean, blank academic workspace ready for the student
 * to enter their own subjects, exams, tasks, classes, work shifts, and goals.
 */
export function createBlankState(theme: 'light' | 'dark' = 'light'): AppState {
  const now = new Date();
  const calYear = now.getFullYear();
  const startCalYear = now.getMonth() >= 8 ? calYear : calYear - 1;
  const activeYearId = `year_${startCalYear}_${startCalYear + 1}`;

  return {
    version: 1,
    theme,
    activeYearId,
    years: [
      {
        id: activeYearId,
        name: `Curso ${startCalYear}-${startCalYear + 1}`,
        startDate: `${startCalYear}-09-01`,
        endDate: `${startCalYear + 1}-07-15`,
        archived: false,
        gradingScale: { max: 10, pass: 5, label: '0 – 10 (España / Europa)' },
        creditUnit: 'ECTS',
        semesters: ['Semestre 1', 'Semestre 2', 'Anual'],
        convocatorias: ['Evaluación Continua', 'Ordinaria', 'Extraordinaria'],
        targetGPA: 8.0,
        notes: '',
        createdAt: now.toISOString(),
      },
    ],
    subjects: [],
    goals: [],
    events: [],
    alarms: [],
    tasks: [],
    commitments: [],
    holidays: [],
    preferences: {
      [activeYearId]: createDefaultPreferences(activeYearId),
    },
    pomodoroConfig: { ...DEFAULT_POMODORO_CONFIG },
    pomodoroLogs: [],
    globalAlarmMuted: false,
    defaultAlarmSound: 'lavender',
    dismissedSuggestions: [],
    lastSavedAt: now.toISOString(),
  };
}

/**
 * Optional adaptive demo dataset (only loaded if the user explicitly clicks
 * "Cargar datos de ejemplo" in Ajustes).
 */
export function createStarterState(): AppState {
  const now = new Date();
  const today = toLocalDateStr(now);
  const monday = startOfWeekMonday(today);

  const calYear = now.getFullYear();
  const startCalYear = now.getMonth() >= 8 ? calYear : calYear - 1;
  const activeYearName = `${startCalYear}-${startCalYear + 1}`;
  const prevYearName = `${startCalYear - 1}-${startCalYear}`;

  const activeYearId = 'year_current';
  const prevYearId = 'year_previous';

  return {
    version: 1,
    theme: 'light',
    activeYearId,
    years: [
      {
        id: activeYearId,
        name: `Curso ${activeYearName}`,
        startDate: `${startCalYear}-09-01`,
        endDate: `${startCalYear + 1}-07-15`,
        archived: false,
        gradingScale: { max: 10, pass: 5, label: '0 – 10 (España / Europa)' },
        creditUnit: 'ECTS',
        semesters: ['Semestre 1', 'Semestre 2', 'Anual'],
        convocatorias: ['Evaluación Continua', 'Ordinaria', 'Extraordinaria'],
        targetGPA: 8.5,
        notes: 'Datos de ejemplo opcionales.',
        createdAt: now.toISOString(),
      },
      {
        id: prevYearId,
        name: `Curso ${prevYearName}`,
        startDate: `${startCalYear - 1}-09-01`,
        endDate: `${startCalYear}-07-15`,
        archived: true,
        gradingScale: { max: 10, pass: 5, label: '0 – 10 (España / Europa)' },
        creditUnit: 'ECTS',
        semesters: ['Semestre 1', 'Semestre 2'],
        convocatorias: ['Ordinaria', 'Extraordinaria'],
        targetGPA: 8.0,
        notes: 'Curso anterior de ejemplo archivado.',
        createdAt: new Date(now.getTime() - 365 * 86400000).toISOString(),
      },
    ],
    subjects: [
      {
        id: 'subj_alg',
        yearId: activeYearId,
        name: 'Algoritmos y Estructuras de Datos',
        code: 'AED',
        semester: 'Semestre 1',
        credits: 6,
        difficulty: 5,
        priority: 'critical',
        targetGrade: 8.5,
        color: '#7C6CF0',
        professor: 'Dra. Elena Navarro',
        room: 'Aula 2.4',
        topics: [
          { id: 'top_1', unit: 'Tema 1', title: 'Análisis de complejidad', completed: true, estimatedMinutes: 180, studiedMinutes: 180 },
          { id: 'top_2', unit: 'Tema 2', title: 'Grafos y Dijkstra', completed: false, estimatedMinutes: 240, studiedMinutes: 60 },
        ],
        assessments: [
          { id: 'ass_1', title: 'Parcial 1', type: 'exam', date: addDays(today, -15), weight: 30, convocatoria: 'Evaluación Continua', grade: 8.2, completed: true },
          { id: 'ass_2', title: 'Examen Final', type: 'exam', date: addDays(today, 12), time: '09:30', weight: 70, convocatoria: 'Ordinaria', grade: null, completed: false },
        ],
      },
      {
        id: 'subj_est',
        yearId: activeYearId,
        name: 'Estadística Aplicada',
        code: 'EST',
        semester: 'Semestre 1',
        credits: 6,
        difficulty: 4,
        priority: 'high',
        targetGrade: 8.0,
        color: '#5B7699',
        topics: [
          { id: 'top_3', unit: 'Unidad 1', title: 'Inferencia estadística', completed: false, estimatedMinutes: 180, studiedMinutes: 0 },
        ],
        assessments: [
          { id: 'ass_3', title: 'Informe de Análisis', type: 'delivery', date: addDays(today, 6), time: '18:00', weight: 40, convocatoria: 'Evaluación Continua', grade: null, completed: false },
        ],
      },
      {
        id: 'subj_prev_1',
        yearId: prevYearId,
        name: 'Cálculo I',
        code: 'CAL1',
        semester: 'Semestre 1',
        credits: 6,
        difficulty: 4,
        priority: 'high',
        targetGrade: 7.5,
        color: '#7C6CF0',
        topics: [],
        assessments: [
          { id: 'as_p1', title: 'Nota Final', type: 'exam', date: `${startCalYear}-01-20`, weight: 100, convocatoria: 'Ordinaria', grade: 8.1, completed: true },
        ],
      },
    ],
    goals: [
      {
        id: 'goal_1',
        yearId: activeYearId,
        title: 'Mantener media ponderada ≥ 8.5',
        metricType: 'gpa',
        targetValue: 8.5,
        currentValue: 8.2,
        unit: 'pts',
        completed: false,
      },
    ],
    commitments: [
      {
        id: 'com_1',
        yearId: activeYearId,
        title: 'Clase: Algoritmos',
        category: 'class',
        subjectId: 'subj_alg',
        daysOfWeek: [1, 3],
        startTime: '09:00',
        endTime: '11:00',
        color: '#7C6CF0',
        enabled: true,
      },
    ],
    holidays: [],
    events: [
      {
        id: 'ev_demo_1',
        yearId: activeYearId,
        title: 'Clase: Algoritmos',
        category: 'class',
        date: monday,
        startTime: '09:00',
        endTime: '11:00',
        subjectId: 'subj_alg',
        color: '#7C6CF0',
        priority: 'medium',
        status: 'scheduled',
        recurrence: 'weekly',
        alarmEnabled: true,
        alarmOffsetMinutes: 15,
        alarmSound: 'lavender',
      },
    ],
    alarms: [],
    tasks: [
      {
        id: 'task_demo_1',
        yearId: activeYearId,
        title: 'Preparar práctica de grafos',
        subjectId: 'subj_alg',
        dueDate: addDays(today, 4),
        priority: 'high',
        estimatedMinutes: 90,
        completed: false,
        subtasks: [],
      },
    ],
    preferences: {
      [activeYearId]: createDefaultPreferences(activeYearId),
      [prevYearId]: createDefaultPreferences(prevYearId),
    },
    pomodoroConfig: { ...DEFAULT_POMODORO_CONFIG },
    pomodoroLogs: [],
    globalAlarmMuted: false,
    defaultAlarmSound: 'lavender',
    dismissedSuggestions: [],
    lastSavedAt: now.toISOString(),
  };
}
