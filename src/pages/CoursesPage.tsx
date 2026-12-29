import React, { useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  CheckCircle2,
  Copy,
  GraduationCap,
  Plus,
  Trash2,
} from 'lucide-react';
import { Modal } from '../components/Modal';
import { useApp } from '../store/AppContext';
import type { AcademicYear } from '../types';
import { createDefaultPreferences, DEFAULT_GRADING_SCALES } from '../utils/constants';
import { durationMinutes } from '../utils/date';
import { calculateWeightedGPA } from '../utils/grades';
import { createId } from '../utils/id';

export const CoursesPage: React.FC = () => {
  const { state, dispatch, activeYear, setCurrentSection, notify } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(() => `${new Date().getFullYear()}-09-01`);
  const [endDate, setEndDate] = useState(() => `${new Date().getFullYear() + 1}-07-15`);
  const [scaleIdx, setScaleIdx] = useState(0);
  const [creditUnit, setCreditUnit] = useState('ECTS');
  const [semestersText, setSemestersText] = useState('Semestre 1, Semestre 2, Anual');
  const [convText, setConvText] = useState('Evaluación Continua, Ordinaria, Extraordinaria');
  const [targetGPA, setTargetGPA] = useState('8.5');
  const [duplicateFromId, setDuplicateFromId] = useState('');
  const [copySubjects, setCopySubjects] = useState(false);
  const [copyCommitments, setCopyCommitments] = useState(true);
  const [notes, setNotes] = useState('');

  const openNewYearModal = (sourceYearId = '') => {
    const nextStartYear = new Date().getFullYear() + (sourceYearId ? 1 : 0);
    setName(sourceYearId ? `Curso ${nextStartYear}-${nextStartYear + 1}` : '');
    setStartDate(`${nextStartYear}-09-01`);
    setEndDate(`${nextStartYear + 1}-07-15`);
    setScaleIdx(0);
    setCreditUnit('ECTS');
    setSemestersText('Semestre 1, Semestre 2, Anual');
    setConvText('Evaluación Continua, Ordinaria, Extraordinaria');
    setTargetGPA('8.5');
    setDuplicateFromId(sourceYearId);
    setCopySubjects(false);
    setCopyCommitments(Boolean(sourceYearId));
    setNotes('');
    setModalOpen(true);
  };

  const handleCreateYear = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newId = createId('year');
    const scale = DEFAULT_GRADING_SCALES[scaleIdx] || DEFAULT_GRADING_SCALES[0];
    const semesters = semestersText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const convocatorias = convText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const newYear: AcademicYear = {
      id: newId,
      name: name.trim(),
      startDate,
      endDate,
      archived: false,
      gradingScale: scale,
      creditUnit: creditUnit.trim() || 'ECTS',
      semesters: semesters.length > 0 ? semesters : ['Semestre 1', 'Semestre 2'],
      convocatorias: convocatorias.length > 0 ? convocatorias : ['Ordinaria', 'Extraordinaria'],
      targetGPA: Math.min(scale.max, Math.max(0, Number(targetGPA) || scale.pass)),
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    const sourcePrefs = duplicateFromId ? state.preferences[duplicateFromId] : undefined;
    const prefs = sourcePrefs
      ? { ...sourcePrefs, yearId: newId }
      : createDefaultPreferences(newId);

    dispatch({
      type: 'ADD_YEAR',
      payload: {
        year: newYear,
        prefs,
        duplicateFromYearId: duplicateFromId || undefined,
        copySubjects,
        copyCommitments,
      },
    });
    setModalOpen(false);
    notify(`Curso "${newYear.name}" creado y activado`, 'success');
  };

  const toggleArchive = (year: AcademicYear) => {
    dispatch({
      type: 'UPDATE_YEAR',
      payload: { ...year, archived: !year.archived },
    });
    notify(
      !year.archived
        ? `"${year.name}" archivado en el historial académico`
        : `"${year.name}" restaurado como activo`,
      'info'
    );
  };

  const handleDeleteYear = (year: AcademicYear) => {
    if (state.years.length <= 1) {
      notify('Debe existir al menos un curso académico en esnupiflow', 'warning');
      return;
    }
    dispatch({ type: 'DELETE_YEAR', payload: year.id });
    notify(`Curso "${year.name}" eliminado`, 'info');
  };

  return (
    <div className="animate-fade-up space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Cursos Académicos e Historial
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Reutiliza esnupiflow durante toda tu carrera: crea cursos desde cero, duplica configuraciones y archiva años finalizados sin perder tu historial.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openNewYearModal('')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-lavender-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-lavender-700"
        >
          <Plus className="h-4 w-4" />
          Nuevo curso desde cero
        </button>
      </div>

      {/* Career-wide summary banner */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#EAE7F2] bg-white p-5 sm:grid-cols-3 dark:border-[#252A3C] dark:bg-[#181B26]">
        <div>
          <span className="text-xs font-medium text-slate-500">Cursos registrados</span>
          <p className="font-display mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            {state.years.length}
          </p>
          <p className="text-[11px] text-slate-400">
            {state.years.filter((y) => !y.archived).length} activo(s) ·{' '}
            {state.years.filter((y) => y.archived).length} archivado(s)
          </p>
        </div>
        <div>
          <span className="text-xs font-medium text-slate-500">Media global de la carrera</span>
          <p className="font-display mt-1 text-2xl font-bold text-lavender-600 dark:text-lavender-400">
            {calculateWeightedGPA(state.subjects).weightedAverage ?? '—'}
          </p>
          <p className="text-[11px] text-slate-400">
            Ponderada sobre {calculateWeightedGPA(state.subjects).totalCredits} créditos totales
          </p>
        </div>
        <div>
          <span className="text-xs font-medium text-slate-500">Total asignaturas acumuladas</span>
          <p className="font-display mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            {state.subjects.length}
          </p>
          <p className="text-[11px] text-slate-400">Historial completo conservado localmente</p>
        </div>
      </div>

      {/* Years list */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {state.years.map((year) => {
          const isActive = year.id === activeYear.id;
          const ySubjects = state.subjects.filter((s) => s.yearId === year.id);
          const yGpa = calculateWeightedGPA(ySubjects);
          const yStudyMins = state.events
            .filter((e) => e.yearId === year.id && e.category === 'study' && e.status === 'completed')
            .reduce((sum, e) => sum + (e.actualMinutes || durationMinutes(e.startTime, e.endTime)), 0);
          const yTasksDone = state.tasks.filter((t) => t.yearId === year.id && t.completed).length;

          return (
            <div
              key={year.id}
              className={`rounded-2xl border bg-white p-5 shadow-2xs transition dark:bg-[#181B26] ${
                isActive
                  ? 'border-lavender-400 ring-1 ring-lavender-400/40 dark:border-lavender-600'
                  : 'border-[#EAE7F2] dark:border-[#252A3C]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      year.archived
                        ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        : 'bg-lavender-100 text-lavender-700 dark:bg-lavender-900/50 dark:text-lavender-300'
                    }`}
                  >
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        {year.name}
                      </h2>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-lavender-100 px-2 py-0.5 text-[10px] font-bold text-lavender-700 dark:bg-lavender-900/50 dark:text-lavender-300">
                          <CheckCircle2 className="h-3 w-3" /> Activo
                        </span>
                      )}
                      {year.archived && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                          Archivado
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {year.startDate} → {year.endDate} · Escala {year.gradingScale.label}
                    </p>
                  </div>
                </div>
              </div>

              {/* Stats grid for this year */}
              <div className="mt-4 grid grid-cols-4 gap-2 rounded-xl bg-[#FAF9FC] p-3 text-center dark:bg-[#131620]">
                <div>
                  <span className="block text-[10px] text-slate-400">Media</span>
                  <span className="text-sm font-bold text-lavender-600 dark:text-lavender-400">
                    {yGpa.weightedAverage ?? '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">Asignat.</span>
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {ySubjects.length}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">Estudio</span>
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {(yStudyMins / 60).toFixed(1)}h
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">Tareas</span>
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {yTasksDone}
                  </span>
                </div>
              </div>

              {year.notes && (
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{year.notes}</p>
              )}

              {/* Actions */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEBF7] pt-3 dark:border-[#24293B]">
                <div className="flex flex-wrap gap-1.5">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'SET_ACTIVE_YEAR', payload: year.id });
                        notify(`Cambiado a ${year.name}`, 'info');
                      }}
                      className="rounded-xl bg-lavender-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-lavender-700"
                    >
                      Abrir curso
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'SET_ACTIVE_YEAR', payload: year.id });
                      setCurrentSection('analytics');
                    }}
                    className="rounded-xl border border-[#E4E1EE] px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-lavender-50 dark:border-[#2A2F42] dark:text-slate-300"
                  >
                    Ver estadísticas
                  </button>
                  <button
                    type="button"
                    onClick={() => openNewYearModal(year.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E4E1EE] px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-lavender-50 dark:border-[#2A2F42] dark:text-slate-300"
                    title="Crear nuevo curso copiando configuración de este"
                  >
                    <Copy className="h-3.5 w-3.5" /> Duplicar config.
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleArchive(year)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                    title={year.archived ? 'Desarchivar curso' : 'Archivar curso finalizado'}
                  >
                    {year.archived ? (
                      <ArchiveRestore className="h-4 w-4" />
                    ) : (
                      <Archive className="h-4 w-4" />
                    )}
                  </button>
                  {state.years.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteYear(year)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Eliminar curso"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: Create New Academic Year */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          duplicateFromId
            ? 'Crear nuevo curso duplicando configuración'
            : 'Configurar nuevo curso académico desde cero'
        }
        subtitle="Personaliza fechas, sistema de evaluación, créditos, semestres y convocatorias"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreateYear} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Nombre del curso *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Curso 2027-2028 (3º Ingeniería)"
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Unidad de créditos
              </label>
              <input
                type="text"
                value={creditUnit}
                onChange={(e) => setCreditUnit(e.target.value)}
                placeholder="ECTS / Créditos"
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Inicio
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-2.5 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Fin
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-2.5 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Sistema de notas
              </label>
              <select
                value={scaleIdx}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setScaleIdx(idx);
                  const sc = DEFAULT_GRADING_SCALES[idx];
                  setTargetGPA(String(Number((sc.max * 0.85).toFixed(1))));
                }}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-2 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              >
                {DEFAULT_GRADING_SCALES.map((sc, i) => (
                  <option key={sc.label} value={i}>
                    {sc.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Media objetivo
              </label>
              <input
                type="number"
                step="0.1"
                value={targetGPA}
                onChange={(e) => setTargetGPA(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Semestres / Trimestres (separados por coma)
              </label>
              <input
                type="text"
                value={semestersText}
                onChange={(e) => setSemestersText(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Convocatorias (separadas por coma)
              </label>
              <input
                type="text"
                value={convText}
                onChange={(e) => setConvText(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#EAE7F2] bg-[#FAF9FC] p-3.5 dark:border-[#262B3D] dark:bg-[#131620]">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Duplicar configuración desde un curso anterior (opcional)
            </label>
            <select
              value={duplicateFromId}
              onChange={(e) => setDuplicateFromId(e.target.value)}
              className="w-full rounded-xl border border-[#E4E1EE] bg-white px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#181B26] dark:text-white"
            >
              <option value="">Empezar completamente desde cero</option>
              {state.years.map((y) => (
                <option key={y.id} value={y.id}>
                  Copiar preferencias desde: {y.name}
                </option>
              ))}
            </select>

            {duplicateFromId && (
              <div className="mt-2.5 flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={copyCommitments}
                    onChange={(e) => setCopyCommitments(e.target.checked)}
                    className="h-4 w-4 accent-lavender-600"
                  />
                  Copiar turnos de trabajo y compromisos fijos
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={copySubjects}
                    onChange={(e) => setCopySubjects(e.target.checked)}
                    className="h-4 w-4 accent-lavender-600"
                  />
                  Copiar estructura de asignaturas (sin notas)
                </label>
              </div>
            )}
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notas del curso (intercambio Erasmus, TFG, prácticas...)..."
            className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
          />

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
              Crear curso académico
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
