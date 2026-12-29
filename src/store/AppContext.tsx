import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import type {
  AcademicGoal,
  AcademicYear,
  ActiveAlarmAlert,
  AlarmSoundId,
  AppState,
  CalendarEvent,
  FixedCommitment,
  HolidayRange,
  NavSection,
  PomodoroConfig,
  PomodoroSessionLog,
  SchedulePreferences,
  StandaloneAlarm,
  Subject,
  Task,
} from '../types';
import { createDefaultPreferences, DEFAULT_POMODORO_CONFIG } from '../utils/constants';
import { createId } from '../utils/id';
import { createStarterState } from './seed';

const STORAGE_KEY = 'studyflow_state_v1';

export interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'info' | 'warning' | 'error';
}

type Action =
  | { type: 'LOAD_STATE'; payload: AppState }
  | { type: 'SET_THEME'; payload: 'light' | 'dark' }
  | { type: 'TOGGLE_THEME' }
  | { type: 'SET_ACTIVE_YEAR'; payload: string }
  | { type: 'ADD_YEAR'; payload: { year: AcademicYear; prefs: SchedulePreferences; duplicateFromYearId?: string; copySubjects?: boolean; copyCommitments?: boolean } }
  | { type: 'UPDATE_YEAR'; payload: AcademicYear }
  | { type: 'DELETE_YEAR'; payload: string }
  | { type: 'UPSERT_SUBJECT'; payload: Subject }
  | { type: 'DELETE_SUBJECT'; payload: string }
  | { type: 'UPSERT_GOAL'; payload: AcademicGoal }
  | { type: 'DELETE_GOAL'; payload: string }
  | { type: 'UPSERT_EVENT'; payload: CalendarEvent }
  | { type: 'ADD_EVENTS_BATCH'; payload: { events: CalendarEvent[]; replaceAutoInRange?: { start: string; end: string; yearId: string } } }
  | { type: 'DELETE_EVENT'; payload: string }
  | { type: 'UPSERT_TASK'; payload: Task }
  | { type: 'DELETE_TASK'; payload: string }
  | { type: 'UPSERT_ALARM'; payload: StandaloneAlarm }
  | { type: 'DELETE_ALARM'; payload: string }
  | { type: 'UPSERT_COMMITMENT'; payload: FixedCommitment }
  | { type: 'DELETE_COMMITMENT'; payload: string }
  | { type: 'UPSERT_HOLIDAY'; payload: HolidayRange }
  | { type: 'DELETE_HOLIDAY'; payload: string }
  | { type: 'UPDATE_PREFS'; payload: SchedulePreferences }
  | { type: 'UPDATE_POMODORO_CONFIG'; payload: PomodoroConfig }
  | { type: 'ADD_POMODORO_LOG'; payload: PomodoroSessionLog }
  | { type: 'DELETE_POMODORO_LOG'; payload: string }
  | { type: 'SET_GLOBAL_MUTE'; payload: boolean }
  | { type: 'SET_DEFAULT_SOUND'; payload: AlarmSoundId }
  | { type: 'DISMISS_SUGGESTION'; payload: string }
  | { type: 'RESET_DISMISSED_SUGGESTIONS' };

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const exists = list.some((x) => x.id === item.id);
  return exists ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

