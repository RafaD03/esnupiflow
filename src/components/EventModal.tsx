import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Bell, CheckCircle2, Clock, Sparkles, Trash2, Volume2, XCircle } from 'lucide-react';
import { useApp } from '../store/AppContext';
import type { AlarmSoundId, CalendarEvent, EventCategory, EventStatus, Priority, RecurrenceType } from '../types';
import { playAlarmSound } from '../utils/audio';
import { ALARM_SOUNDS, CATEGORY_META, SUBJECT_COLORS } from '../utils/constants';
import { durationMinutes, toLocalDateStr } from '../utils/date';
import { createId } from '../utils/id';
import { findOverlappingEvents, suggestNextFreeSlot } from '../utils/overlap';
import { Modal } from './Modal';

interface EventModalProps {
  open: boolean;
  onClose: () => void;
  editingEvent?: CalendarEvent | null;
  defaultDate?: string;
  defaultStartTime?: string;
  defaultEndTime?: string;
  defaultCategory?: EventCategory;
}

export const EventModal: React.FC<EventModalProps> = ({
  open,
  onClose,
  editingEvent,
  defaultDate,
  defaultStartTime = '16:00',
  defaultEndTime = '17:00',
  defaultCategory = 'study',
}) => {
  const { state, dispatch, activeYear, activeSubjects, activeEvents, activeCommitments, activePrefs, notify } = useApp();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<EventCategory>(defaultCategory);
  const [date, setDate] = useState(defaultDate || toLocalDateStr(new Date()));
  const [startTime, setStartTime] = useState(defaultStartTime);
  const [endTime, setEndTime] = useState(defaultEndTime);
  const [subjectId, setSubjectId] = useState('');
  const [objective, setObjective] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(CATEGORY_META[defaultCategory].color);
  const [priority, setPriority] = useState<Priority>('medium');
  const [status, setStatus] = useState<EventStatus>('scheduled');
  const [actualMinutes, setActualMinutes] = useState<string>('');
  const [recurrence, setRecurrence] = useState<RecurrenceType>('none');
  const [recurrenceEndDate, setRecurrenceEndDate] = useState('');
  const [alarmEnabled, setAlarmEnabled] = useState(true);
  const [alarmOffsetMinutes, setAlarmOffsetMinutes] = useState(10);
  const [alarmSound, setAlarmSound] = useState<AlarmSoundId>(state.defaultAlarmSound);

  useEffect(() => {
    if (!open) return;
    if (editingEvent) {
      setTitle(editingEvent.title);
      setCategory(editingEvent.category);
      setDate(editingEvent.date);
      setStartTime(editingEvent.startTime);
      setEndTime(editingEvent.endTime);
      setSubjectId(editingEvent.subjectId || '');
      setObjective(editingEvent.objective || '');
      setDescription(editingEvent.description || '');
      setColor(editingEvent.color || CATEGORY_META[editingEvent.category].color);
      setPriority(editingEvent.priority);
      setStatus(editingEvent.status);
      setActualMinutes(editingEvent.actualMinutes ? String(editingEvent.actualMinutes) : '');
      setRecurrence(editingEvent.recurrence);
      setRecurrenceEndDate(editingEvent.recurrenceEndDate || '');
      setAlarmEnabled(editingEvent.alarmEnabled);
      setAlarmOffsetMinutes(editingEvent.alarmOffsetMinutes);
      setAlarmSound(editingEvent.alarmSound || state.defaultAlarmSound);
    } else {
      setTitle('');
      setCategory(defaultCategory);
      setDate(defaultDate || toLocalDateStr(new Date()));
      setStartTime(defaultStartTime);
      setEndTime(defaultEndTime);
      setSubjectId('');
      setObjective('');
      setDescription('');
      setColor(CATEGORY_META[defaultCategory].color);
      setPriority('medium');
      setStatus('scheduled');
      setActualMinutes('');
      setRecurrence('none');
      setRecurrenceEndDate('');
      setAlarmEnabled(true);
      setAlarmOffsetMinutes(10);
      setAlarmSound(state.defaultAlarmSound);
    }
  }, [open, editingEvent, defaultDate, defaultStartTime, defaultEndTime, defaultCategory, state.defaultAlarmSound]);

  const dur = durationMinutes(startTime, endTime);

  const overlaps = useMemo(() => {
    if (!date || dur <= 0) return [];
    return findOverlappingEvents(activeEvents, date, startTime, endTime, editingEvent?.id);
  }, [activeEvents, date, startTime, endTime, dur, editingEvent?.id]);

  const suggestedSlot = useMemo(() => {
    if (overlaps.length === 0 || dur <= 0) return null;
    return suggestNextFreeSlot(
      activeEvents,
      activeCommitments,
      date,
      dur,
      startTime,
      activePrefs.sleepStart,
      editingEvent?.id
    );
  }, [overlaps.length, activeEvents, activeCommitments, date, dur, startTime, activePrefs.sleepStart, editingEvent?.id]);

  const handleSubjectChange = (newSubjId: string) => {
    setSubjectId(newSubjId);
    const found = activeSubjects.find((s) => s.id === newSubjId);
    if (found) {
      setColor(found.color);
    }
  };

  const handleCategoryChange = (newCat: EventCategory) => {
    setCategory(newCat);
    if (!subjectId) {
      setColor(CATEGORY_META[newCat].color);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify('Introduce un título para la actividad', 'warning');
      return;
    }
    if (dur <= 0) {
      notify('La hora de fin debe ser posterior a la hora de inicio', 'error');
      return;
    }

    const payload: CalendarEvent = {
      id: editingEvent ? editingEvent.id : createId('ev'),
      yearId: activeYear.id,
      title: title.trim(),
      category,
      date,
      startTime,
      endTime,
      subjectId: subjectId || undefined,
      objective: objective.trim() || undefined,
      description: description.trim() || undefined,
      color,
      priority,
      status,
      actualMinutes: actualMinutes ? Number(actualMinutes) : status === 'completed' ? dur : undefined,
      recurrence,
      recurrenceEndDate: recurrence !== 'none' && recurrenceEndDate ? recurrenceEndDate : undefined,
      alarmEnabled,
      alarmOffsetMinutes: Number(alarmOffsetMinutes) || 0,
      alarmSound,
      isAutoGenerated: editingEvent?.isAutoGenerated || false,
    };

    dispatch({ type: 'UPSERT_EVENT', payload });
    notify(editingEvent ? 'Actividad actualizada' : 'Actividad añadida al calendario', 'success');
    onClose();
  };

  const handleDelete = () => {
    if (!editingEvent) return;
    dispatch({ type: 'DELETE_EVENT', payload: editingEvent.id });
    notify('Actividad eliminada', 'info');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingEvent ? 'Editar actividad' : 'Nueva actividad'}
      subtitle="Personaliza categoría, horario, objetivo concreto y alarma"
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Category pills */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Categoría
          </label>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(CATEGORY_META) as EventCategory[]).map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-lavender-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {CATEGORY_META[cat].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Title & Subject */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Título *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Estudio: Algoritmos — Grafos y Dijkstra"
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-lavender-500 focus:ring-2 focus:ring-lavender-500/20 dark:border-[#2C3145] dark:bg-[#131620] dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Asignatura asociada (opcional)
            </label>
            <select
              value={subjectId}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm text-slate-900 outline-none focus:border-lavender-500 dark:border-[#2C3145] dark:bg-[#131620] dark:text-slate-100"
            >
              <option value="">Sin asignatura</option>
              {activeSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Prioridad
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm text-slate-900 outline-none focus:border-lavender-500 dark:border-[#2C3145] dark:bg-[#131620] dark:text-slate-100"
            >
              <option value="low">Baja</option>
              <option value="medium">Media</option>
              <option value="high">Alta</option>
              <option value="critical">Crítica</option>
            </select>
          </div>
        </div>

        {/* Date, Start, End */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Fecha
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm text-slate-900 outline-none focus:border-lavender-500 dark:border-[#2C3145] dark:bg-[#131620] dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Inicio
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm text-slate-900 outline-none focus:border-lavender-500 dark:border-[#2C3145] dark:bg-[#131620] dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Fin {dur > 0 ? `(${dur} min)` : ''}
            </label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm text-slate-900 outline-none focus:border-lavender-500 dark:border-[#2C3145] dark:bg-[#131620] dark:text-slate-100"
            />
          </div>
        </div>

        {/* Overlap validation warning */}
        {overlaps.length > 0 && (
          <div className="rounded-xl border border-amber-300/80 bg-amber-50/90 p-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="flex-1">
                <p className="font-semibold">
                  Solapamiento detectado con: {overlaps.map((o) => `"${o.title}" (${o.startTime}–${o.endTime})`).join(', ')}
                </p>
                {suggestedSlot && (
                  <button
                    type="button"
                    onClick={() => {
                      setStartTime(suggestedSlot.startTime);
                      setEndTime(suggestedSlot.endTime);
                    }}
                    className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    <Sparkles className="h-3 w-3" />
                    Mover al siguiente hueco libre ({suggestedSlot.startTime}–{suggestedSlot.endTime})
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Objective & Notes */}
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Objetivo concreto de la sesión
          </label>
          <input
            type="text"
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            placeholder="Ej. Terminar ejercicios 1-5 de grafos y resumir fórmulas"
            className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-lavender-500 dark:border-[#2C3145] dark:bg-[#131620] dark:text-slate-100"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Notas adicionales
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Material necesario, aula, enlace o comentarios..."
            className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-lavender-500 dark:border-[#2C3145] dark:bg-[#131620] dark:text-slate-100"
          />
        </div>

        {/* Color & Recurrence */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Color
            </label>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setColor(c.value)}
                  className={`h-6 w-6 rounded-full transition ${
                    color === c.value ? 'ring-2 ring-lavender-600 ring-offset-2 dark:ring-offset-[#181B26]' : ''
                  }`}
                  style={{ backgroundColor: c.value }}
                  title={c.name}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Repetición
            </label>
            <select
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as RecurrenceType)}
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm text-slate-900 outline-none focus:border-lavender-500 dark:border-[#2C3145] dark:bg-[#131620] dark:text-slate-100"
            >
              <option value="none">No repetir (evento único)</option>
              <option value="daily">Todos los días</option>
              <option value="weekdays">De lunes a viernes</option>
              <option value="weekly">Cada semana</option>
            </select>
            {recurrence !== 'none' && (
              <input
                type="date"
                value={recurrenceEndDate}
                onChange={(e) => setRecurrenceEndDate(e.target.value)}
                placeholder="Hasta fecha (opcional)"
                className="mt-2 w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-1.5 text-xs text-slate-700 dark:border-[#2C3145] dark:bg-[#131620] dark:text-slate-200"
              />
            )}
          </div>
        </div>

        {/* Status & Actual Duration when editing */}
        {editingEvent && (
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#EAE7F2] bg-[#FAF9FC] p-3 sm:grid-cols-2 dark:border-[#2A2F42] dark:bg-[#131620]">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Estado de cumplimiento
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'scheduled', label: 'Programada', icon: Clock },
                    { id: 'completed', label: 'Completada', icon: CheckCircle2 },
                    { id: 'missed', label: 'No cumplida', icon: XCircle },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStatus(st.id)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      status === st.id
                        ? st.id === 'completed'
                          ? 'bg-emerald-600 text-white'
                          : st.id === 'missed'
                            ? 'bg-rose-600 text-white'
                            : 'bg-lavender-600 text-white'
                        : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <st.icon className="h-3.5 w-3.5" />
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Tiempo real dedicado (min)
              </label>
              <input
                type="number"
                min={0}
                max={600}
                value={actualMinutes}
                onChange={(e) => setActualMinutes(e.target.value)}
                placeholder={String(dur)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-lavender-500 dark:border-[#2C3145] dark:bg-[#181B26] dark:text-slate-100"
              />
            </div>
          </div>
        )}

        {/* Alarm Configuration */}
        <div className="rounded-xl border border-[#EAE7F2] bg-[#FAF9FC] p-3.5 dark:border-[#2A2F42] dark:bg-[#131620]">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Bell className="h-4 w-4 text-lavender-500" />
              Recordatorio y alarma
            </label>
            <input
              type="checkbox"
              checked={alarmEnabled}
              onChange={(e) => setAlarmEnabled(e.target.checked)}
              className="h-4 w-4 accent-lavender-600"
            />
          </div>

          {alarmEnabled && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Avisar con antelación
                </label>
                <select
                  value={alarmOffsetMinutes}
                  onChange={(e) => setAlarmOffsetMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#E4E1EE] bg-white px-3 py-1.5 text-xs text-slate-800 dark:border-[#2C3145] dark:bg-[#181B26] dark:text-slate-200"
                >
                  <option value={0}>A la hora exacta</option>
                  <option value={5}>5 minutos antes</option>
                  <option value={10}>10 minutos antes</option>
                  <option value={15}>15 minutos antes</option>
                  <option value={30}>30 minutos antes</option>
                  <option value={60}>1 hora antes</option>
                  <option value={1440}>1 día antes</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Sonido de alarma
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={alarmSound}
                    onChange={(e) => setAlarmSound(e.target.value as AlarmSoundId)}
                    className="flex-1 rounded-xl border border-[#E4E1EE] bg-white px-3 py-1.5 text-xs text-slate-800 dark:border-[#2C3145] dark:bg-[#181B26] dark:text-slate-200"
                  >
                    {ALARM_SOUNDS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => playAlarmSound(alarmSound)}
                    className="rounded-xl border border-[#E4E1EE] bg-white p-1.5 text-lavender-600 hover:bg-lavender-50 dark:border-[#2C3145] dark:bg-[#181B26] dark:text-lavender-400"
                    title="Probar sonido"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between border-t border-[#ECEAF4] pt-4 dark:border-[#262B3D]">
          {editingEvent ? (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="h-4 w-4" />
              Eliminar
            </button>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-lavender-600 px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-lavender-700"
            >
              {editingEvent ? 'Guardar cambios' : 'Crear actividad'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
