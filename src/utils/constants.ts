import type { AlarmSoundId, EventCategory, PomodoroConfig, Priority, SchedulePreferences } from '../types';

export const SUBJECT_COLORS = [
  { name: 'Lavanda', value: '#7C6CF0' },
  { name: 'Azul Grisáceo', value: '#5B7699' },
  { name: 'Índigo Suave', value: '#6366F1' },
  { name: 'Salvia', value: '#5B9A8B' },
  { name: 'Ciruela', value: '#9B6B9E' },
  { name: 'Rosa Cuarzo', value: '#C67B8E' },
  { name: 'Ámbar Arena', value: '#C48F56' },
  { name: 'Cielo Acero', value: '#4D8FAC' },
];

export const CATEGORY_META: Record<
  EventCategory,
  { label: string; color: string; bgSoft: string; textSoft: string }
> = {
  study: {
    label: 'Estudio',
    color: '#7C6CF0',
    bgSoft: 'bg-lavender-100/80 dark:bg-lavender-900/35',
    textSoft: 'text-lavender-700 dark:text-lavender-300',
  },
  class: {
    label: 'Clase',
    color: '#5B7699',
    bgSoft: 'bg-slateblue-100/90 dark:bg-slateblue-800/60',
    textSoft: 'text-slateblue-700 dark:text-slateblue-200',
  },
  work: {
    label: 'Trabajo',
    color: '#C48F56',
    bgSoft: 'bg-amber-100/80 dark:bg-amber-900/30',
    textSoft: 'text-amber-800 dark:text-amber-300',
  },
  exam: {
    label: 'Examen',
    color: '#C65D7B',
    bgSoft: 'bg-rose-100/80 dark:bg-rose-900/35',
    textSoft: 'text-rose-700 dark:text-rose-300',
  },
  delivery: {
    label: 'Entrega',
    color: '#9B6B9E',
    bgSoft: 'bg-purple-100/80 dark:bg-purple-900/35',
    textSoft: 'text-purple-700 dark:text-purple-300',
  },
  break: {
    label: 'Descanso',
    color: '#5B9A8B',
    bgSoft: 'bg-emerald-100/75 dark:bg-emerald-900/30',
    textSoft: 'text-emerald-700 dark:text-emerald-300',
  },
  personal: {
    label: 'Personal',
    color: '#4D8FAC',
    bgSoft: 'bg-sky-100/80 dark:bg-sky-900/30',
    textSoft: 'text-sky-700 dark:text-sky-300',
  },
};

export const PRIORITY_META: Record<
  Priority,
  { label: string; weight: number; badgeClass: string }
> = {
  low: {
    label: 'Baja',
    weight: 1,
    badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
  medium: {
    label: 'Media',
    weight: 2,
    badgeClass: 'bg-slateblue-100 text-slateblue-700 dark:bg-slateblue-800/80 dark:text-slateblue-200',
  },
  high: {
    label: 'Alta',
    weight: 3,
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  },
  critical: {
    label: 'Crítica',
    weight: 4,
    badgeClass: 'bg-rose-100 text-rose-700 dark:bg-rose-900/45 dark:text-rose-300',
  },
};

export const ALARM_SOUNDS: { id: AlarmSoundId; name: string; description: string }[] = [
  { id: 'lavender', name: 'Acorde Lavanda', description: 'Arpegio suave y armónico' },
  { id: 'chime', name: 'Campana Suave', description: 'Tono limpio y calmado' },
  { id: 'focus', name: 'Pulso Enfoque', description: 'Doble pulso minimalista' },
  { id: 'bright', name: 'Despertador Claro', description: 'Aviso enérgico para exámenes' },
];

export const DAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const DAYS_FULL = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

// Monday-first order for UI display
export const WEEKDAYS_MON_FIRST = [1, 2, 3, 4, 5, 6, 0];

export const DEFAULT_GRADING_SCALES = [
  { max: 10, pass: 5, label: '0 – 10 (España / Europa)' },
  { max: 100, pass: 60, label: '0 – 100 (Porcentual)' },
  { max: 4, pass: 2, label: '0 – 4.0 (GPA)' },
  { max: 20, pass: 10, label: '0 – 20 (Francia / LatAm)' },
];

export function createDefaultPreferences(yearId: string): SchedulePreferences {
  return {
    yearId,
    sleepStart: '23:30',
    sleepEnd: '07:30',
    lunchStart: '14:00',
    lunchEnd: '15:00',
    dinnerStart: '21:00',
    dinnerEnd: '21:45',
    maxDailyStudyMinutes: 240, // 4h max realistic study/day
    sessionDurationMinutes: 60,
    breakDurationMinutes: 15,
    minDailyFreeMinutes: 120,
    preferredWindow: 'afternoon',
    studyOnWeekends: true,
    studyOnHolidays: false,
  };
}

export const DEFAULT_POMODORO_CONFIG: PomodoroConfig = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  autoLogToCalendar: true,
  sound: 'lavender',
};

export interface PomodoroPreset {
  id: string;
  name: string;
  description: string;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
}

export const POMODORO_PRESETS: PomodoroPreset[] = [
  {
    id: 'classic',
    name: 'Clásico',
    description: '25 / 5 / 15 min',
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    cyclesBeforeLongBreak: 4,
  },
  {
    id: 'university',
    name: 'Universitario',
    description: '45 / 10 / 20 min',
    focusMinutes: 45,
    shortBreakMinutes: 10,
    longBreakMinutes: 20,
    cyclesBeforeLongBreak: 3,
  },
  {
    id: 'deep',
    name: 'Profundo',
    description: '50 / 10 / 25 min',
    focusMinutes: 50,
    shortBreakMinutes: 10,
    longBreakMinutes: 25,
    cyclesBeforeLongBreak: 3,
  },
  {
    id: 'express',
    name: 'Express',
    description: '15 / 3 / 10 min',
    focusMinutes: 15,
    shortBreakMinutes: 3,
    longBreakMinutes: 10,
    cyclesBeforeLongBreak: 4,
  },
];