function appReducer(state: AppState, action: Action): AppState {
  const nowIso = new Date().toISOString();
  switch (action.type) {
    case 'LOAD_STATE':
      return { ...action.payload, lastSavedAt: nowIso };
    case 'SET_THEME':
      return { ...state, theme: action.payload, lastSavedAt: nowIso };
    case 'TOGGLE_THEME':
      return { ...state, theme: state.theme === 'dark' ? 'light' : 'dark', lastSavedAt: nowIso };
    case 'SET_ACTIVE_YEAR':
      return { ...state, activeYearId: action.payload, lastSavedAt: nowIso };
    case 'ADD_YEAR': {
      const { year, prefs, duplicateFromYearId, copySubjects, copyCommitments } = action.payload;
      let newSubjects = state.subjects;
      let newCommitments = state.commitments;
      const subjectIdMap = new Map<string, string>();

      if (duplicateFromYearId && copySubjects) {
        const srcSubjects = state.subjects.filter((s) => s.yearId === duplicateFromYearId);
        const cloned = srcSubjects.map((s) => {
          const newId = createId('subj');
          subjectIdMap.set(s.id, newId);
          return {
            ...s,
            id: newId,
            yearId: year.id,
            topics: s.topics.map((t) => ({
              ...t,
              id: createId('top'),
              completed: false,
              studiedMinutes: 0,
            })),
            assessments: s.assessments.map((a) => ({
              ...a,
              id: createId('ass'),
              grade: null,
              completed: false,
            })),
          };
        });
        newSubjects = [...state.subjects, ...cloned];
      }

      if (duplicateFromYearId && copyCommitments) {
        const srcCommitments = state.commitments.filter((c) => c.yearId === duplicateFromYearId);
        const clonedC = srcCommitments.map((c) => ({
          ...c,
          id: createId('com'),
          yearId: year.id,
          subjectId: c.subjectId ? subjectIdMap.get(c.subjectId) : undefined,
        }));
        newCommitments = [...state.commitments, ...clonedC];
      }

      return {
        ...state,
        activeYearId: year.id,
        years: [year, ...state.years],
        subjects: newSubjects,
        commitments: newCommitments,
        preferences: { ...state.preferences, [year.id]: prefs },
        lastSavedAt: nowIso,
      };
    }
    case 'UPDATE_YEAR':
      return {
        ...state,
        years: state.years.map((y) => (y.id === action.payload.id ? action.payload : y)),
        lastSavedAt: nowIso,
      };
    case 'DELETE_YEAR': {
      if (state.years.length <= 1) return state;
      const id = action.payload;
      const remainingYears = state.years.filter((y) => y.id !== id);
      const nextActive = state.activeYearId === id ? remainingYears[0].id : state.activeYearId;
      const nextPrefs = { ...state.preferences };
      delete nextPrefs[id];
      return {
        ...state,
        activeYearId: nextActive,
        years: remainingYears,
        subjects: state.subjects.filter((s) => s.yearId !== id),
        goals: state.goals.filter((g) => g.yearId !== id),
        events: state.events.filter((e) => e.yearId !== id),
        alarms: state.alarms.filter((a) => a.yearId !== id),
        tasks: state.tasks.filter((t) => t.yearId !== id),
        commitments: state.commitments.filter((c) => c.yearId !== id),
        holidays: state.holidays.filter((h) => h.yearId !== id),
        preferences: nextPrefs,
        lastSavedAt: nowIso,
      };
    }
    case 'UPSERT_SUBJECT':
      return { ...state, subjects: upsertById(state.subjects, action.payload), lastSavedAt: nowIso };
    case 'DELETE_SUBJECT':
      return {
        ...state,
        subjects: state.subjects.filter((s) => s.id !== action.payload),
        events: state.events.map((e) =>
          e.subjectId === action.payload ? { ...e, subjectId: undefined } : e
        ),
        tasks: state.tasks.map((t) =>
          t.subjectId === action.payload ? { ...t, subjectId: undefined } : t
        ),
        lastSavedAt: nowIso,
      };
    case 'UPSERT_GOAL':
      return { ...state, goals: upsertById(state.goals, action.payload), lastSavedAt: nowIso };
    case 'DELETE_GOAL':
      return { ...state, goals: state.goals.filter((g) => g.id !== action.payload), lastSavedAt: nowIso };
    case 'UPSERT_EVENT':
      return { ...state, events: upsertById(state.events, action.payload), lastSavedAt: nowIso };
    case 'ADD_EVENTS_BATCH': {
      let base = state.events;
      if (action.payload.replaceAutoInRange) {
        const { start, end, yearId } = action.payload.replaceAutoInRange;
        base = base.filter(
          (e) =>
            !(
              e.yearId === yearId &&
              e.isAutoGenerated &&
              e.status === 'scheduled' &&
              (e.category === 'study' || e.category === 'break') &&
              e.date >= start &&
              e.date <= end
            )
        );
      }
      return { ...state, events: [...base, ...action.payload.events], lastSavedAt: nowIso };
    }
    case 'DELETE_EVENT':
      return { ...state, events: state.events.filter((e) => e.id !== action.payload), lastSavedAt: nowIso };
    case 'UPSERT_TASK':
      return { ...state, tasks: upsertById(state.tasks, action.payload), lastSavedAt: nowIso };
    case 'DELETE_TASK':
      return { ...state, tasks: state.tasks.filter((t) => t.id !== action.payload), lastSavedAt: nowIso };
    case 'UPSERT_ALARM':
      return { ...state, alarms: upsertById(state.alarms, action.payload), lastSavedAt: nowIso };
    case 'DELETE_ALARM':
      return { ...state, alarms: state.alarms.filter((a) => a.id !== action.payload), lastSavedAt: nowIso };
    case 'UPSERT_COMMITMENT':
      return { ...state, commitments: upsertById(state.commitments, action.payload), lastSavedAt: nowIso };
    case 'DELETE_COMMITMENT':
      return { ...state, commitments: state.commitments.filter((c) => c.id !== action.payload), lastSavedAt: nowIso };
    case 'UPSERT_HOLIDAY':
      return { ...state, holidays: upsertById(state.holidays, action.payload), lastSavedAt: nowIso };
    case 'DELETE_HOLIDAY':
      return { ...state, holidays: state.holidays.filter((h) => h.id !== action.payload), lastSavedAt: nowIso };
    case 'UPDATE_PREFS':
      return {
        ...state,
        preferences: { ...state.preferences, [action.payload.yearId]: action.payload },
        lastSavedAt: nowIso,
      };
    case 'UPDATE_POMODORO_CONFIG':
      return {
        ...state,
        pomodoroConfig: action.payload,
        lastSavedAt: nowIso,
      };
    case 'ADD_POMODORO_LOG':
      return {
        ...state,
        pomodoroLogs: [action.payload, ...(state.pomodoroLogs || [])],
        lastSavedAt: nowIso,
      };
    case 'DELETE_POMODORO_LOG':
      return {
        ...state,
        pomodoroLogs: (state.pomodoroLogs || []).filter((l) => l.id !== action.payload),
        lastSavedAt: nowIso,
      };
    case 'SET_GLOBAL_MUTE':
      return { ...state, globalAlarmMuted: action.payload, lastSavedAt: nowIso };
    case 'SET_DEFAULT_SOUND':
      return { ...state, defaultAlarmSound: action.payload, lastSavedAt: nowIso };
    case 'DISMISS_SUGGESTION':
      return {
        ...state,
        dismissedSuggestions: state.dismissedSuggestions.includes(action.payload)
          ? state.dismissedSuggestions
          : [...state.dismissedSuggestions, action.payload],
        lastSavedAt: nowIso,
      };
    case 'RESET_DISMISSED_SUGGESTIONS':
      return { ...state, dismissedSuggestions: [], lastSavedAt: nowIso };
    default:
      return state;
  }
}

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.years) && parsed.years.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fallback to starter state
  }
  return createStarterState();
}

