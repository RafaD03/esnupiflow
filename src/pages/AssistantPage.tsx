import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Check,
  Clock,
  Coffee,
  Flame,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  analyzeStudentWorkspace,
  buildUnforeseenReorganization,
  type AssistantProposal,
  type UnforeseenPlanResult,
  type UnforeseenScenario,
} from '../engine/assistant';
import { useToday } from '../hooks/useToday';
import { useApp } from '../store/AppContext';
import type { CalendarEvent } from '../types';
import { formatShortDate } from '../utils/date';

interface AssistantPageProps {
  onEditEvent: (ev: CalendarEvent) => void;
}

export const AssistantPage: React.FC<AssistantPageProps> = ({ onEditEvent }) => {
  const {
    state,
    dispatch,
    activeYear,
    activeSubjects,
    activeEvents,
    activeTasks,
    activeCommitments,
    activeHolidays,
    activePrefs,
    notify,
  } = useApp();

  const today = useToday();

  // Unforeseen reorganizer state
  const [scenario, setScenario] = useState<UnforeseenScenario>('no_study_today');
  const [targetDate, setTargetDate] = useState(today);
  const [blockStart, setBlockStart] = useState('16:00');
  const [blockEnd, setBlockEnd] = useState('20:00');
  const [unforeseenPlan, setUnforeseenPlan] = useState<UnforeseenPlanResult | null>(null);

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

  const handleAcceptProposal = (prop: AssistantProposal) => {
    if (prop.payload?.eventToUpdate) {
      const target = activeEvents.find((e) => e.id === prop.payload!.eventToUpdate!.id);
      if (target) {
        dispatch({
          type: 'UPSERT_EVENT',
          payload: {
            ...target,
            date: prop.payload.eventToUpdate.date,
            startTime: prop.payload.eventToUpdate.startTime,
            endTime: prop.payload.eventToUpdate.endTime,
          },
        });
      }
    }
    if (prop.payload?.eventToAdd) {
      dispatch({ type: 'UPSERT_EVENT', payload: prop.payload.eventToAdd });
    }
    if (prop.payload?.prefsPatch) {
      dispatch({
        type: 'UPDATE_PREFS',
        payload: { ...activePrefs, ...prop.payload.prefsPatch },
      });
    }
    dispatch({ type: 'DISMISS_SUGGESTION', payload: prop.id });
    notify(`Propuesta aplicada: ${prop.title}`, 'success');
  };

  const handleModifyProposal = (prop: AssistantProposal) => {
    if (prop.payload?.eventToUpdate) {
      const target = activeEvents.find((e) => e.id === prop.payload!.eventToUpdate!.id);
      if (target) {
        onEditEvent({
          ...target,
          date: prop.payload.eventToUpdate.date,
          startTime: prop.payload.eventToUpdate.startTime,
          endTime: prop.payload.eventToUpdate.endTime,
        });
        return;
      }
    }
    if (prop.payload?.eventToAdd) {
      onEditEvent(prop.payload.eventToAdd);
    }
  };

  const handleRejectProposal = (propId: string) => {
    dispatch({ type: 'DISMISS_SUGGESTION', payload: propId });
    notify('Propuesta rechazada', 'info');
  };

  const handleSimulateUnforeseen = () => {
    const plan = buildUnforeseenReorganization({
      yearId: activeYear.id,
      scenario,
      targetDate,
      blockStart,
      blockEnd,
      events: activeEvents,
      commitments: activeCommitments,
      holidays: activeHolidays,
      subjects: activeSubjects,
      prefs: activePrefs,
      defaultSound: state.defaultAlarmSound,
    });
    setUnforeseenPlan(plan);
  };

  const handleApplyUnforeseen = () => {
    if (!unforeseenPlan) return;
    // Remove affected original scheduled sessions and insert proposed slots
    for (const aff of unforeseenPlan.affectedEvents) {
      dispatch({ type: 'DELETE_EVENT', payload: aff.id });
    }
    for (const p of unforeseenPlan.proposals) {
      dispatch({ type: 'UPSERT_EVENT', payload: p.proposedEvent });
    }
    notify(
      `Horario reorganizado: ${unforeseenPlan.proposals.length} sesiones reubicadas sin sobrecarga`,
      'success'
    );
    setUnforeseenPlan(null);
  };

  const avail = analysis.availability;
  const totalWeekHrs =
    avail.sleepHours +
    avail.classHours +
    avail.workHours +
    avail.studyHours +
    avail.personalHours +
    avail.freeHours;

  return (
    <div className="animate-fade-up space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-lavender-100 px-3 py-1 text-[11px] font-bold text-lavender-700 dark:bg-lavender-900/50 dark:text-lavender-300">
            <Sparkles className="h-3.5 w-3.5" />
            Planificación Inteligente · Control Total del Usuario
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            Asistente Inteligente
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Analiza tu disponibilidad real, detecta sobrecargas, solapamientos y reorganiza ante imprevistos. Siempre decides si aceptar, modificar o rechazar.
          </p>
        </div>

        {state.dismissedSuggestions.length > 0 && (
          <button
            type="button"
            onClick={() => dispatch({ type: 'RESET_DISMISSED_SUGGESTIONS' })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1EE] bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-lavender-50 dark:border-[#2A2F42] dark:bg-[#181B26] dark:text-slate-300"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Restaurar sugerencias descartadas
          </button>
        )}
      </div>

      {/* Section 1: Actionable Proposals with Accept / Modify / Reject */}
      <section className="rounded-2xl border border-lavender-200/80 bg-white p-5 shadow-2xs dark:border-lavender-800/40 dark:bg-[#181B26]">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain className="h-4 w-4 text-lavender-600 dark:text-lavender-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Propuestas activas ({analysis.proposals.length})
            </h2>
          </div>
        </div>

        {analysis.proposals.length === 0 ? (
          <div className="rounded-xl bg-[#FAF9FC] p-6 text-center text-xs text-slate-500 dark:bg-[#131620] dark:text-slate-400">
            <Check className="mx-auto mb-2 h-6 w-6 text-emerald-500" />
            ¡Excelente! No se detectan solapamientos, sesiones sin descanso ni ajustes urgentes en este momento.
          </div>
        ) : (
          <div className="space-y-3">
            {analysis.proposals.map((prop) => (
              <div
                key={prop.id}
                className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                  prop.severity === 'warning'
                    ? 'border-amber-200 bg-amber-50/40 dark:border-amber-800/50 dark:bg-amber-950/20'
                    : 'border-[#EAE7F2] bg-[#FAF9FC] dark:border-[#262B3D] dark:bg-[#131620]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      prop.severity === 'warning'
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300'
                        : 'bg-lavender-100 text-lavender-700 dark:bg-lavender-900/50 dark:text-lavender-300'
                    }`}
                  >
                    {prop.type === 'resolve_overlap' ? (
                      <AlertTriangle className="h-4 w-4" />
                    ) : prop.type === 'add_break' ? (
                      <Coffee className="h-4 w-4" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {prop.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      {prop.description}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-lavender-600 dark:text-lavender-400">
                      Acción propuesta: {prop.impactLabel}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {prop.payload && (
                    <button
                      type="button"
                      onClick={() => handleAcceptProposal(prop)}
                      className="inline-flex items-center gap-1 rounded-xl bg-lavender-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-lavender-700"
                    >
                      <Check className="h-3.5 w-3.5" /> Aceptar
                    </button>
                  )}
                  {(prop.payload?.eventToAdd || prop.payload?.eventToUpdate) && (
                    <button
                      type="button"
                      onClick={() => handleModifyProposal(prop)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      Modificar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRejectProposal(prop.id)}
                    className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                  >
                    <X className="h-3.5 w-3.5" /> Rechazar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 2: Unforeseen Reorganizer ("Tengo un imprevisto") + Availability Analysis */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Interactive Unforeseen Reorganizer */}
        <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="mb-3 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Reorganización ante imprevistos
            </h2>
          </div>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            ¿Surgió un cambio de turno, cansancio o compromiso inesperado? Reubica las sesiones afectadas sin sobrecargar los días siguientes.
          </p>

          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Fecha afectada
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Tipo de imprevisto
                </label>
                <select
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value as UnforeseenScenario)}
                  className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
                >
                  <option value="no_study_today">No puedo estudiar ese día</option>
                  <option value="extra_shift">Franja ocupada (turno extra / cita)</option>
                  <option value="low_energy">Baja energía (mantener solo 1 sesión)</option>
                </select>
              </div>
            </div>

            {scenario === 'extra_shift' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-500">Bloqueado desde</label>
                  <input
                    type="time"
                    value={blockStart}
                    onChange={(e) => setBlockStart(e.target.value)}
                    className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-1.5 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-500">Hasta</label>
                  <input
                    type="time"
                    value={blockEnd}
                    onChange={(e) => setBlockEnd(e.target.value)}
                    className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-1.5 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleSimulateUnforeseen}
              className="w-full rounded-xl bg-slateblue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slateblue-700"
            >
              Calcular plan alternativo
            </button>

            {unforeseenPlan && (
              <div className="space-y-2.5 rounded-xl border border-lavender-200 bg-lavender-50/50 p-3.5 text-xs dark:border-lavender-800/50 dark:bg-lavender-950/30">
                <p className="font-semibold text-slate-800 dark:text-slate-100">
                  {unforeseenPlan.summary}
                </p>
                {unforeseenPlan.proposals.map((p) => (
                  <div
                    key={p.proposedEvent.id}
                    className="rounded-lg bg-white p-2 text-[11px] dark:bg-[#181B26]"
                  >
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {p.proposedEvent.title}
                    </span>{' '}
                    → {formatShortDate(p.proposedEvent.date)} ({p.proposedEvent.startTime}–
                    {p.proposedEvent.endTime})
                  </div>
                ))}
                {unforeseenPlan.proposals.length > 0 && (
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setUnforeseenPlan(null)}
                      className="rounded-lg px-3 py-1 text-xs font-medium text-slate-500 hover:bg-white"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyUnforeseen}
                      className="rounded-lg bg-lavender-600 px-3.5 py-1 text-xs font-semibold text-white hover:bg-lavender-700"
                    >
                      Aplicar reorganización
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Availability & Habit Adaptation */}
        <section className="space-y-4 rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-lavender-600" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Análisis de disponibilidad semanal
              </h2>
            </div>
            <span className="text-xs font-bold text-lavender-600 dark:text-lavender-400">
              {avail.utilizationPercent}% ocupación
            </span>
          </div>

          {/* Stacked visual bar */}
          <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            {[
              { label: 'Sueño', hrs: avail.sleepHours, color: '#94A3B8' },
              { label: 'Clases', hrs: avail.classHours, color: '#5B7699' },
              { label: 'Trabajo', hrs: avail.workHours, color: '#C48F56' },
              { label: 'Estudio', hrs: avail.studyHours, color: '#7C6CF0' },
              { label: 'Personal', hrs: avail.personalHours, color: '#4D8FAC' },
              { label: 'Libre', hrs: avail.freeHours, color: '#5B9A8B' },
            ].map((seg) => (
              <div
                key={seg.label}
                style={{
                  width: `${(seg.hrs / Math.max(1, totalWeekHrs)) * 100}%`,
                  backgroundColor: seg.color,
                }}
                title={`${seg.label}: ${seg.hrs} h`}
              />
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            {[
              { label: 'Sueño', hrs: avail.sleepHours, dot: '#94A3B8' },
              { label: 'Clases', hrs: avail.classHours, dot: '#5B7699' },
              { label: 'Trabajo', hrs: avail.workHours, dot: '#C48F56' },
              { label: 'Estudio', hrs: avail.studyHours, dot: '#7C6CF0' },
              { label: 'Personal', hrs: avail.personalHours, dot: '#4D8FAC' },
              { label: 'Libre real', hrs: avail.freeHours, dot: '#5B9A8B' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-[#FAF9FC] p-2.5 dark:bg-[#131620]"
              >
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: item.dot }}
                  />
                  {item.label}
                </div>
                <p className="mt-0.5 font-bold text-slate-800 dark:text-slate-100">
                  {item.hrs} h
                </p>
              </div>
            ))}
          </div>

          {/* Habit adaptation insight */}
          <div className="rounded-xl border border-[#ECEAF4] bg-[#FAF9FC] p-3.5 text-xs dark:border-[#262B3D] dark:bg-[#131620]">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100">
              <TrendingUp className="h-3.5 w-3.5 text-lavender-500" />
              Adaptación a tu rendimiento y hábitos
            </div>
            <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
              {analysis.habitInsight.summary}
            </p>
          </div>
        </section>
      </div>

      {/* Section 3: Heavy Workload Weeks Radar + Subject Focus Ranking */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Workload 4-week detector */}
        <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="mb-4 flex items-center gap-2">
            <Flame className="h-4 w-4 text-amber-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Detector de semanas de alta carga (próximas 4 semanas)
            </h2>
          </div>

          <div className="space-y-3">
            {analysis.workloadWeeks.map((w) => {
              const badgeStyle =
                w.level === 'critical'
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/45 dark:text-rose-300'
                  : w.level === 'high'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                    : w.level === 'moderate'
                      ? 'bg-lavender-100 text-lavender-700 dark:bg-lavender-900/40 dark:text-lavender-300'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300';
              const levelLabel =
                w.level === 'critical'
                  ? 'Muy intensa'
                  : w.level === 'high'
                    ? 'Carga alta'
                    : w.level === 'moderate'
                      ? 'Moderada'
                      : 'Ligera';

              return (
                <div
                  key={w.weekStart}
                  className="rounded-xl border border-[#ECEAF4] bg-[#FAF9FC] p-3.5 dark:border-[#262B3D] dark:bg-[#131620]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {w.label}
                    </span>
                    <span className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${badgeStyle}`}>
                      {levelLabel} ({w.loadScore}/100)
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${
                        w.level === 'critical'
                          ? 'bg-rose-500'
                          : w.level === 'high'
                            ? 'bg-amber-500'
                            : 'bg-lavender-500'
                      }`}
                      style={{ width: `${Math.max(8, w.loadScore)}%` }}
                    />
                  </div>
                  {w.highlights.length > 0 ? (
                    <ul className="mt-2 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {w.highlights.map((h, i) => (
                        <li key={i}>• {h}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      Sin exámenes ni entregas fuertes registradas. Buen momento para adelantar temario.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Subject Focus Recommendations */}
        <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <h2 className="mb-1 text-sm font-bold text-slate-900 dark:text-white">
            Qué asignatura estudiar primero
          </h2>
          <p className="mb-4 text-xs text-slate-400">
            Ordenado según urgencia de exámenes, dificultad, tareas pendientes y margen hacia tu nota objetivo.
          </p>

          <div className="space-y-2.5">
            {analysis.subjectRecommendations.map((rec, idx) => (
              <div
                key={rec.subject.id}
                className="flex items-start gap-3 rounded-xl border border-[#ECEAF4] bg-[#FAF9FC] p-3.5 dark:border-[#262B3D] dark:bg-[#131620]"
              >
                <div
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
                  style={{ backgroundColor: rec.subject.color }}
                >
                  #{idx + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {rec.subject.name}
                    </h3>
                    <span className="shrink-0 text-[11px] font-semibold text-lavender-600 dark:text-lavender-400">
                      Índice {rec.score}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {rec.reasons.join(' · ')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
