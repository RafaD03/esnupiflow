import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { PomodoroConfig, PomodoroPhase } from '../types';
import { playAlarmSound } from '../utils/audio';
import { pad2, toLocalDateStr } from '../utils/date';
import { createId } from '../utils/id';
import { useApp } from './AppContext';

export function getPhaseDurationSeconds(
  phase: PomodoroPhase,
  config: PomodoroConfig
): number {
  if (phase === 'focus') return Math.max(1, config.focusMinutes) * 60;
  if (phase === 'short_break') return Math.max(1, config.shortBreakMinutes) * 60;
  return Math.max(1, config.longBreakMinutes) * 60;
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${pad2(mins)}:${pad2(secs)}`;
}

export const PHASE_LABELS: Record<PomodoroPhase, string> = {
  focus: 'Enfoque',
  short_break: 'Descanso corto',
  long_break: 'Descanso largo',
};

interface PomodoroContextValue {
  phase: PomodoroPhase;
  secondsLeft: number;
  totalPhaseSeconds: number;
  isRunning: boolean;
  hasStartedCurrentPhase: boolean;
  completedFocusCycles: number;
  subjectId: string;
  taskId: string;
  objective: string;
  setSubjectId: (id: string) => void;
  setTaskId: (id: string) => void;
  setObjective: (val: string) => void;
  start: () => void;
  pause: () => void;
  toggleRun: () => void;
  resetPhase: () => void;
  switchPhase: (nextPhase: PomodoroPhase, autoStart?: boolean) => void;
  skipPhase: () => void;
  adjustCurrentMinutes: (deltaMinutes: number) => void;
  updateConfig: (patch: Partial<PomodoroConfig>) => void;
}

const PomodoroContext = createContext<PomodoroContextValue | null>(null);

const BASE_TITLE = 'StudyFlow — Organizador Universitario Inteligente';

export const PomodoroProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const {
    state,
    dispatch,
    activeYear,
    activeSubjects,
    activeTasks,
    pomodoroConfig,
    notify,
  } = useApp();

  const [phase, setPhase] = useState<PomodoroPhase>('focus');
  const [totalPhaseSeconds, setTotalPhaseSeconds] = useState<number>(() =>
    getPhaseDurationSeconds('focus', pomodoroConfig)
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    getPhaseDurationSeconds('focus', pomodoroConfig)
  );
  const [isRunning, setIsRunning] = useState(false);
  const [hasStartedCurrentPhase, setHasStartedCurrentPhase] = useState(false);
  const [completedFocusCycles, setCompletedFocusCycles] = useState(0);

  const [subjectId, setSubjectId] = useState<string>('');
  const [taskId, setTaskId] = useState<string>('');
  const [objective, setObjective] = useState<string>('');

  // Wall-clock refs for zero-drift countdown even in background tabs
  const endTimestampRef = useRef<number | null>(null);
  const sessionStartedAtRef = useRef<Date | null>(null);

  // Latest state refs for completion handler
  const configRef = useRef(pomodoroConfig);
  configRef.current = pomodoroConfig;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const totalPhaseSecondsRef = useRef(totalPhaseSeconds);
  totalPhaseSecondsRef.current = totalPhaseSeconds;
  const completedCyclesRef = useRef(completedFocusCycles);
  completedCyclesRef.current = completedFocusCycles;
  const subjectIdRef = useRef(subjectId);
  subjectIdRef.current = subjectId;
  const taskIdRef = useRef(taskId);
  taskIdRef.current = taskId;
  const objectiveRef = useRef(objective);
  objectiveRef.current = objective;

  const sendPhaseNotification = useCallback((title: string, body: string) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    try {
      new Notification(title, {
        body,
        icon: '/icon.svg',
        tag: 'studyflow_pomodoro_phase',
      });
    } catch {
      // ignore
    }
  }, []);

  const logCompletedFocus = useCallback(
    (durationMins: number) => {
      const now = new Date();
      const endTimeStr = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
      const startDt =
        sessionStartedAtRef.current || new Date(now.getTime() - durationMins * 60000);
      const startTimeStr = `${pad2(startDt.getHours())}:${pad2(startDt.getMinutes())}`;
      // Ensure endTime > startTime in same day for calendar validity
      const safeStart = startTimeStr < endTimeStr ? startTimeStr : endTimeStr;
      const safeEnd =
        safeStart === endTimeStr
          ? `${pad2(Math.min(23, now.getHours()))}:${pad2(Math.min(59, now.getMinutes() + 1))}`
          : endTimeStr;

      const todayStr = toLocalDateStr(now);
      const subj = activeSubjects.find((s) => s.id === subjectIdRef.current);
      const linkedTask = activeTasks.find((t) => t.id === taskIdRef.current);
      const cleanObjective =
        objectiveRef.current.trim() ||
        (linkedTask ? linkedTask.title : 'Sesión completada en modo Pomodoro');

      dispatch({
        type: 'ADD_POMODORO_LOG',
        payload: {
          id: createId('pom'),
          yearId: activeYear.id,
          date: todayStr,
          startedAt: safeStart,
          endedAt: safeEnd,
          durationMinutes: durationMins,
          subjectId: subj?.id,
          taskId: linkedTask?.id,
          objective: cleanObjective,
        },
      });

      if (configRef.current.autoLogToCalendar) {
        dispatch({
          type: 'UPSERT_EVENT',
          payload: {
            id: createId('ev'),
            yearId: activeYear.id,
            title: subj ? `Pomodoro: ${subj.name}` : 'Sesión Pomodoro de estudio',
            category: 'study',
            date: todayStr,
            startTime: safeStart,
            endTime: safeEnd,
            subjectId: subj?.id,
            taskId: linkedTask?.id,
            objective: cleanObjective,
            description: `Registrado automáticamente desde Pomodoro (${durationMins} min)`,
            color: subj?.color || '#7C6CF0',
            priority: 'medium',
            status: 'completed',
            actualMinutes: durationMins,
            recurrence: 'none',
            alarmEnabled: false,
            alarmOffsetMinutes: 0,
            alarmSound: configRef.current.sound,
          },
        });
      }
    },
    [activeSubjects, activeTasks, activeYear.id, dispatch]
  );

  const completeCurrentPhase = useCallback(
    (skipped = false) => {
      const cfg = configRef.current;
      const finishedPhase = phaseRef.current;
      endTimestampRef.current = null;

      if (!skipped && !state.globalAlarmMuted) {
        playAlarmSound(cfg.sound);
      }

      if (finishedPhase === 'focus') {
        const nextCycles = completedCyclesRef.current + (skipped ? 0 : 1);
        if (!skipped) {
          setCompletedFocusCycles(nextCycles);
          const mins = Math.max(1, Math.round(totalPhaseSecondsRef.current / 60));
          logCompletedFocus(mins);
          notify(
            `¡Pomodoro completado (${mins} min)! Hora de un descanso.`,
            'success'
          );
          sendPhaseNotification(
            'StudyFlow Pomodoro · ¡Enfoque completado!',
            `Completaste ${mins} min de estudio. Tómate un descanso.`
          );
        }

        const isLongBreak =
          nextCycles > 0 && nextCycles % Math.max(1, cfg.cyclesBeforeLongBreak) === 0;
        const nextPhase: PomodoroPhase = isLongBreak ? 'long_break' : 'short_break';
        const nextSecs = getPhaseDurationSeconds(nextPhase, cfg);

        setPhase(nextPhase);
        setTotalPhaseSeconds(nextSecs);
        setSecondsLeft(nextSecs);
        sessionStartedAtRef.current = null;

        if (!skipped && cfg.autoStartBreaks) {
          endTimestampRef.current = Date.now() + nextSecs * 1000;
          setIsRunning(true);
          setHasStartedCurrentPhase(true);
        } else {
          setIsRunning(false);
          setHasStartedCurrentPhase(false);
        }
      } else {
        if (!skipped) {
          notify('Descanso finalizado. ¡Listo para el siguiente bloque de enfoque!', 'info');
          sendPhaseNotification(
            'StudyFlow Pomodoro · Fin del descanso',
            'Es momento de volver a tu sesión de estudio.'
          );
        }

        const nextSecs = getPhaseDurationSeconds('focus', cfg);
        setPhase('focus');
        setTotalPhaseSeconds(nextSecs);
        setSecondsLeft(nextSecs);
        sessionStartedAtRef.current = null;

        if (!skipped && cfg.autoStartFocus) {
          endTimestampRef.current = Date.now() + nextSecs * 1000;
          sessionStartedAtRef.current = new Date();
          setIsRunning(true);
          setHasStartedCurrentPhase(true);
        } else {
          setIsRunning(false);
          setHasStartedCurrentPhase(false);
        }
      }
    },
    [logCompletedFocus, notify, sendPhaseNotification, state.globalAlarmMuted]
  );

  // Accurate 250ms ticker using Date.now()
  useEffect(() => {
    if (!isRunning) return;
    if (!endTimestampRef.current) {
      endTimestampRef.current = Date.now() + secondsLeft * 1000;
    }
    const id = window.setInterval(() => {
      if (!endTimestampRef.current) return;
      const remaining = Math.ceil((endTimestampRef.current - Date.now()) / 1000);
      if (remaining <= 0) {
        setSecondsLeft(0);
        completeCurrentPhase(false);
      } else {
        setSecondsLeft(remaining);
      }
    }, 250);

    return () => window.clearInterval(id);
  }, [isRunning, completeCurrentPhase]);

  // Live countdown in browser tab title
  useEffect(() => {
    if (isRunning) {
      document.title = `${formatCountdown(secondsLeft)} · ${PHASE_LABELS[phase]} — StudyFlow`;
    } else {
      document.title = BASE_TITLE;
    }
    return () => {
      document.title = BASE_TITLE;
    };
  }, [isRunning, secondsLeft, phase]);

  const start = useCallback(() => {
    if (secondsLeft <= 0) {
      const fresh = getPhaseDurationSeconds(phase, pomodoroConfig);
      setTotalPhaseSeconds(fresh);
      setSecondsLeft(fresh);
      endTimestampRef.current = Date.now() + fresh * 1000;
    } else {
      endTimestampRef.current = Date.now() + secondsLeft * 1000;
    }
    if (!sessionStartedAtRef.current && phase === 'focus') {
      sessionStartedAtRef.current = new Date();
    }
    setIsRunning(true);
    setHasStartedCurrentPhase(true);
  }, [phase, pomodoroConfig, secondsLeft]);

  const pause = useCallback(() => {
    if (endTimestampRef.current) {
      const remaining = Math.max(0, Math.ceil((endTimestampRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
    }
    endTimestampRef.current = null;
    setIsRunning(false);
  }, []);

  const toggleRun = useCallback(() => {
    if (isRunning) pause();
    else start();
  }, [isRunning, pause, start]);

  const resetPhase = useCallback(() => {
    endTimestampRef.current = null;
    sessionStartedAtRef.current = null;
    const fresh = getPhaseDurationSeconds(phase, pomodoroConfig);
    setIsRunning(false);
    setHasStartedCurrentPhase(false);
    setTotalPhaseSeconds(fresh);
    setSecondsLeft(fresh);
  }, [phase, pomodoroConfig]);

  const switchPhase = useCallback(
    (nextPhase: PomodoroPhase, autoStart = false) => {
      endTimestampRef.current = null;
      sessionStartedAtRef.current = autoStart && nextPhase === 'focus' ? new Date() : null;
      const fresh = getPhaseDurationSeconds(nextPhase, pomodoroConfig);
      setPhase(nextPhase);
      setTotalPhaseSeconds(fresh);
      setSecondsLeft(fresh);
      if (autoStart) {
        endTimestampRef.current = Date.now() + fresh * 1000;
        setIsRunning(true);
        setHasStartedCurrentPhase(true);
      } else {
        setIsRunning(false);
        setHasStartedCurrentPhase(false);
      }
    },
    [pomodoroConfig]
  );

  const skipPhase = useCallback(() => {
    completeCurrentPhase(true);
  }, [completeCurrentPhase]);

  // Live +/- minute adjustment even while running or paused!
  const adjustCurrentMinutes = useCallback(
    (deltaMinutes: number) => {
      const deltaSecs = deltaMinutes * 60;
      setSecondsLeft((prev) => {
        const next = Math.max(60, Math.min(180 * 60, prev + deltaSecs));
        if (isRunning) {
          endTimestampRef.current = Date.now() + next * 1000;
        }
        setTotalPhaseSeconds((prevTotal) =>
          !hasStartedCurrentPhase ? next : Math.max(prevTotal, next)
        );
        return next;
      });
    },
    [hasStartedCurrentPhase, isRunning]
  );

  // Persist config changes and immediately reflect duration changes on the current phase if idle
  const updateConfig = useCallback(
    (patch: Partial<PomodoroConfig>) => {
      const next: PomodoroConfig = {
        ...pomodoroConfig,
        ...patch,
        focusMinutes: Math.max(1, Math.min(180, Math.round(patch.focusMinutes ?? pomodoroConfig.focusMinutes))),
        shortBreakMinutes: Math.max(1, Math.min(60, Math.round(patch.shortBreakMinutes ?? pomodoroConfig.shortBreakMinutes))),
        longBreakMinutes: Math.max(1, Math.min(90, Math.round(patch.longBreakMinutes ?? pomodoroConfig.longBreakMinutes))),
        cyclesBeforeLongBreak: Math.max(1, Math.min(10, Math.round(patch.cyclesBeforeLongBreak ?? pomodoroConfig.cyclesBeforeLongBreak))),
      };
      dispatch({ type: 'UPDATE_POMODORO_CONFIG', payload: next });

      // If timer isn't actively running and current phase's configured duration changed, update immediately!
      if (!isRunning) {
        const prevDur = getPhaseDurationSeconds(phase, pomodoroConfig);
        const nextDur = getPhaseDurationSeconds(phase, next);
        if (prevDur !== nextDur) {
          setTotalPhaseSeconds(nextDur);
          setSecondsLeft(nextDur);
          setHasStartedCurrentPhase(false);
        }
      }
    },
    [dispatch, isRunning, phase, pomodoroConfig]
  );

  const value = useMemo<PomodoroContextValue>(
    () => ({
      phase,
      secondsLeft,
      totalPhaseSeconds,
      isRunning,
      hasStartedCurrentPhase,
      completedFocusCycles,
      subjectId,
      taskId,
      objective,
      setSubjectId,
      setTaskId,
      setObjective,
      start,
      pause,
      toggleRun,
      resetPhase,
      switchPhase,
      skipPhase,
      adjustCurrentMinutes,
      updateConfig,
    }),
    [
      phase,
      secondsLeft,
      totalPhaseSeconds,
      isRunning,
      hasStartedCurrentPhase,
      completedFocusCycles,
      subjectId,
      taskId,
      objective,
      start,
      pause,
      toggleRun,
      resetPhase,
      switchPhase,
      skipPhase,
      adjustCurrentMinutes,
      updateConfig,
    ]
  );

  return (
    <PomodoroContext.Provider value={value}>{children}</PomodoroContext.Provider>
  );
};

export function usePomodoro(): PomodoroContextValue {
  const ctx = useContext(PomodoroContext);
  if (!ctx) throw new Error('usePomodoro must be used inside PomodoroProvider');
  return ctx;
}