interface AppContextValue {
  state: AppState;
  dispatch: React.Dispatch<Action>;
  activeYear: AcademicYear;
  activeSubjects: Subject[];
  activeGoals: AcademicGoal[];
  activeEvents: CalendarEvent[];
  activeTasks: Task[];
  activeAlarms: StandaloneAlarm[];
  activeCommitments: FixedCommitment[];
  activeHolidays: HolidayRange[];
  activePrefs: SchedulePreferences;
  pomodoroConfig: PomodoroConfig;
  activePomodoroLogs: PomodoroSessionLog[];
  currentSection: NavSection;
  setCurrentSection: (s: NavSection) => void;
  toasts: ToastMessage[];
  notify: (text: string, type?: ToastMessage['type']) => void;
  activeAlarmAlerts: ActiveAlarmAlert[];
  pushAlarmAlert: (alert: ActiveAlarmAlert) => void;
  dismissAlarmAlert: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(appReducer, undefined, loadInitialState);
  const [currentSection, setCurrentSection] = useState<NavSection>('dashboard');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [activeAlarmAlerts, setActiveAlarmAlerts] = useState<ActiveAlarmAlert[]>([]);

  // Auto-save to localStorage on every state update
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota exceeded safeguard
    }
  }, [state]);

  // Sync light/dark theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    const isDark = state.theme === 'dark';
    root.classList.toggle('dark', isDark);
    root.setAttribute('data-theme', state.theme);
  }, [state.theme]);

  const notify = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const pushAlarmAlert = useCallback((alert: ActiveAlarmAlert) => {
    setActiveAlarmAlerts((prev) =>
      prev.some((a) => a.id === alert.id) ? prev : [alert, ...prev]
    );
  }, []);

  const dismissAlarmAlert = useCallback((id: string) => {
    setActiveAlarmAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const activeYear = useMemo(
    () => state.years.find((y) => y.id === state.activeYearId) || state.years[0],
    [state.years, state.activeYearId]
  );

  const activeSubjects = useMemo(
    () => state.subjects.filter((s) => s.yearId === activeYear.id),
    [state.subjects, activeYear.id]
  );

  const activeGoals = useMemo(
    () => state.goals.filter((g) => g.yearId === activeYear.id),
    [state.goals, activeYear.id]
  );

  const activeEvents = useMemo(
    () => state.events.filter((e) => e.yearId === activeYear.id),
    [state.events, activeYear.id]
  );

  const activeTasks = useMemo(
    () => state.tasks.filter((t) => t.yearId === activeYear.id),
    [state.tasks, activeYear.id]
  );

  const activeAlarms = useMemo(
    () => state.alarms.filter((a) => a.yearId === activeYear.id),
    [state.alarms, activeYear.id]
  );

  const activeCommitments = useMemo(
    () => state.commitments.filter((c) => c.yearId === activeYear.id),
    [state.commitments, activeYear.id]
  );

  const activeHolidays = useMemo(
    () => state.holidays.filter((h) => h.yearId === activeYear.id),
    [state.holidays, activeYear.id]
  );

  const activePrefs = useMemo(
    () => state.preferences[activeYear.id] || createDefaultPreferences(activeYear.id),
    [state.preferences, activeYear.id]
  );

  const pomodoroConfig = useMemo(
    () => ({ ...DEFAULT_POMODORO_CONFIG, ...(state.pomodoroConfig || {}) }),
    [state.pomodoroConfig]
  );

  const activePomodoroLogs = useMemo(
    () => (state.pomodoroLogs || []).filter((l) => l.yearId === activeYear.id),
    [state.pomodoroLogs, activeYear.id]
  );

  const value: AppContextValue = {
    state,
    dispatch,
    activeYear,
    activeSubjects,
    activeGoals,
    activeEvents,
    activeTasks,
    activeAlarms,
    activeCommitments,
    activeHolidays,
    activePrefs,
    pomodoroConfig,
    activePomodoroLogs,
    currentSection,
    setCurrentSection,
    toasts,
    notify,
    activeAlarmAlerts,
    pushAlarmAlert,
    dismissAlarmAlert,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

// oxlint-disable-next-line react/only-export-components
export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
