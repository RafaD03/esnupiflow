import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Flame,
  Plus,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
  Wand2,
} from 'lucide-react';
import { analyzeStudentWorkspace } from '../engine/assistant';
import { useToday } from '../hooks/useToday';
import { useApp } from '../store/AppContext';
import type { CalendarEvent } from '../types';
import { CATEGORY_META, PRIORITY_META } from '../utils/constants';
import {
  addDays,
  daysBetween,
  durationMinutes,
  formatDuration,
  formatShortDate,
  formatSpanishDate,
  startOfWeekMonday,
} from '../utils/date';
import { calculateWeightedGPA } from '../utils/grades';
import { getEventsForDate } from '../utils/overlap';

interface DashboardPageProps {
  onOpenNewEvent: (defaultDate?: string) => void;
  onEditEvent: (ev: CalendarEvent) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onOpenNewEvent,
  onEditEvent,
}) => {
  const {
    state,
    dispatch,
    activeYear,
    activeSubjects,
    activeGoals,
    activeEvents,
    activeTasks,
    activeCommitments,
    activeHolidays,
    activePrefs,
    setCurrentSection,
    notify,
  } = useApp();

  const today = useToday();
  const weekStart = startOfWeekMonday(today);
  const weekEnd = addDays(weekStart, 6);

  const subjectMap = useMemo(
    () => new Map(activeSubjects.map((s) => [s.id, s])),
    [activeSubjects]
  );

  const gpaSummary = useMemo(() => calculateWeightedGPA(activeSubjects), [activeSubjects]);

  const todayEvents = useMemo(
    () => getEventsForDate(activeEvents, today),
    [activeEvents, today]
  );

  // Weekly study hours & compliance
  const weeklyStats = useMemo(() => {
    const weekStudy = activeEvents.filter(
      (e) => e.category === 'study' && e.date >= weekStart && e.date <= weekEnd
    );
    const completedMins = weekStudy
      .filter((e) => e.status === 'completed')
      .reduce((s, e) => s + (e.actualMinutes || durationMinutes(e.startTime, e.endTime)), 0);
    const plannedMins = weekStudy.reduce(
      (s, e) => s + durationMinutes(e.startTime, e.endTime),
      0
    );

    const evaluatedStudy = activeEvents.filter(
      (e) => e.category === 'study' && (e.status === 'completed' || e.status === 'missed')
    );
    const compliance =
      evaluatedStudy.length > 0
        ? Math.round(
            (evaluatedStudy.filter((e) => e.status === 'completed').length /
              evaluatedStudy.length) *
              100
          )
        : 100;

    return { completedMins, plannedMins, compliance };
  }, [activeEvents, weekStart, weekEnd]);

  // Upcoming exams & deliveries across all subjects
  const upcomingAssessments = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      type: string;
      date: string;
      daysLeft: number;
      subjectName: string;
      color: string;
      weight: number;
    }> = [];
    for (const s of activeSubjects) {
      for (const a of s.assessments) {
        if (a.completed || a.date < today) continue;
        items.push({
          id: a.id,
          title: a.title,
          type: a.type,
          date: a.date,
          daysLeft: daysBetween(today, a.date),
          subjectName: s.name,
          color: s.color,
          weight: a.weight,
        });
      }
    }
    return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  }, [activeSubjects, today]);

  const pendingTasks = useMemo(
    () =>
      activeTasks
        .filter((t) => !t.completed)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [activeTasks]
  );

  const overdueTasksCount = useMemo(
    () => pendingTasks.filter((t) => t.dueDate < today).length,
    [pendingTasks, today]
  );

  const analysis = useMemo(
    () =>
      analyzeStudentWorkspace({
        yearId: activeYear.id,
        subjects: activeSubjects,
        events: activeEvents,
        tasks: activeTasks,
        commitments: activeCommitments,
        holidays: activeHolidays,
        prefs: activePrefs,
        defaultSound: state.defaultAlarmSound,
        dismissedIds: state.dismissedSuggestions,
        todayStr: today,
      }),
    [
      activeYear.id,
      activeSubjects,
      activeEvents,
      activeTasks,
      activeCommitments,
      activeHolidays,
      activePrefs,
      state.defaultAlarmSound,
      state.dismissedSuggestions,
      today,
    ]
  );

  const toggleEventDone = (ev: CalendarEvent) => {
    const nextStatus = ev.status === 'completed' ? 'scheduled' : 'completed';
    dispatch({
      type: 'UPSERT_EVENT',
      payload: {
        ...ev,
        status: nextStatus,
        actualMinutes:
          nextStatus === 'completed'
            ? ev.actualMinutes || durationMinutes(ev.startTime, ev.endTime)
            : ev.actualMinutes,
      },
    });
    notify(
      nextStatus === 'completed'
        ? `"${ev.title}" completada`
        : `"${ev.title}" marcada como pendiente`,
      'success'
    );
  };

  const toggleTaskDone = (taskId: string) => {
    const t = activeTasks.find((x) => x.id === taskId);
    if (!t) return;
    dispatch({
      type: 'UPSERT_TASK',
      payload: {
        ...t,
        completed: !t.completed,
        completedAt: !t.completed ? new Date().toISOString() : undefined,
      },
    });
    notify(!t.completed ? 'Tarea completada' : 'Tarea reabierta', 'success');
  };

  return (
    <div className="animate-fade-up space-y-6">
      {/* Top greeting & quick actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-wide text-lavender-600 uppercase dark:text-lavender-400">
            {activeYear.name} · {formatSpanishDate(today, true)}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
            Tu espacio de estudio hoy
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Organiza clases, trabajo, descansos y objetivos sin sobrecargar tu semana.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenNewEvent(today)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-lavender-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-lavender-700"
          >
            <Plus className="h-4 w-4" />
            Nueva actividad
          </button>
          <button
            type="button"
            onClick={() => setCurrentSection('pomodoro')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1EE] bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-lavender-50 hover:text-lavender-700 dark:border-[#2B3044] dark:bg-[#181B26] dark:text-slate-200 dark:hover:bg-[#222638]"
          >
            <Timer className="h-4 w-4 text-lavender-500" />
            Pomodoro
          </button>
          <button
            type="button"
            onClick={() => setCurrentSection('scheduler')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1EE] bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-lavender-50 hover:text-lavender-700 dark:border-[#2B3044] dark:bg-[#181B26] dark:text-slate-200 dark:hover:bg-[#222638]"
          >
            <Wand2 className="h-4 w-4 text-lavender-500" />
            Generar horario
          </button>
          <button
            type="button"
            onClick={() => setCurrentSection('assistant')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1EE] bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-lavender-50 hover:text-lavender-700 dark:border-[#2B3044] dark:bg-[#181B26] dark:text-slate-200 dark:hover:bg-[#222638]"
          >
            <Sparkles className="h-4 w-4 text-lavender-500" />
            Asistente
            {analysis.proposals.length > 0 && (
              <span className="rounded-full bg-lavender-100 px-1.5 py-0.5 text-[10px] font-bold text-lavender-700 dark:bg-lavender-900/60 dark:text-lavender-300">
                {analysis.proposals.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Guided onboarding when starting from a blank academic year */}
      {(activeSubjects.length === 0 || (activeEvents.length === 0 && activeTasks.length === 0)) && (
        <section className="rounded-2xl border border-lavender-200/90 bg-gradient-to-br from-lavender-50/85 via-white to-slateblue-50/60 p-5 shadow-2xs dark:border-lavender-800/50 dark:from-[#1D1B30] dark:via-[#181B26] dark:to-[#171E2C]">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender-100 px-2.5 py-0.5 text-[11px] font-bold text-lavender-700 dark:bg-lavender-900/60 dark:text-lavender-300">
                <Sparkles className="h-3 w-3" />
                Bienvenido a esnupiflow
              </span>
              <h2 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                Empieza configurando tu curso desde cero
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Tu espacio arranca limpio para ti. Introduce tus materias, exámenes y disponibilidad, y esnupiflow organizará tu semana automáticamente.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '1',
                title: 'Añade tus asignaturas',
                desc: 'Créditos, dificultad, prioridad y nota objetivo.',
                done: activeSubjects.length > 0,
                cta: 'Ir a Asignaturas',
                section: 'academics' as const,
              },
              {
                step: '2',
                title: 'Introduce exámenes y entregas',
                desc: 'Fechas, pesos (%) y convocatorias.',
                done: activeSubjects.some((s) => s.assessments.length > 0),
                cta: 'Añadir fechas',
                section: 'academics' as const,
              },
              {
                step: '3',
                title: 'Define clases, trabajo y sueño',
                desc: 'Tu disponibilidad real y festivos.',
                done: activeCommitments.length > 0,
                cta: 'Configurar horarios',
                section: 'scheduler' as const,
              },
              {
                step: '4',
                title: 'Genera tu horario inteligente',
                desc: 'Sesiones equilibradas con objetivos concretos.',
                done: activeEvents.some((e) => e.category === 'study'),
                cta: 'Generar horario',
                section: 'scheduler' as const,
              },
            ].map((item) => (
              <button
                key={item.step}
                type="button"
                onClick={() => setCurrentSection(item.section)}
                className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                  item.done
                    ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                    : 'border-[#E7E4F0] bg-white/90 hover:border-lavender-400 hover:shadow-xs dark:border-[#2A2F42] dark:bg-[#141722]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-lg text-xs font-bold ${
                        item.done
                          ? 'bg-emerald-500 text-white'
                          : 'bg-lavender-100 text-lavender-700 dark:bg-lavender-900/50 dark:text-lavender-300'
                      }`}
                    >
                      {item.done ? '✓' : item.step}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </div>
                  <h3 className="mt-2.5 text-xs font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
                <span className="mt-2.5 text-[11px] font-semibold text-lavender-600 dark:text-lavender-400">
                  {item.done ? 'Completado' : item.cta}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* KPI cards strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-4 shadow-2xs dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Media ponderada
            </span>
            <TrendingUp className="h-4 w-4 text-lavender-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {gpaSummary.weightedAverage !== null ? gpaSummary.weightedAverage : '—'}
            </span>
            <span className="text-xs text-slate-400">/ {activeYear.gradingScale.max}</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Objetivo: {activeYear.targetGPA} · {gpaSummary.totalCredits} {activeYear.creditUnit}
          </p>
        </div>

        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-4 shadow-2xs dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Estudio esta semana
            </span>
            <Clock className="h-4 w-4 text-slateblue-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {(weeklyStats.completedMins / 60).toFixed(1)} h
            </span>
            <span className="text-xs text-slate-400">
              / {(weeklyStats.plannedMins / 60).toFixed(1)} h plan
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Cumplimiento global: {weeklyStats.compliance}%
          </p>
        </div>

        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-4 shadow-2xs dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tareas activas
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {pendingTasks.length}
            </span>
            {overdueTasksCount > 0 && (
              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
                {overdueTasksCount} atrasada{overdueTasksCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {activeTasks.filter((t) => t.completed).length} completadas este curso
          </p>
        </div>

        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-4 shadow-2xs dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tiempo libre semanal
            </span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {analysis.availability.freeHours} h
            </span>
            <span className="text-xs text-slate-400">
              ({analysis.availability.utilizationPercent}% ocup.)
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Margen saludable garantizado
          </p>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Left 2 cols: Today's Structured Timeline + Pending Tasks */}
        <div className="space-y-6 xl:col-span-2">
          {/* Today's Structured Timeline */}
          <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 shadow-2xs dark:border-[#252A3C] dark:bg-[#181B26]">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-4 w-4 text-lavender-600 dark:text-lavender-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Agenda de hoy
                </h2>
                <span className="rounded-full bg-lavender-50 px-2 py-0.5 text-[11px] font-semibold text-lavender-700 dark:bg-lavender-900/40 dark:text-lavender-300">
                  {todayEvents.length} bloque{todayEvents.length !== 1 ? 's' : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCurrentSection('calendar')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-lavender-600 hover:text-lavender-700 dark:text-lavender-400"
              >
                Ver calendario <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {todayEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#DFDCEB] bg-[#FAF9FC] p-6 text-center dark:border-[#2D3348] dark:bg-[#131620]">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No tienes bloques programados para hoy.
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Usa el generador inteligente para crear sesiones equilibradas o añade una actividad manual.
                </p>
                <div className="mt-3 flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentSection('scheduler')}
                    className="rounded-xl bg-lavender-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-lavender-700"
                  >
                    Generar horario
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenNewEvent(today)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Añadir actividad
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {todayEvents.map((ev) => {
                  const subj = ev.subjectId ? subjectMap.get(ev.subjectId) : undefined;
                  const meta = CATEGORY_META[ev.category];
                  const dur = durationMinutes(ev.startTime, ev.endTime);
                  const isDone = ev.status === 'completed';

                  return (
                    <div
                      key={`${ev.id}_${ev.instanceDate}`}
                      className={`group flex items-start gap-3 rounded-xl border p-3.5 transition ${
                        isDone
                          ? 'border-emerald-200/70 bg-emerald-50/35 dark:border-emerald-900/40 dark:bg-emerald-950/20'
                          : 'border-[#ECEAF4] bg-[#FAF9FC]/70 hover:border-lavender-300 hover:bg-white dark:border-[#262B3E] dark:bg-[#141722] dark:hover:border-lavender-700/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleEventDone(ev)}
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                          isDone
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-slate-300 hover:border-lavender-500 dark:border-slate-600'
                        }`}
                        title={isDone ? 'Marcar como pendiente' : 'Marcar como completada'}
                      >
                        {isDone && <CheckCircle2 className="h-3.5 w-3.5" />}
                      </button>

                      <div
                        className="w-1 self-stretch rounded-full"
                        style={{ backgroundColor: ev.color || subj?.color || meta.color }}
                      />

                      <div
                        className="min-w-0 flex-1 cursor-pointer"
                        onClick={() => onEditEvent(ev)}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                            {ev.startTime} – {ev.endTime}
                          </span>
                          <span className="text-[11px] text-slate-400">({formatDuration(dur)})</span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${meta.bgSoft} ${meta.textSoft}`}
                          >
                            {meta.label}
                          </span>
                          {ev.alarmEnabled && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-lavender-600 dark:text-lavender-400">
                              <Bell className="h-3 w-3" /> -{ev.alarmOffsetMinutes}m
                            </span>
                          )}
                        </div>
                        <p
                          className={`mt-0.5 text-sm font-semibold ${
                            isDone
                              ? 'text-slate-400 line-through'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {ev.title}
                        </p>
                        {ev.objective && (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Objetivo: {ev.objective}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Priority Tasks Snapshot */}
          <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 shadow-2xs dark:border-[#252A3C] dark:bg-[#181B26]">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-lavender-600 dark:text-lavender-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Próximas tareas prioritarias
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCurrentSection('tasks')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-lavender-600 hover:text-lavender-700 dark:text-lavender-400"
              >
                Gestionar tareas <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {pendingTasks.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                ¡Todo al día! No tienes tareas pendientes.
              </p>
            ) : (
              <div className="space-y-2">
                {pendingTasks.slice(0, 5).map((task) => {
                  const subj = task.subjectId ? subjectMap.get(task.subjectId) : undefined;
                  const isOverdue = task.dueDate < today;
                  const doneSubs = task.subtasks.filter((st) => st.completed).length;

                  return (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#ECEAF4] bg-[#FAF9FC]/60 px-3.5 py-2.5 dark:border-[#262B3E] dark:bg-[#141722]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={task.completed}
                          onChange={() => toggleTaskDone(task.id)}
                          className="h-4 w-4 shrink-0 cursor-pointer accent-lavender-600"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                            {task.title}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            {subj && (
                              <span className="inline-flex items-center gap-1 font-medium">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: subj.color }}
                                />
                                {subj.code || subj.name}
                              </span>
                            )}
                            <span className={isOverdue ? 'font-semibold text-rose-600 dark:text-rose-400' : ''}>
                              {isOverdue ? 'Atrasada · ' : 'Vence '}
                              {formatShortDate(task.dueDate)}
                            </span>
                            {task.subtasks.length > 0 && (
                              <span>
                                · {doneSubs}/{task.subtasks.length} subtareas
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_META[task.priority].badgeClass}`}
                      >
                        {PRIORITY_META[task.priority].label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right col: Smart Assistant Preview + Upcoming Exams + Academic Goals */}
        <div className="space-y-6">
          {/* Assistant Highlights */}
          <section className="rounded-2xl border border-lavender-200/80 bg-gradient-to-br from-lavender-50/80 via-white to-slateblue-50/50 p-5 shadow-2xs dark:border-lavender-800/50 dark:from-[#1D1B30] dark:via-[#181B26] dark:to-[#171E2C]">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-lavender-600 dark:text-lavender-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Asistente inteligente
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCurrentSection('assistant')}
                className="text-xs font-semibold text-lavender-600 hover:underline dark:text-lavender-400"
              >
                Abrir panel
              </button>
            </div>

            {analysis.subjectRecommendations[0] && (
              <div className="rounded-xl bg-white/85 p-3 text-xs shadow-2xs dark:bg-[#141724]/90">
                <p className="font-semibold text-slate-800 dark:text-slate-100">
                  Prioridad recomendada hoy: {analysis.subjectRecommendations[0].subject.name}
                </p>
                <p className="mt-1 text-slate-500 dark:text-slate-400">
                  {analysis.subjectRecommendations[0].reasons.join(' · ')}
                </p>
              </div>
            )}

            {analysis.proposals.length > 0 ? (
              <div className="mt-3 space-y-2">
                {analysis.proposals.slice(0, 2).map((prop) => (
                  <div
                    key={prop.id}
                    className="flex items-start gap-2 rounded-xl border border-lavender-200/60 bg-white/80 p-2.5 text-xs dark:border-lavender-900/40 dark:bg-[#141724]/80"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lavender-600 dark:text-lavender-400" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-800 dark:text-slate-100">{prop.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {prop.impactLabel}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
                Tu horario está equilibrado y sin solapamientos detectados.
              </p>
            )}
          </section>

          {/* Upcoming Exams & Deliveries */}
          <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 shadow-2xs dark:border-[#252A3C] dark:bg-[#181B26]">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-slateblue-500" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Próximos exámenes y entregas
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCurrentSection('academics')}
                className="text-xs font-semibold text-lavender-600 hover:underline dark:text-lavender-400"
              >
                Ver todo
              </button>
            </div>

            {upcomingAssessments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No hay exámenes ni entregas pendientes registrados.
              </p>
            ) : (
              <div className="space-y-2.5">
                {upcomingAssessments.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF9FC] p-2.5 dark:bg-[#131620]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-8 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                          {item.title}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {item.subjectName} · {item.weight}%
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold ${
                        item.daysLeft <= 5
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                          : 'bg-lavender-100 text-lavender-700 dark:bg-lavender-900/40 dark:text-lavender-300'
                      }`}
                    >
                      {item.daysLeft === 0 ? 'Hoy' : `En ${item.daysLeft}d`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* General Academic Goals snapshot */}
          <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 shadow-2xs dark:border-[#252A3C] dark:bg-[#181B26]">
            <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
              Objetivos del curso
            </h2>
            {activeGoals.length === 0 ? (
              <p className="text-xs text-slate-500">Define tus objetivos en Organización Académica.</p>
            ) : (
              <div className="space-y-3">
                {activeGoals.slice(0, 3).map((g) => {
                  const liveValue =
                    g.metricType === 'gpa'
                      ? gpaSummary.weightedAverage || 0
                      : g.metricType === 'study_hours_week'
                        ? Number((weeklyStats.completedMins / 60).toFixed(1))
                        : g.metricType === 'tasks_completed'
                          ? activeTasks.filter((t) => t.completed).length
                          : g.currentValue;
                  const pct = Math.min(100, Math.round((liveValue / Math.max(0.01, g.targetValue)) * 100));

                  return (
                    <div key={g.id}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                          {g.title}
                        </span>
                        <span className="ml-2 shrink-0 font-semibold text-lavender-600 dark:text-lavender-400">
                          {liveValue} / {g.targetValue} {g.unit}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-lavender-500 to-slateblue-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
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
