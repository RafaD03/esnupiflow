import React, { useMemo } from 'react';
import {
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Coffee,
  Flame,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Sliders,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useToday } from '../hooks/useToday';
import { useApp } from '../store/AppContext';
import { usePomodoro } from '../store/PomodoroContext';
import type { AlarmSoundId, PomodoroPhase } from '../types';
import { playAlarmSound } from '../utils/audio';
import { ALARM_SOUNDS, POMODORO_PRESETS } from '../utils/constants';
import { formatDuration } from '../utils/date';
import { formatCountdown, PHASE_LABELS } from '../utils/pomodoro';

export const PomodoroPage: React.FC = () => {
  const {
    dispatch,
    activeSubjects,
    activeTasks,
    pomodoroConfig,
    activePomodoroLogs,
    notify,
  } = useApp();

  const {
    phase,
    secondsLeft,
    totalPhaseSeconds,
    isRunning,
    completedFocusCycles,
    subjectId,
    taskId,
    objective,
    setSubjectId,
    setTaskId,
    setObjective,
    toggleRun,
    resetPhase,
    switchPhase,
    skipPhase,
    adjustCurrentMinutes,
    updateConfig,
  } = usePomodoro();

  const today = useToday();

  const subjectMap = useMemo(
    () => new Map(activeSubjects.map((s) => [s.id, s])),
    [activeSubjects]
  );

  const pendingTasks = useMemo(
    () =>
      activeTasks
        .filter((t) => !t.completed && (!subjectId || t.subjectId === subjectId))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [activeTasks, subjectId]
  );

  const selectedSubject = subjectId ? subjectMap.get(subjectId) : undefined;
  const selectedTask = taskId ? activeTasks.find((t) => t.id === taskId) : undefined;

  const todayLogs = useMemo(
    () => activePomodoroLogs.filter((l) => l.date === today),
    [activePomodoroLogs, today]
  );

  const todayFocusMinutes = useMemo(
    () => todayLogs.reduce((sum, l) => sum + l.durationMinutes, 0),
    [todayLogs]
  );

  // Circular SVG ring math
  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const progress =
    totalPhaseSeconds > 0
      ? Math.min(1, Math.max(0, 1 - secondsLeft / totalPhaseSeconds))
      : 0;
  const strokeDashoffset = circumference * (1 - progress);

  const ringColor =
    phase === 'focus'
      ? selectedSubject?.color || '#7C6CF0'
      : phase === 'short_break'
        ? '#5B9A8B'
        : '#5B7699';

  const activePresetId = useMemo(() => {
    const match = POMODORO_PRESETS.find(
      (p) =>
        p.focusMinutes === pomodoroConfig.focusMinutes &&
        p.shortBreakMinutes === pomodoroConfig.shortBreakMinutes &&
        p.longBreakMinutes === pomodoroConfig.longBreakMinutes &&
        p.cyclesBeforeLongBreak === pomodoroConfig.cyclesBeforeLongBreak
    );
    return match?.id || 'custom';
  }, [pomodoroConfig]);

  const handleSelectTask = (newTaskId: string) => {
    setTaskId(newTaskId);
    const found = activeTasks.find((t) => t.id === newTaskId);
    if (found) {
      if (found.subjectId && !subjectId) setSubjectId(found.subjectId);
      if (!objective.trim()) setObjective(found.title);
    }
  };

  const handleCompleteSelectedTask = () => {
    if (!selectedTask) return;
    dispatch({
      type: 'UPSERT_TASK',
      payload: {
        ...selectedTask,
        completed: true,
        completedAt: new Date().toISOString(),
      },
    });
    setTaskId('');
    notify(`Tarea "${selectedTask.title}" marcada como completada`, 'success');
  };

  const cycleProgressInBlock =
    completedFocusCycles % Math.max(1, pomodoroConfig.cyclesBeforeLongBreak);

  return (
    <div className="animate-fade-up space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-wide text-lavender-600 uppercase dark:text-lavender-400">
            Estudio Enfocado · Temporizador Personalizable
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            Modo Pomodoro
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Ajusta libremente tus tiempos de enfoque y descanso. Cada sesión completada puede sumarse automáticamente a tu calendario y estadísticas.
          </p>
        </div>

        {/* Today's compact stats pills */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-[#EAE7F2] bg-white px-3.5 py-2 text-xs dark:border-[#252A3C] dark:bg-[#181B26]">
            <Flame className="h-4 w-4 text-lavender-500" />
            <span className="text-slate-500 dark:text-slate-400">Hoy:</span>
            <strong className="font-bold text-slate-900 dark:text-white">
              {todayLogs.length} ciclo{todayLogs.length !== 1 ? 's' : ''}
            </strong>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-[#EAE7F2] bg-white px-3.5 py-2 text-xs dark:border-[#252A3C] dark:bg-[#181B26]">
            <Clock className="h-4 w-4 text-slateblue-500" />
            <span className="text-slate-500 dark:text-slate-400">Tiempo enfocado:</span>
            <strong className="font-bold text-slate-900 dark:text-white">
              {formatDuration(todayFocusMinutes)}
            </strong>
          </div>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left 7 cols: Focus Timer Card + Session Context */}
        <div className="space-y-6 xl:col-span-7">
          {/* Primary Timer Card */}
          <section className="flex flex-col items-center rounded-2xl border border-[#EAE7F2] bg-white p-6 shadow-2xs sm:p-8 dark:border-[#252A3C] dark:bg-[#181B26]">
            {/* Phase selector tabs */}
            <div className="inline-flex flex-wrap justify-center gap-1 rounded-2xl bg-[#F3F1F8] p-1.5 dark:bg-[#121520]">
              {(
                [
                  { id: 'focus', label: `Enfoque (${pomodoroConfig.focusMinutes}m)` },
                  { id: 'short_break', label: `Descanso corto (${pomodoroConfig.shortBreakMinutes}m)` },
                  { id: 'long_break', label: `Descanso largo (${pomodoroConfig.longBreakMinutes}m)` },
                ] as { id: PomodoroPhase; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchPhase(item.id, false)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    phase === item.id
                      ? 'bg-white text-lavender-700 shadow-xs dark:bg-[#222638] dark:text-lavender-300'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Circular Progress Ring */}
            <div className="relative my-7 flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
              <svg
                className="h-full w-full -rotate-90"
                viewBox="0 0 260 260"
                aria-hidden="true"
              >
                <circle
                  cx="130"
                  cy="130"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="10"
                  className="text-slate-100 dark:text-[#23283B]"
                />
                <circle
                  cx="130"
                  cy="130"
                  r={radius}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-[stroke-dashoffset] duration-300 ease-linear"
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F3FA] px-3 py-1 text-[11px] font-semibold text-slate-600 dark:bg-[#222638] dark:text-slate-300">
                  {phase === 'focus' ? (
                    <Sparkles className="h-3 w-3 text-lavender-500" />
                  ) : (
                    <Coffee className="h-3 w-3 text-emerald-500" />
                  )}
                  {PHASE_LABELS[phase]}
                </span>

                <span
                  data-testid="pomodoro-display"
                  className="font-display mt-2 text-5xl font-extrabold tracking-tight tabular-nums text-slate-900 sm:text-6xl dark:text-white"
                >
                  {formatCountdown(secondsLeft)}
                </span>

                {selectedSubject && phase === 'focus' && (
                  <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: selectedSubject.color }}
                    />
                    {selectedSubject.name}
                  </span>
                )}

                {/* Cycle dots */}
                <div className="mt-3 flex items-center gap-1.5" title="Progreso hacia el descanso largo">
                  {Array.from({ length: pomodoroConfig.cyclesBeforeLongBreak }, (_, i) => {
                    const filled = i < cycleProgressInBlock;
                    return (
                      <span
                        key={i}
                        className={`h-2 w-2 rounded-full transition ${
                          filled
                            ? 'bg-lavender-600 dark:bg-lavender-400'
                            : 'bg-slate-200 dark:bg-slate-700'
                        }`}
                      />
                    );
                  })}
                  <span className="ml-1 text-[10px] font-medium text-slate-400">
                    {cycleProgressInBlock}/{pomodoroConfig.cyclesBeforeLongBreak}
                  </span>
                </div>
              </div>
            </div>

            {/* Live on-the-fly time adjustment buttons */}
            <div className="mb-5 flex flex-wrap items-center justify-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-slate-400">
                Ajuste rápido:
              </span>
              {[-5, -1, 1, 5].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => adjustCurrentMinutes(delta)}
                  className="inline-flex items-center gap-0.5 rounded-lg border border-[#E4E1EE] bg-[#FAF9FC] px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-lavender-400 hover:bg-lavender-50 hover:text-lavender-700 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-slate-300 dark:hover:bg-[#222638]"
                >
                  {delta > 0 ? `+${delta}` : delta} min
                </button>
              ))}
            </div>

            {/* Main Play / Pause / Reset / Skip controls */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={resetPhase}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] text-slate-600 transition hover:bg-slate-100 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-slate-300 dark:hover:bg-slate-800"
                title="Reiniciar fase actual"
                aria-label="Reiniciar"
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              <button
                type="button"
                data-testid="pomodoro-toggle"
                onClick={toggleRun}
                className="inline-flex h-12 min-w-[164px] items-center justify-center gap-2 rounded-2xl bg-lavender-600 px-7 text-sm font-bold text-white shadow-md shadow-lavender-600/20 transition hover:bg-lavender-700 active:scale-[0.98]"
              >
                {isRunning ? (
                  <>
                    <Pause className="h-4 w-4" />
                    Pausar
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    {secondsLeft < totalPhaseSeconds ? 'Reanudar' : 'Iniciar'}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={skipPhase}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] text-slate-600 transition hover:bg-slate-100 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-slate-300 dark:hover:bg-slate-800"
                title="Saltar a la siguiente fase"
                aria-label="Saltar fase"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            </div>
          </section>

          {/* Academic Session Context Card */}
          <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 shadow-2xs dark:border-[#252A3C] dark:bg-[#181B26]">
            <div className="mb-3.5 flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-lavender-600 dark:text-lavender-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Contexto de la sesión actual
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Asignatura
                </label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs text-slate-800 outline-none focus:border-lavender-500 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
                >
                  <option value="">Estudio general (sin asignatura)</option>
                  {activeSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Tarea pendiente vinculada
                </label>
                <select
                  value={taskId}
                  onChange={(e) => handleSelectTask(e.target.value)}
                  className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs text-slate-800 outline-none focus:border-lavender-500 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
                >
                  <option value="">Ninguna tarea seleccionada</option>
                  {pendingTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Objetivo concreto de este bloque
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={objective}
                    onChange={(e) => setObjective(e.target.value)}
                    placeholder="Ej. Resolver 3 ejercicios de grafos y repasar apuntes"
                    className="flex-1 rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-lavender-500 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
                  />
                  {selectedTask && !selectedTask.completed && (
                    <button
                      type="button"
                      onClick={handleCompleteSelectedTask}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                      title="Marcar la tarea vinculada como completada"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Completar tarea
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right 5 cols: Customizable Durations & Preferences + Today's Log */}
        <div className="space-y-6 xl:col-span-5">
          {/* Duration Customizer Card */}
          <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 shadow-2xs dark:border-[#252A3C] dark:bg-[#181B26]">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-lavender-600 dark:text-lavender-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Configuración de tiempos
                </h2>
              </div>
              <span className="rounded-full bg-lavender-50 px-2.5 py-0.5 text-[10px] font-semibold text-lavender-700 dark:bg-lavender-900/40 dark:text-lavender-300">
                {activePresetId === 'custom' ? 'Personalizado' : 'Preajuste'}
              </span>
            </div>

            {/* Quick Presets */}
            <div className="mb-5 grid grid-cols-2 gap-2">
              {POMODORO_PRESETS.map((preset) => {
                const isSelected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      updateConfig({
                        focusMinutes: preset.focusMinutes,
                        shortBreakMinutes: preset.shortBreakMinutes,
                        longBreakMinutes: preset.longBreakMinutes,
                        cyclesBeforeLongBreak: preset.cyclesBeforeLongBreak,
                      })
                    }
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      isSelected
                        ? 'border-lavender-500 bg-lavender-50/80 dark:border-lavender-500 dark:bg-lavender-950/35'
                        : 'border-[#EAE7F2] bg-[#FAF9FC] hover:border-lavender-300 dark:border-[#262B3D] dark:bg-[#131620]'
                    }`}
                  >
                    <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
                      {preset.name}
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {preset.description}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Modifiable Duration Controls (Numeric + Stepper + Slider) */}
            <div className="space-y-4">
              {(
                [
                  {
                    key: 'focusMinutes',
                    label: 'Duración de enfoque',
                    min: 1,
                    max: 180,
                    step: 1,
                    unit: 'min',
                    value: pomodoroConfig.focusMinutes,
                  },
                  {
                    key: 'shortBreakMinutes',
                    label: 'Descanso corto',
                    min: 1,
                    max: 45,
                    step: 1,
                    unit: 'min',
                    value: pomodoroConfig.shortBreakMinutes,
                  },
                  {
                    key: 'longBreakMinutes',
                    label: 'Descanso largo',
                    min: 5,
                    max: 90,
                    step: 1,
                    unit: 'min',
                    value: pomodoroConfig.longBreakMinutes,
                  },
                  {
                    key: 'cyclesBeforeLongBreak',
                    label: 'Ciclos hasta descanso largo',
                    min: 1,
                    max: 8,
                    step: 1,
                    unit: 'ciclos',
                    value: pomodoroConfig.cyclesBeforeLongBreak,
                  },
                ] as const
              ).map((field) => (
                <div key={field.key}>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor={`pom_${field.key}`}
                      className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      {field.label}
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig({ [field.key]: Math.max(field.min, field.value - field.step) })
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E1EE] bg-[#FAF9FC] text-slate-600 hover:bg-lavender-50 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-slate-300"
                        aria-label={`Reducir ${field.label}`}
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <input
                        id={`pom_${field.key}`}
                        type="number"
                        min={field.min}
                        max={field.max}
                        value={field.value}
                        onChange={(e) => {
                          const parsed = parseInt(e.target.value, 10);
                          if (!Number.isNaN(parsed)) {
                            updateConfig({ [field.key]: parsed });
                          }
                        }}
                        className="w-16 rounded-lg border border-[#E4E1EE] bg-[#FAF9FC] px-2 py-1 text-center text-xs font-bold text-slate-900 outline-none focus:border-lavender-500 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig({ [field.key]: Math.min(field.max, field.value + field.step) })
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E1EE] bg-[#FAF9FC] text-slate-600 hover:bg-lavender-50 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-slate-300"
                        aria-label={`Aumentar ${field.label}`}
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    value={field.value}
                    onChange={(e) => updateConfig({ [field.key]: Number(e.target.value) })}
                    className="h-1.5 w-full cursor-pointer accent-lavender-600"
                  />
                </div>
              ))}
            </div>

            {/* Sound & Behavior Toggles */}
            <div className="mt-5 space-y-2.5 border-t border-[#EFEBF7] pt-4 dark:border-[#252A3C]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Sonido al finalizar
                </span>
                <div className="flex items-center gap-1.5">
                  <select
                    value={pomodoroConfig.sound}
                    onChange={(e) =>
                      updateConfig({ sound: e.target.value as AlarmSoundId })
                    }
                    className="rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-2.5 py-1.5 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
                  >
                    {ALARM_SOUNDS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => playAlarmSound(pomodoroConfig.sound)}
                    className="rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] p-1.5 text-lavender-600 hover:bg-lavender-50 dark:border-[#2A2F42] dark:bg-[#131620]"
                    title="Probar sonido"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarCheck2 className="h-3.5 w-3.5 text-lavender-500" />
                  Guardar sesiones completadas en Calendario y Estadísticas
                </span>
                <input
                  type="checkbox"
                  checked={pomodoroConfig.autoLogToCalendar}
                  onChange={(e) => updateConfig({ autoLogToCalendar: e.target.checked })}
                  className="h-4 w-4 accent-lavender-600"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>Iniciar descansos automáticamente</span>
                <input
                  type="checkbox"
                  checked={pomodoroConfig.autoStartBreaks}
                  onChange={(e) => updateConfig({ autoStartBreaks: e.target.checked })}
                  className="h-4 w-4 accent-lavender-600"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>Iniciar siguiente bloque de enfoque automáticamente</span>
                <input
                  type="checkbox"
                  checked={pomodoroConfig.autoStartFocus}
                  onChange={(e) => updateConfig({ autoStartFocus: e.target.checked })}
                  className="h-4 w-4 accent-lavender-600"
                />
              </label>
            </div>
          </section>

          {/* Today's Completed Pomodoro Log */}
          <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 shadow-2xs dark:border-[#252A3C] dark:bg-[#181B26]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Sesiones completadas hoy ({todayLogs.length})
              </h2>
              <span className="text-xs font-semibold text-lavender-600 dark:text-lavender-400">
                {formatDuration(todayFocusMinutes)}
              </span>
            </div>

            {todayLogs.length === 0 ? (
              <p className="rounded-xl bg-[#FAF9FC] py-5 text-center text-xs text-slate-400 dark:bg-[#131620]">
                Completa tu primer bloque de enfoque para verlo registrado aquí.
              </p>
            ) : (
              <div className="space-y-2">
                {todayLogs.map((log) => {
                  const subj = log.subjectId ? subjectMap.get(log.subjectId) : undefined;
                  return (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#ECEAF4] bg-[#FAF9FC] px-3 py-2.5 text-xs dark:border-[#262B3D] dark:bg-[#131620]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="h-7 w-1 shrink-0 rounded-full"
                          style={{ backgroundColor: subj?.color || '#7C6CF0' }}
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                            {subj ? `${subj.code} · ` : ''}
                            {log.objective || 'Sesión Pomodoro'}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {log.startedAt}–{log.endedAt} · {log.durationMinutes} min
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'DELETE_POMODORO_LOG', payload: log.id })}
                        className="rounded-lg p-1 text-slate-400 hover:text-rose-500"
                        title="Eliminar registro"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
