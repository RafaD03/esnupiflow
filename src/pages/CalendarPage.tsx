import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  XCircle,
} from 'lucide-react';
import { useToday } from '../hooks/useToday';
import { useApp } from '../store/AppContext';
import type { CalendarEvent, EventCategory } from '../types';
import { CATEGORY_META, DAYS_SHORT } from '../utils/constants';
import {
  addDays,
  durationMinutes,
  formatDuration,
  formatMonthYear,
  formatShortDate,
  formatSpanishDate,
  getDayOfWeek,
  getMonthGridDates,
  getWeekDates,
  parseLocalDate,
  toLocalDateStr,
} from '../utils/date';
import { downloadTextFile, generateICS } from '../utils/ics';
import { getEventsForDate } from '../utils/overlap';

interface CalendarPageProps {
  onOpenNewEvent: (defaultDate?: string, startTime?: string, endTime?: string) => void;
  onEditEvent: (ev: CalendarEvent) => void;
}

export const CalendarPage: React.FC<CalendarPageProps> = ({
  onOpenNewEvent,
  onEditEvent,
}) => {
  const { dispatch, activeYear, activeSubjects, activeEvents, notify } = useApp();

  const today = useToday();
  const [view, setView] = useState<'day' | 'week' | 'month'>('week');
  const [anchorDate, setAnchorDate] = useState(today);
  const [categoryFilter, setCategoryFilter] = useState<EventCategory | 'all'>('all');

  const filteredEvents = useMemo(() => {
    if (categoryFilter === 'all') return activeEvents;
    return activeEvents.filter((e) => e.category === categoryFilter);
  }, [activeEvents, categoryFilter]);

  const anchorObj = parseLocalDate(anchorDate);
  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);
  const monthGrid = useMemo(
    () => getMonthGridDates(anchorObj.getFullYear(), anchorObj.getMonth()),
    [anchorObj]
  );

  const navigate = (dir: -1 | 1) => {
    if (view === 'day') {
      setAnchorDate(addDays(anchorDate, dir));
    } else if (view === 'week') {
      setAnchorDate(addDays(anchorDate, dir * 7));
    } else {
      const next = new Date(anchorObj.getFullYear(), anchorObj.getMonth() + dir, 1);
      setAnchorDate(toLocalDateStr(next));
    }
  };

  const handleExportICS = () => {
    const ics = generateICS(activeEvents, activeSubjects, `esnupiflow - ${activeYear.name}`);
    downloadTextFile(
      `esnupiflow-${activeYear.name.replace(/\s+/g, '-').toLowerCase()}.ics`,
      ics,
      'text/calendar;charset=utf-8'
    );
    notify('Calendario exportado en formato .ics (compatible con Google/Apple/Outlook)', 'success');
  };

  const quickSetStatus = (ev: CalendarEvent, status: 'completed' | 'missed') => {
    dispatch({
      type: 'UPSERT_EVENT',
      payload: {
        ...ev,
        status,
        actualMinutes:
          status === 'completed'
            ? ev.actualMinutes || durationMinutes(ev.startTime, ev.endTime)
            : ev.actualMinutes,
      },
    });
    notify(
      status === 'completed'
        ? `"${ev.title}" marcada como completada`
        : `"${ev.title}" marcada como no cumplida (puedes reprogramarla en Generador)`,
      status === 'completed' ? 'success' : 'warning'
    );
  };

  const headerTitle =
    view === 'day'
      ? formatSpanishDate(anchorDate, true)
      : view === 'week'
        ? `${formatShortDate(weekDates[0])} – ${formatShortDate(weekDates[6])}`
        : formatMonthYear(anchorObj.getFullYear(), anchorObj.getMonth());

  return (
    <div className="animate-fade-up space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Calendario y Agenda
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Visualiza y edita clases, sesiones de estudio, trabajo, exámenes, entregas y descansos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportICS}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1EE] bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-lavender-50 dark:border-[#2A2F42] dark:bg-[#181B26] dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5 text-lavender-500" />
            Exportar .ics
          </button>
          <button
            type="button"
            onClick={() => onOpenNewEvent(anchorDate)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-lavender-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-lavender-700"
          >
            <Plus className="h-4 w-4" />
            Nueva actividad
          </button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#EAE7F2] bg-white p-3.5 md:flex-row md:items-center dark:border-[#252A3C] dark:bg-[#181B26]">
        {/* Date navigation */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAnchorDate(today)}
            className="rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-lavender-50 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-slate-200"
          >
            Hoy
          </button>
          <div className="flex items-center rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] dark:border-[#2A2F42] dark:bg-[#131620]">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-1.5 text-slate-600 hover:text-lavender-600 dark:text-slate-300"
              aria-label="Anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate(1)}
              className="p-1.5 text-slate-600 hover:text-lavender-600 dark:text-slate-300"
              aria-label="Siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <h2 className="ml-1 text-sm font-bold capitalize text-slate-900 dark:text-white">
            {headerTitle}
          </h2>
        </div>

        {/* View switcher + Category filter */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as EventCategory | 'all')}
            className="rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-slate-200"
          >
            <option value="all">Todas las categorías</option>
            {(Object.keys(CATEGORY_META) as EventCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_META[cat].label}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl bg-[#F3F1F8] p-1 dark:bg-[#121520]">
            {(
              [
                { id: 'day', label: 'Diaria' },
                { id: 'week', label: 'Semanal' },
                { id: 'month', label: 'Mensual' },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setView(v.id)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  view === v.id
                    ? 'bg-white text-lavender-700 shadow-2xs dark:bg-[#222638] dark:text-lavender-300'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* VIEW 1: DAILY */}
      {view === 'day' && (
        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          {(() => {
            const list = getEventsForDate(filteredEvents, anchorDate);
            if (list.length === 0) {
              return (
                <div className="py-12 text-center">
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    No hay actividades para este día.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenNewEvent(anchorDate)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-lavender-600 px-4 py-2 text-xs font-semibold text-white hover:bg-lavender-700"
                  >
                    <Plus className="h-4 w-4" /> Añadir actividad
                  </button>
                </div>
              );
            }
            return (
              <div className="space-y-3">
                {list.map((ev) => {
                  const meta = CATEGORY_META[ev.category];
                  const dur = durationMinutes(ev.startTime, ev.endTime);
                  return (
                    <div
                      key={`${ev.id}_${ev.instanceDate}`}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-[#ECEAF4] bg-[#FAF9FC] p-4 transition hover:border-lavender-300 sm:flex-row sm:items-center dark:border-[#262B3D] dark:bg-[#131620]"
                    >
                      <div
                        className="flex min-w-0 flex-1 cursor-pointer items-start gap-3.5"
                        onClick={() => onEditEvent(ev)}
                      >
                        <div className="w-16 shrink-0 text-right">
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            {ev.startTime}
                          </div>
                          <div className="text-[11px] text-slate-400">{ev.endTime}</div>
                        </div>
                        <div
                          className="w-1.5 self-stretch rounded-full"
                          style={{ backgroundColor: ev.color || meta.color }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${meta.bgSoft} ${meta.textSoft}`}
                            >
                              {meta.label}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {formatDuration(dur)}
                            </span>
                            {ev.alarmEnabled && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] text-lavender-600 dark:text-lavender-400">
                                <Bell className="h-3 w-3" /> -{ev.alarmOffsetMinutes} min
                              </span>
                            )}
                            {ev.status === 'completed' && (
                              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                                Completada
                              </span>
                            )}
                            {ev.status === 'missed' && (
                              <span className="rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
                                No cumplida
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                            {ev.title}
                          </h3>
                          {ev.objective && (
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              Objetivo: {ev.objective}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => quickSetStatus(ev, 'completed')}
                          className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
                          title="Completar"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Hecho
                        </button>
                        <button
                          type="button"
                          onClick={() => quickSetStatus(ev, 'missed')}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300"
                          title="Marcar no cumplida"
                        >
                          <XCircle className="h-3.5 w-3.5" /> No pude
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* VIEW 2: WEEKLY */}
      {view === 'week' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {weekDates.map((d) => {
            const isToday = d === today;
            const dow = getDayOfWeek(d);
            const dayNum = parseLocalDate(d).getDate();
            const dayEvents = getEventsForDate(filteredEvents, d);

            return (
              <div
                key={d}
                className={`flex min-h-[260px] flex-col rounded-2xl border p-3 transition ${
                  isToday
                    ? 'border-lavender-400 bg-lavender-50/40 dark:border-lavender-600/70 dark:bg-lavender-950/20'
                    : 'border-[#EAE7F2] bg-white dark:border-[#252A3C] dark:bg-[#181B26]'
                }`}
              >
                <div className="mb-2.5 flex items-center justify-between border-b border-[#EFEBF7] pb-2 dark:border-[#24293B]">
                  <button
                    type="button"
                    onClick={() => {
                      setAnchorDate(d);
                      setView('day');
                    }}
                    className="flex items-center gap-1.5 text-left"
                  >
                    <span className="text-[11px] font-semibold text-slate-400 uppercase">
                      {DAYS_SHORT[dow]}
                    </span>
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        isToday
                          ? 'bg-lavender-600 text-white'
                          : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {dayNum}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenNewEvent(d)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-lavender-100 hover:text-lavender-700 dark:hover:bg-slate-800"
                    title="Añadir actividad este día"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex-1 space-y-2">
                  {dayEvents.length === 0 ? (
                    <p className="pt-4 text-center text-[11px] text-slate-400">Libre</p>
                  ) : (
                    dayEvents.map((ev) => {
                      const meta = CATEGORY_META[ev.category];
                      return (
                        <button
                          key={`${ev.id}_${ev.instanceDate}`}
                          type="button"
                          onClick={() => onEditEvent(ev)}
                          className={`w-full rounded-xl border-l-3 bg-[#FAF9FC] p-2 text-left transition hover:shadow-xs dark:bg-[#131620] ${
                            ev.status === 'completed' ? 'opacity-65' : ''
                          }`}
                          style={{ borderLeftColor: ev.color || meta.color }}
                        >
                          <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400">
                            <span>{ev.startTime}</span>
                            {ev.status === 'completed' && (
                              <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                            )}
                            {ev.status === 'missed' && (
                              <XCircle className="h-3 w-3 text-rose-500" />
                            )}
                          </div>
                          <p
                            className={`mt-0.5 line-clamp-2 text-[11px] font-semibold ${
                              ev.status === 'completed'
                                ? 'text-slate-400 line-through'
                                : 'text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {ev.title}
                          </p>
                          <span className="mt-0.5 block text-[10px] text-slate-400">
                            {meta.label}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: MONTHLY */}
      {view === 'month' && (
        <div className="overflow-hidden rounded-2xl border border-[#EAE7F2] bg-white dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="grid grid-cols-7 border-b border-[#ECEAF4] bg-[#FAF9FC] text-center text-[11px] font-bold text-slate-500 uppercase dark:border-[#262B3D] dark:bg-[#131620] dark:text-slate-400">
            {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((dayLabel) => (
              <div key={dayLabel} className="py-2.5">
                {dayLabel}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-[#EFEBF7] dark:divide-[#23283A]">
            {monthGrid.map(({ dateStr, inCurrentMonth }) => {
              const isToday = dateStr === today;
              const dayEvents = getEventsForDate(filteredEvents, dateStr);
              const dayNum = parseLocalDate(dateStr).getDate();

              return (
                <div
                  key={dateStr}
                  onClick={() => {
                    setAnchorDate(dateStr);
                    setView('day');
                  }}
                  className={`min-h-[92px] cursor-pointer p-1.5 transition hover:bg-lavender-50/40 sm:min-h-[110px] sm:p-2 dark:hover:bg-[#1D2132] ${
                    !inCurrentMonth ? 'bg-slate-50/60 opacity-45 dark:bg-[#12151F]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        isToday
                          ? 'bg-lavender-600 text-white'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] font-semibold text-slate-400">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 space-y-1">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <div
                        key={`${ev.id}_${ev.instanceDate}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditEvent(ev);
                        }}
                        className="truncate rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-white"
                        style={{
                          backgroundColor: ev.color || CATEGORY_META[ev.category].color,
                        }}
                        title={`${ev.startTime} ${ev.title}`}
                      >
                        {ev.startTime} {ev.title}
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <span className="block px-1 text-[10px] font-semibold text-lavender-600 dark:text-lavender-400">
                        +{dayEvents.length - 3} más
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
