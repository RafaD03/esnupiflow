import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  Edit3,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Modal } from '../components/Modal';
import { redistributeMissedItems } from '../engine/scheduler';
import { useToday } from '../hooks/useToday';
import { useApp } from '../store/AppContext';
import type { Priority, Subtask, Task } from '../types';
import { PRIORITY_META } from '../utils/constants';
import { formatDuration, formatShortDate } from '../utils/date';
import { createId } from '../utils/id';

export const TasksPage: React.FC = () => {
  const {
    state,
    dispatch,
    activeYear,
    activeSubjects,
    activeTasks,
    activeEvents,
    activeCommitments,
    activeHolidays,
    activePrefs,
    notify,
  } = useApp();

  const today = useToday();
  const [filterTab, setFilterTab] = useState<'pending' | 'overdue' | 'completed' | 'all'>('pending');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'all'>('all');
  const [search, setSearch] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [dueDate, setDueDate] = useState(today);
  const [dueTime, setDueTime] = useState('23:59');
  const [priority, setPriority] = useState<Priority>('medium');
  const [estimatedMinutes, setEstimatedMinutes] = useState('60');
  const [notes, setNotes] = useState('');
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubTitle, setNewSubTitle] = useState('');

  const subjectMap = useMemo(
    () => new Map(activeSubjects.map((s) => [s.id, s])),
    [activeSubjects]
  );

  const counts = useMemo(() => {
    const pending = activeTasks.filter((t) => !t.completed).length;
    const overdue = activeTasks.filter((t) => !t.completed && t.dueDate < today).length;
    const completed = activeTasks.filter((t) => t.completed).length;
    return { pending, overdue, completed, all: activeTasks.length };
  }, [activeTasks, today]);

  const visibleTasks = useMemo(() => {
    return activeTasks
      .filter((t) => {
        if (filterTab === 'pending' && t.completed) return false;
        if (filterTab === 'overdue' && (t.completed || t.dueDate >= today)) return false;
        if (filterTab === 'completed' && !t.completed) return false;
        if (subjectFilter !== 'all' && t.subjectId !== subjectFilter) return false;
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (
          search.trim() &&
          !`${t.title} ${t.description || ''} ${t.notes || ''}`
            .toLowerCase()
            .includes(search.trim().toLowerCase())
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const dateCmp = a.dueDate.localeCompare(b.dueDate);
        if (dateCmp !== 0) return dateCmp;
        return PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight;
      });
  }, [activeTasks, filterTab, subjectFilter, priorityFilter, search, today]);

  const openNewTask = () => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setSubjectId(activeSubjects[0]?.id || '');
    setDueDate(today);
    setDueTime('23:59');
    setPriority('medium');
    setEstimatedMinutes('60');
    setNotes('');
    setSubtasks([]);
    setNewSubTitle('');
    setModalOpen(true);
  };

  const openEditTask = (t: Task) => {
    setEditingTask(t);
    setTitle(t.title);
    setDescription(t.description || '');
    setSubjectId(t.subjectId || '');
    setDueDate(t.dueDate);
    setDueTime(t.dueTime || '');
    setPriority(t.priority);
    setEstimatedMinutes(String(t.estimatedMinutes));
    setNotes(t.notes || '');
    setSubtasks(t.subtasks);
    setNewSubTitle('');
    setModalOpen(true);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload: Task = {
      id: editingTask ? editingTask.id : createId('task'),
      yearId: activeYear.id,
      title: title.trim(),
      description: description.trim() || undefined,
      subjectId: subjectId || undefined,
      dueDate,
      dueTime: dueTime || undefined,
      priority,
      estimatedMinutes: Math.max(15, Number(estimatedMinutes) || 60),
      completed: editingTask ? editingTask.completed : false,
      completedAt: editingTask?.completedAt,
      subtasks,
      notes: notes.trim() || undefined,
    };
    dispatch({ type: 'UPSERT_TASK', payload });
    setModalOpen(false);
    notify(editingTask ? 'Tarea actualizada' : 'Tarea creada', 'success');
  };

  const toggleTaskComplete = (t: Task) => {
    const nextCompleted = !t.completed;
    dispatch({
      type: 'UPSERT_TASK',
      payload: {
        ...t,
        completed: nextCompleted,
        completedAt: nextCompleted ? new Date().toISOString() : undefined,
      },
    });
    notify(nextCompleted ? 'Tarea marcada como completada' : 'Tarea reabierta', 'success');
  };

  const toggleInlineSubtask = (task: Task, subId: string) => {
    dispatch({
      type: 'UPSERT_TASK',
      payload: {
        ...task,
        subtasks: task.subtasks.map((st) =>
          st.id === subId ? { ...st, completed: !st.completed } : st
        ),
      },
    });
  };

  const handleSmartScheduleTask = (task: Task) => {
    const props = redistributeMissedItems({
      yearId: activeYear.id,
      missedEvents: [],
      tasksToSchedule: [task],
      allEvents: activeEvents,
      commitments: activeCommitments,
      holidays: activeHolidays,
      subjects: activeSubjects,
      prefs: activePrefs,
      defaultSound: state.defaultAlarmSound,
      fromDate: today,
    });
    if (props.length === 0) {
      notify('No hay huecos disponibles en los próximos días respetando tu límite diario', 'warning');
      return;
    }
    const chosen = props[0].proposedEvent;
    dispatch({ type: 'UPSERT_EVENT', payload: chosen });
    notify(
      `Programada en calendario el ${formatShortDate(chosen.date)} (${chosen.startTime}–${chosen.endTime})`,
      'success'
    );
  };

  const addDraftSubtask = () => {
    if (!newSubTitle.trim()) return;
    setSubtasks((prev) => [...prev, { id: createId('st'), title: newSubTitle.trim(), completed: false }]);
    setNewSubTitle('');
  };

  return (
    <div className="animate-fade-up space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Gestión de Tareas
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Organiza entregas, prácticas y subtareas asociadas a tus asignaturas.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewTask}
          className="inline-flex items-center gap-1.5 rounded-xl bg-lavender-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-lavender-700"
        >
          <Plus className="h-4 w-4" />
          Nueva tarea
        </button>
      </div>

      {/* Filter tabs + Search */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#EAE7F2] bg-white p-4 lg:flex-row lg:items-center dark:border-[#252A3C] dark:bg-[#181B26]">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'pending', label: `Pendientes (${counts.pending})` },
              { id: 'overdue', label: `Atrasadas (${counts.overdue})` },
              { id: 'completed', label: `Completadas (${counts.completed})` },
              { id: 'all', label: `Todas (${counts.all})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterTab(f.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filterTab === f.id
                  ? f.id === 'overdue'
                    ? 'bg-rose-600 text-white'
                    : 'bg-lavender-600 text-white'
                  : 'bg-[#F5F3FA] text-slate-600 hover:bg-lavender-100/70 dark:bg-[#131620] dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-48 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar tarea..."
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] py-1.5 pr-3 pl-8 text-xs outline-none focus:border-lavender-500 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-2.5 py-1.5 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-slate-200"
          >
            <option value="all">Todas las asignaturas</option>
            {activeSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as Priority | 'all')}
            className="rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-2.5 py-1.5 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-slate-200"
          >
            <option value="all">Prioridad</option>
            <option value="critical">Crítica</option>
            <option value="high">Alta</option>
            <option value="medium">Media</option>
            <option value="low">Baja</option>
          </select>
        </div>
      </div>

      {/* Tasks List */}
      <div className="space-y-3">
        {visibleTasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DAD6EA] bg-white p-10 text-center dark:border-[#2D3348] dark:bg-[#181B26]">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" />
            <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
              No hay tareas en esta vista
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Cambia el filtro o añade una nueva tarea universitaria.
            </p>
          </div>
        ) : (
          visibleTasks.map((task) => {
            const subj = task.subjectId ? subjectMap.get(task.subjectId) : undefined;
            const isOverdue = !task.completed && task.dueDate < today;
            const doneSubs = task.subtasks.filter((st) => st.completed).length;

            return (
              <div
                key={task.id}
                className={`rounded-2xl border bg-white p-4 shadow-2xs transition dark:bg-[#181B26] ${
                  isOverdue
                    ? 'border-rose-300/80 dark:border-rose-800/60'
                    : 'border-[#EAE7F2] dark:border-[#252A3C]'
                }`}
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={() => toggleTaskComplete(task)}
                      className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-lavender-600"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`text-sm font-bold ${
                            task.completed
                              ? 'text-slate-400 line-through'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {task.title}
                        </h3>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_META[task.priority].badgeClass}`}
                        >
                          {PRIORITY_META[task.priority].label}
                        </span>
                        {subj && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#F5F3FA] px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-[#222638] dark:text-slate-200">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: subj.color }}
                            />
                            {subj.name}
                          </span>
                        )}
                      </div>

                      {task.description && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {task.description}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                        <span
                          className={
                            isOverdue ? 'font-bold text-rose-600 dark:text-rose-400' : ''
                          }
                        >
                          {isOverdue ? 'Atrasada · ' : 'Fecha límite: '}
                          {formatShortDate(task.dueDate)}
                          {task.dueTime ? ` · ${task.dueTime}` : ''}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          Est. {formatDuration(task.estimatedMinutes)}
                        </span>
                        {task.subtasks.length > 0 && (
                          <span>
                            Subtareas: {doneSubs}/{task.subtasks.length}
                          </span>
                        )}
                      </div>

                      {/* Inline Subtasks */}
                      {task.subtasks.length > 0 && (
                        <div className="mt-3 space-y-1.5 border-l-2 border-lavender-200 pl-3 dark:border-lavender-800/60">
                          {task.subtasks.map((st) => (
                            <label
                              key={st.id}
                              className="flex cursor-pointer items-center gap-2 text-xs"
                            >
                              <input
                                type="checkbox"
                                checked={st.completed}
                                onChange={() => toggleInlineSubtask(task, st.id)}
                                className="h-3.5 w-3.5 accent-lavender-600"
                              />
                              <span
                                className={
                                  st.completed
                                    ? 'text-slate-400 line-through'
                                    : 'text-slate-700 dark:text-slate-200'
                                }
                              >
                                {st.title}
                              </span>
                            </label>
                          ))}
                        </div>
                      )}

                      {task.notes && (
                        <p className="mt-2 rounded-lg bg-[#FAF9FC] px-2.5 py-1.5 text-[11px] text-slate-500 dark:bg-[#131620] dark:text-slate-400">
                          Nota: {task.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    {!task.completed && (
                      <button
                        type="button"
                        onClick={() => handleSmartScheduleTask(task)}
                        className="inline-flex items-center gap-1 rounded-xl border border-lavender-200 bg-lavender-50 px-2.5 py-1.5 text-[11px] font-semibold text-lavender-700 transition hover:bg-lavender-100 dark:border-lavender-800/60 dark:bg-lavender-950/40 dark:text-lavender-300"
                        title="Buscar hueco libre y añadir sesión al calendario"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        Programar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditTask(task)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                      title="Editar"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'DELETE_TASK', payload: task.id });
                        notify('Tarea eliminada', 'info');
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Eliminar"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal: Create/Edit Task */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? 'Editar tarea' : 'Nueva tarea universitaria'}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Título *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Entregar práctica de grafos"
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Asignatura
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              >
                <option value="">General / Sin asignatura</option>
                {activeSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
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
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              >
                <option value="low">Baja</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
                <option value="critical">Crítica</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Fecha límite
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-2.5 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Hora (opc.)
              </label>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-2.5 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Duración (min)
              </label>
              <input
                type="number"
                min={15}
                step={15}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Descripción
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Requisitos o instrucciones..."
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
            />
          </div>

          {/* Subtasks editor */}
          <div className="rounded-xl border border-[#EAE7F2] bg-[#FAF9FC] p-3 dark:border-[#262B3D] dark:bg-[#131620]">
            <label className="mb-2 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Subtareas ({subtasks.length})
            </label>
            <div className="space-y-1.5">
              {subtasks.map((st) => (
                <div key={st.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-700 dark:text-slate-200">• {st.title}</span>
                  <button
                    type="button"
                    onClick={() => setSubtasks((prev) => prev.filter((x) => x.id !== st.id))}
                    className="text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-1.5">
              <input
                type="text"
                value={newSubTitle}
                onChange={(e) => setNewSubTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addDraftSubtask();
                  }
                }}
                placeholder="Añadir paso o subtarea..."
                className="flex-1 rounded-xl border border-[#E4E1EE] bg-white px-3 py-1.5 text-xs dark:border-[#2A2F42] dark:bg-[#181B26] dark:text-white"
              />
              <button
                type="button"
                onClick={addDraftSubtask}
                className="rounded-xl bg-lavender-100 px-3 py-1.5 text-xs font-semibold text-lavender-700 hover:bg-lavender-200 dark:bg-lavender-900/50 dark:text-lavender-300"
              >
                + Añadir
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Notas personales
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Enlaces, bibliografía, recordatorios..."
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-lavender-600 px-5 py-2 text-xs font-semibold text-white hover:bg-lavender-700"
            >
              Guardar tarea
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
