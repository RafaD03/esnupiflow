import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, CheckCircle2, Clock, Target, TrendingUp } from 'lucide-react';
import { useToday } from '../hooks/useToday';
import { useApp } from '../store/AppContext';
import { addDays, durationMinutes, formatShortDate, startOfWeekMonday } from '../utils/date';
import { calculateWeightedGPA } from '../utils/grades';

export const AnalyticsPage: React.FC = () => {
  const {
    state,
    activeYear,
    activeSubjects,
    activeGoals,
    activeEvents,
    activeTasks,
  } = useApp();

  const [rangeMode, setRangeMode] = useState<'week' | 'month'>('week');
  const today = useToday();

  const gpa = useMemo(() => calculateWeightedGPA(activeSubjects), [activeSubjects]);

  // Study hours by subject (planned vs real)
  const studyBySubject = useMemo(() => {
    const map = new Map<string, { name: string; color: string; plannedH: number; realH: number }>();
    for (const s of activeSubjects) {
      map.set(s.id, { name: s.code || s.name.slice(0, 8), color: s.color, plannedH: 0, realH: 0 });
    }
    for (const ev of activeEvents) {
      if (ev.category !== 'study' || !ev.subjectId) continue;
      const entry = map.get(ev.subjectId);
      if (!entry) continue;
      const p = durationMinutes(ev.startTime, ev.endTime) / 60;
      entry.plannedH += p;
      if (ev.status === 'completed') {
        entry.realH += (ev.actualMinutes || durationMinutes(ev.startTime, ev.endTime)) / 60;
      }
    }
    return Array.from(map.values()).map((r) => ({
      ...r,
      plannedH: Number(r.plannedH.toFixed(1)),
      realH: Number(r.realH.toFixed(1)),
    }));
  }, [activeSubjects, activeEvents]);

  // Planned vs Real time trend (Weekly: 7 days, Monthly: last 4 weeks)
  const timeTrendData = useMemo(() => {
    if (rangeMode === 'week') {
      const monday = startOfWeekMonday(today);
      const dayLabels = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
      return Array.from({ length: 7 }, (_, i) => {
        const d = addDays(monday, i);
        const dayStudy = activeEvents.filter((e) => e.category === 'study' && e.date === d);
        const planned = dayStudy.reduce(
          (s, e) => s + durationMinutes(e.startTime, e.endTime) / 60,
          0
        );
        const real = dayStudy
          .filter((e) => e.status === 'completed')
          .reduce(
            (s, e) => s + (e.actualMinutes || durationMinutes(e.startTime, e.endTime)) / 60,
            0
          );
        return {
          label: dayLabels[i],
          Planificado: Number(planned.toFixed(1)),
          Real: Number(real.toFixed(1)),
        };
      });
    } else {
      // Last 4 weeks
      const thisMonday = startOfWeekMonday(today);
      return [3, 2, 1, 0].map((weeksAgo) => {
        const wStart = addDays(thisMonday, -weeksAgo * 7);
        const wEnd = addDays(wStart, 6);
        const wStudy = activeEvents.filter(
          (e) => e.category === 'study' && e.date >= wStart && e.date <= wEnd
        );
        const planned = wStudy.reduce(
          (s, e) => s + durationMinutes(e.startTime, e.endTime) / 60,
          0
        );
        const real = wStudy
          .filter((e) => e.status === 'completed')
          .reduce(
            (s, e) => s + (e.actualMinutes || durationMinutes(e.startTime, e.endTime)) / 60,
            0
          );
        return {
          label: weeksAgo === 0 ? 'Esta sem.' : formatShortDate(wStart),
          Planificado: Number(planned.toFixed(1)),
          Real: Number(real.toFixed(1)),
        };
      });
    }
  }, [activeEvents, rangeMode, today]);

  // Grade evolution across graded assessments sorted chronologically
  const gradeEvolution = useMemo(() => {
    const pts: Array<{ date: string; label: string; nota: number; objetivo: number; subject: string }> = [];
    for (const s of activeSubjects) {
      for (const a of s.assessments) {
        if (a.grade === null) continue;
        pts.push({
          date: a.date,
          label: `${formatShortDate(a.date)} (${s.code})`,
          nota: a.grade,
          objetivo: s.targetGrade,
          subject: s.name,
        });
      }
    }
    return pts.sort((a, b) => a.date.localeCompare(b.date));
  }, [activeSubjects]);

  // Tasks breakdown
  const tasksBreakdown = useMemo(() => {
    const completed = activeTasks.filter((t) => t.completed).length;
    const overdue = activeTasks.filter((t) => !t.completed && t.dueDate < today).length;
    const pending = activeTasks.filter((t) => !t.completed && t.dueDate >= today).length;
    return [
      { name: 'Completadas', value: completed, color: '#5B9A8B' },
      { name: 'Pendientes', value: pending, color: '#7C6CF0' },
      { name: 'Atrasadas', value: overdue, color: '#D96B83' },
    ];
  }, [activeTasks, today]);

  // Compliance & total hours KPIs
  const kpis = useMemo(() => {
    const studyEvents = activeEvents.filter((e) => e.category === 'study');
    const evaluated = studyEvents.filter(
      (e) => e.status === 'completed' || e.status === 'missed'
    );
    const completed = studyEvents.filter((e) => e.status === 'completed');
    const compliancePct =
      evaluated.length > 0 ? Math.round((completed.length / evaluated.length) * 100) : 100;

    const totalRealHours = Number(
      (
        completed.reduce(
          (s, e) => s + (e.actualMinutes || durationMinutes(e.startTime, e.endTime)),
          0
        ) / 60
      ).toFixed(1)
    );
    const totalPlannedHours = Number(
      (
        studyEvents.reduce((s, e) => s + durationMinutes(e.startTime, e.endTime), 0) / 60
      ).toFixed(1)
    );

    const monday = startOfWeekMonday(today);
    const sunday = addDays(monday, 6);
    const weekRealHours = Number(
      (
        completed
          .filter((e) => e.date >= monday && e.date <= sunday)
          .reduce(
            (s, e) => s + (e.actualMinutes || durationMinutes(e.startTime, e.endTime)),
            0
          ) / 60
      ).toFixed(1)
    );

    return { compliancePct, totalRealHours, totalPlannedHours, weekRealHours };
  }, [activeEvents, today]);

  // Multi-year comparison (Requirement 10)
  const historicalYearsData = useMemo(() => {
    return state.years
      .slice()
      .reverse()
      .map((y) => {
        const ySubjs = state.subjects.filter((s) => s.yearId === y.id);
        const yGpa = calculateWeightedGPA(ySubjs).weightedAverage || 0;
        const yStudyH = Number(
          (
            state.events
              .filter(
                (e) => e.yearId === y.id && e.category === 'study' && e.status === 'completed'
              )
              .reduce(
                (s, e) => s + (e.actualMinutes || durationMinutes(e.startTime, e.endTime)),
                0
              ) / 60
          ).toFixed(1)
        );
        return {
          curso: y.name.replace('Curso ', ''),
          Media: yGpa,
          Horas: yStudyH,
        };
      });
  }, [state.years, state.subjects, state.events]);

  return (
    <div className="animate-fade-up space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Seguimiento del Rendimiento
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Visualiza horas dedicadas, cumplimiento del horario, evolución de notas y comparación histórica.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-white p-1 shadow-2xs dark:bg-[#181B26]">
          <button
            type="button"
            onClick={() => setRangeMode('week')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              rangeMode === 'week'
                ? 'bg-lavender-600 text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Vista Semanal
          </button>
          <button
            type="button"
            onClick={() => setRangeMode('month')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              rangeMode === 'month'
                ? 'bg-lavender-600 text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Vista Mensual
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-4 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Media académica</span>
            <Award className="h-4 w-4 text-lavender-500" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {gpa.weightedAverage ?? '—'}{' '}
            <span className="text-xs font-normal text-slate-400">
              / {activeYear.gradingScale.max}
            </span>
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Objetivo: {activeYear.targetGPA}</p>
        </div>

        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-4 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Cumplimiento horario</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {kpis.compliancePct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-400">De sesiones evaluadas</p>
        </div>

        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-4 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Tiempo real vs plan</span>
            <Clock className="h-4 w-4 text-slateblue-500" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {kpis.totalRealHours} h{' '}
            <span className="text-xs font-normal text-slate-400">
              / {kpis.totalPlannedHours} h
            </span>
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Acumulado en {activeYear.name}</p>
        </div>

        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-4 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Tareas completadas</span>
            <TrendingUp className="h-4 w-4 text-lavender-500" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {tasksBreakdown[0].value}{' '}
            <span className="text-xs font-normal text-slate-400">/ {activeTasks.length}</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {tasksBreakdown[2].value} atrasada(s)
          </p>
        </div>
      </div>

      {/* Charts Grid Row 1 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Planned vs Real Time */}
        <section className="min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <h2 className="mb-1 text-sm font-bold text-slate-900 dark:text-white">
            Tiempo planificado vs Tiempo real ({rangeMode === 'week' ? 'Semana actual' : 'Últimas 4 semanas'})
          </h2>
          <p className="mb-4 text-xs text-slate-400">Horas de estudio registradas</p>
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeTrendData} barGap={4} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" opacity={0.35} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit="h" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Planificado" fill="#C4B5FD" maxBarSize={28} radius={[6, 6, 0, 0]} />
                <Bar dataKey="Real" fill="#7C6CF0" maxBarSize={28} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Study Hours by Subject */}
        <section className="min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <h2 className="mb-1 text-sm font-bold text-slate-900 dark:text-white">
            Horas de estudio por asignatura
          </h2>
          <p className="mb-4 text-xs text-slate-400">Comparativa entre horas planificadas y reales</p>
          <div className="h-64 w-full min-w-0">
            {studyBySubject.length === 0 ? (
              <p className="pt-20 text-center text-xs text-slate-400">
                Añade asignaturas y sesiones de estudio para ver esta gráfica.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={studyBySubject} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" opacity={0.35} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit="h" />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="plannedH" name="Planificado (h)" fill="#9FB5CE" maxBarSize={32} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="realH" name="Real (h)" fill="#5B7699" maxBarSize={32} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Charts Grid Row 2 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Grade Evolution */}
        <section className="min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F2] bg-white p-5 lg:col-span-2 dark:border-[#252A3C] dark:bg-[#181B26]">
          <h2 className="mb-1 text-sm font-bold text-slate-900 dark:text-white">
            Evolución de calificaciones
          </h2>
          <p className="mb-4 text-xs text-slate-400">
            Notas obtenidas frente al objetivo de cada asignatura
          </p>
          <div className="h-64 w-full min-w-0">
            {gradeEvolution.length === 0 ? (
              <p className="pt-20 text-center text-xs text-slate-400">
                Registra calificaciones en Organización Académica para visualizar tu evolución.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={gradeEvolution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" opacity={0.35} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, activeYear.gradingScale.max]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line
                    type="monotone"
                    dataKey="nota"
                    name="Nota obtenida"
                    stroke="#7C6CF0"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="objetivo"
                    name="Objetivo"
                    stroke="#5B9A8B"
                    strokeDasharray="5 5"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Tasks Status Donut */}
        <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <h2 className="mb-1 text-sm font-bold text-slate-900 dark:text-white">
            Estado de tareas
          </h2>
          <p className="mb-2 text-xs text-slate-400">Distribución actual del curso</p>
          <div className="mx-auto h-48 w-full max-w-[220px] min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={tasksBreakdown.filter((d) => d.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={44}
                  outerRadius={70}
                  paddingAngle={4}
                >
                  {tasksBreakdown
                    .filter((d) => d.value > 0)
                    .map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
            {tasksBreakdown.map((item) => (
              <div key={item.name} className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span>
                  {item.name} ({item.value})
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Row 3: Goals Progress + Multi-Year Historical Comparison */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="mb-3 flex items-center gap-2">
            <Target className="h-4 w-4 text-lavender-600" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Progreso hacia tus objetivos
            </h2>
          </div>
          <div className="space-y-4">
            {activeGoals.length === 0 ? (
              <p className="text-xs text-slate-400">Sin objetivos definidos en este curso.</p>
            ) : (
              activeGoals.map((g) => {
                const live =
                  g.metricType === 'gpa'
                    ? gpa.weightedAverage || 0
                    : g.metricType === 'study_hours_week'
                      ? kpis.weekRealHours
                      : g.metricType === 'tasks_completed'
                        ? tasksBreakdown[0].value
                        : g.currentValue;
                const pct = Math.min(100, Math.round((live / Math.max(0.01, g.targetValue)) * 100));
                return (
                  <div key={g.id}>
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {g.title}
                      </span>
                      <span className="font-bold text-lavender-600 dark:text-lavender-400">
                        {live} / {g.targetValue} {g.unit} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-lavender-500 to-slateblue-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <h2 className="mb-1 text-sm font-bold text-slate-900 dark:text-white">
            Comparativa histórica entre cursos académicos
          </h2>
          <p className="mb-4 text-xs text-slate-400">
            Evolución de media ponderada por curso guardado
          </p>
          <div className="h-52 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={historicalYearsData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" opacity={0.35} />
                <XAxis dataKey="curso" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, activeYear.gradingScale.max]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="Media" name="Media Ponderada" fill="#7C6CF0" maxBarSize={64} radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
};
