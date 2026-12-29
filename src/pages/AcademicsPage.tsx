import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  FileText,
  Plus,
  Star,
  Target,
  Trash2,
} from 'lucide-react';
import { Modal } from '../components/Modal';
import { useToday } from '../hooks/useToday';
import { useApp } from '../store/AppContext';
import type {
  AcademicGoal,
  Assessment,
  AssessmentType,
  GoalMetricType,
  Priority,
  Subject,
  Topic,
} from '../types';
import { PRIORITY_META, SUBJECT_COLORS } from '../utils/constants';
import { addDays, durationMinutes, formatShortDate, startOfWeekMonday, toLocalDateStr } from '../utils/date';
import { calculateSubjectGrade, calculateWeightedGPA } from '../utils/grades';
import { createId } from '../utils/id';

export const AcademicsPage: React.FC = () => {
  const {
    dispatch,
    activeYear,
    activeSubjects,
    activeGoals,
    activeEvents,
    activeTasks,
    notify,
  } = useApp();

  const today = useToday();

  const [tab, setTab] = useState<'subjects' | 'assessments' | 'goals'>('subjects');
  const [semesterFilter, setSemesterFilter] = useState<string>('all');
  const [expandedSubjectId, setExpandedSubjectId] = useState<string | null>(
    activeSubjects[0]?.id || null
  );

  // Subject modal state
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [sName, setSName] = useState('');
  const [sCode, setSCode] = useState('');
  const [sSemester, setSSemester] = useState(activeYear.semesters[0] || 'Semestre 1');
  const [sCredits, setSCredits] = useState('6');
  const [sDifficulty, setSDifficulty] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [sPriority, setSPriority] = useState<Priority>('medium');
  const [sTargetGrade, setSTargetGrade] = useState(String(activeYear.targetGPA));
  const [sColor, setSColor] = useState(SUBJECT_COLORS[0].value);
  const [sProf, setSProf] = useState('');
  const [sRoom, setSRoom] = useState('');
  const [sNotes, setSNotes] = useState('');

  // Topic inline add state
  const [newTopicUnit, setNewTopicUnit] = useState('');
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicMins, setNewTopicMins] = useState('120');

  // Assessment modal state
  const [assessModalOpen, setAssessModalOpen] = useState(false);
  const [assessSubjectId, setAssessSubjectId] = useState('');
  const [editingAssess, setEditingAssess] = useState<Assessment | null>(null);
  const [aTitle, setATitle] = useState('');
  const [aType, setAType] = useState<AssessmentType>('exam');
  const [aDate, setADate] = useState(() => toLocalDateStr());
  const [aTime, setATime] = useState('09:30');
  const [aWeight, setAWeight] = useState('30');
  const [aConv, setAConv] = useState(activeYear.convocatorias[0] || 'Ordinaria');
  const [aGrade, setAGrade] = useState('');
  const [aNotes, setANotes] = useState('');
  const [aAddToCalendar, setAAddToCalendar] = useState(true);

  // Goal modal state
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<AcademicGoal | null>(null);
  const [gTitle, setGTitle] = useState('');
  const [gDesc, setGDesc] = useState('');
  const [gMetric, setGMetric] = useState<GoalMetricType>('gpa');
  const [gTarget, setGTarget] = useState('8.5');
  const [gCurrent, setGCurrent] = useState('0');
  const [gUnit, setGUnit] = useState('pts');
  const [gDeadline, setGDeadline] = useState('');

  const gpa = useMemo(() => calculateWeightedGPA(activeSubjects), [activeSubjects]);

  const filteredSubjects = useMemo(() => {
    if (semesterFilter === 'all') return activeSubjects;
    return activeSubjects.filter((s) => s.semester === semesterFilter);
  }, [activeSubjects, semesterFilter]);

  const allAssessments = useMemo(() => {
    const rows: Array<{ subject: Subject; assessment: Assessment }> = [];
    for (const s of activeSubjects) {
      for (const a of s.assessments) {
        rows.push({ subject: s, assessment: a });
      }
    }
    return rows.sort((a, b) => a.assessment.date.localeCompare(b.assessment.date));
  }, [activeSubjects]);

  const weeklyStudyHours = useMemo(() => {
    const monday = startOfWeekMonday(today);
    const sunday = addDays(monday, 6);
    const mins = activeEvents
      .filter(
        (e) =>
          e.category === 'study' &&
          e.status === 'completed' &&
          e.date >= monday &&
          e.date <= sunday
      )
      .reduce((acc, e) => acc + (e.actualMinutes || durationMinutes(e.startTime, e.endTime)), 0);
    return Number((mins / 60).toFixed(1));
  }, [activeEvents, today]);

  // Open Subject Modal
  const openNewSubject = () => {
    setEditingSubject(null);
    setSName('');
    setSCode('');
    setSSemester(activeYear.semesters[0] || 'Semestre 1');
    setSCredits('6');
    setSDifficulty(3);
    setSPriority('medium');
    setSTargetGrade(String(activeYear.targetGPA));
    setSColor(SUBJECT_COLORS[activeSubjects.length % SUBJECT_COLORS.length].value);
    setSProf('');
    setSRoom('');
    setSNotes('');
    setSubjectModalOpen(true);
  };

  const openEditSubject = (s: Subject) => {
    setEditingSubject(s);
    setSName(s.name);
    setSCode(s.code);
    setSSemester(s.semester);
    setSCredits(String(s.credits));
    setSDifficulty(s.difficulty);
    setSPriority(s.priority);
    setSTargetGrade(String(s.targetGrade));
    setSColor(s.color);
    setSProf(s.professor || '');
    setSRoom(s.room || '');
    setSNotes(s.notes || '');
    setSubjectModalOpen(true);
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sName.trim()) return;
    const payload: Subject = {
      id: editingSubject ? editingSubject.id : createId('subj'),
      yearId: activeYear.id,
      name: sName.trim(),
      code: sCode.trim().toUpperCase() || sName.trim().slice(0, 3).toUpperCase(),
      semester: sSemester,
      credits: Math.max(0.5, Number(sCredits) || 6),
      difficulty: sDifficulty,
      priority: sPriority,
      targetGrade: Math.min(activeYear.gradingScale.max, Math.max(0, Number(sTargetGrade) || 7)),
      color: sColor,
      professor: sProf.trim() || undefined,
      room: sRoom.trim() || undefined,
      notes: sNotes.trim() || undefined,
      topics: editingSubject ? editingSubject.topics : [],
      assessments: editingSubject ? editingSubject.assessments : [],
    };
    dispatch({ type: 'UPSERT_SUBJECT', payload });
    setExpandedSubjectId(payload.id);
    setSubjectModalOpen(false);
    notify(editingSubject ? 'Asignatura actualizada' : 'Asignatura creada', 'success');
  };

  const handleDeleteSubject = (id: string) => {
    dispatch({ type: 'DELETE_SUBJECT', payload: id });
    if (expandedSubjectId === id) setExpandedSubjectId(null);
    notify('Asignatura eliminada', 'info');
  };

  // Topic CRUD
  const handleAddTopic = (subject: Subject) => {
    if (!newTopicTitle.trim()) return;
    const topic: Topic = {
      id: createId('top'),
      unit: newTopicUnit.trim() || `Tema ${subject.topics.length + 1}`,
      title: newTopicTitle.trim(),
      completed: false,
      estimatedMinutes: Math.max(15, Number(newTopicMins) || 120),
      studiedMinutes: 0,
    };
    dispatch({
      type: 'UPSERT_SUBJECT',
      payload: { ...subject, topics: [...subject.topics, topic] },
    });
    setNewTopicUnit('');
    setNewTopicTitle('');
    notify('Tema añadido', 'success');
  };

  const toggleTopic = (subject: Subject, topicId: string) => {
    dispatch({
      type: 'UPSERT_SUBJECT',
      payload: {
        ...subject,
        topics: subject.topics.map((t) =>
          t.id === topicId ? { ...t, completed: !t.completed } : t
        ),
      },
    });
  };

  const deleteTopic = (subject: Subject, topicId: string) => {
    dispatch({
      type: 'UPSERT_SUBJECT',
      payload: {
        ...subject,
        topics: subject.topics.filter((t) => t.id !== topicId),
      },
    });
  };

  // Assessment CRUD
  const openNewAssessment = (subjId: string) => {
    setAssessSubjectId(subjId || activeSubjects[0]?.id || '');
    setEditingAssess(null);
    setATitle('');
    setAType('exam');
    setADate(toLocalDateStr(new Date()));
    setATime('09:30');
    setAWeight('30');
    setAConv(activeYear.convocatorias[0] || 'Ordinaria');
    setAGrade('');
    setANotes('');
    setAAddToCalendar(true);
    setAssessModalOpen(true);
  };

  const openEditAssessment = (subjId: string, a: Assessment) => {
    setAssessSubjectId(subjId);
    setEditingAssess(a);
    setATitle(a.title);
    setAType(a.type);
    setADate(a.date);
    setATime(a.time || '09:30');
    setAWeight(String(a.weight));
    setAConv(a.convocatoria);
    setAGrade(a.grade !== null ? String(a.grade) : '');
    setANotes(a.notes || '');
    setAAddToCalendar(false);
    setAssessModalOpen(true);
  };

  const handleSaveAssessment = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = activeSubjects.find((s) => s.id === assessSubjectId);
    if (!subject || !aTitle.trim()) return;

    const parsedGrade = aGrade.trim() !== '' ? Number(aGrade) : null;
    const item: Assessment = {
      id: editingAssess ? editingAssess.id : createId('ass'),
      title: aTitle.trim(),
      type: aType,
      date: aDate,
      time: aTime || undefined,
      weight: Math.min(100, Math.max(0, Number(aWeight) || 0)),
      convocatoria: aConv,
      grade:
        parsedGrade !== null && !Number.isNaN(parsedGrade)
          ? Math.min(activeYear.gradingScale.max, Math.max(0, parsedGrade))
          : null,
      completed: parsedGrade !== null && !Number.isNaN(parsedGrade),
      notes: aNotes.trim() || undefined,
    };

    const nextList = editingAssess
      ? subject.assessments.map((x) => (x.id === item.id ? item : x))
      : [...subject.assessments, item];

    dispatch({
      type: 'UPSERT_SUBJECT',
      payload: { ...subject, assessments: nextList },
    });

    // Optionally add directly to Calendar so deadlines & exams appear with alarm!
    if (!editingAssess && aAddToCalendar) {
      const startH = Number((aTime || '09:30').split(':')[0]);
      const startM = Number((aTime || '09:30').split(':')[1]);
      const endMinTotal = Math.min(23 * 60 + 55, startH * 60 + startM + (aType === 'exam' ? 120 : 60));
      const endH = String(Math.floor(endMinTotal / 60)).padStart(2, '0');
      const endM = String(endMinTotal % 60).padStart(2, '0');

      dispatch({
        type: 'UPSERT_EVENT',
        payload: {
          id: createId('ev'),
          yearId: activeYear.id,
          title: `${aType === 'exam' ? 'Examen' : 'Entrega'}: ${item.title} (${subject.code})`,
          category: aType === 'exam' ? 'exam' : 'delivery',
          date: item.date,
          startTime: aTime || '09:30',
          endTime: `${endH}:${endM}`,
          subjectId: subject.id,
          objective: `Peso: ${item.weight}% · ${item.convocatoria}`,
          color: subject.color,
          priority: aType === 'exam' ? 'critical' : 'high',
          status: item.completed ? 'completed' : 'scheduled',
          recurrence: 'none',
          alarmEnabled: true,
          alarmOffsetMinutes: 60,
          alarmSound: 'bright',
        },
      });
    }

    setAssessModalOpen(false);
    notify(editingAssess ? 'Evaluación actualizada' : 'Evaluación registrada', 'success');
  };

  const deleteAssessment = (subject: Subject, assessId: string) => {
    dispatch({
      type: 'UPSERT_SUBJECT',
      payload: {
        ...subject,
        assessments: subject.assessments.filter((a) => a.id !== assessId),
      },
    });
    notify('Evaluación eliminada', 'info');
  };

  // Goal CRUD
  const openNewGoal = () => {
    setEditingGoal(null);
    setGTitle('');
    setGDesc('');
    setGMetric('gpa');
    setGTarget(String(activeYear.targetGPA));
    setGCurrent('0');
    setGUnit('pts');
    setGDeadline('');
    setGoalModalOpen(true);
  };

  const openEditGoal = (g: AcademicGoal) => {
    setEditingGoal(g);
    setGTitle(g.title);
    setGDesc(g.description || '');
    setGMetric(g.metricType);
    setGTarget(String(g.targetValue));
    setGCurrent(String(g.currentValue));
    setGUnit(g.unit);
    setGDeadline(g.deadline || '');
    setGoalModalOpen(true);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gTitle.trim()) return;
    const payload: AcademicGoal = {
      id: editingGoal ? editingGoal.id : createId('goal'),
      yearId: activeYear.id,
      title: gTitle.trim(),
      description: gDesc.trim() || undefined,
      metricType: gMetric,
      targetValue: Number(gTarget) || 1,
      currentValue: Number(gCurrent) || 0,
      unit: gUnit.trim() || 'u',
      deadline: gDeadline || undefined,
      completed: editingGoal?.completed || false,
    };
    dispatch({ type: 'UPSERT_GOAL', payload });
    setGoalModalOpen(false);
    notify(editingGoal ? 'Objetivo actualizado' : 'Objetivo académico creado', 'success');
  };

  return (
    <div className="animate-fade-up space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Organización Académica
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Asignaturas, temarios, exámenes, calificaciones ponderadas y objetivos de {activeYear.name}.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openNewSubject}
            className="inline-flex items-center gap-1.5 rounded-xl bg-lavender-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-lavender-700"
          >
            <Plus className="h-4 w-4" />
            Nueva asignatura
          </button>
          <button
            type="button"
            onClick={() => openNewAssessment(activeSubjects[0]?.id || '')}
            disabled={activeSubjects.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1EE] bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-lavender-50 disabled:opacity-50 dark:border-[#2A2F42] dark:bg-[#181B26] dark:text-slate-200"
          >
            <Calendar className="h-4 w-4 text-lavender-500" />
            Añadir examen / entrega
          </button>
        </div>
      </div>

      {/* Weighted GPA Summary Banner */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#EAE7F2] bg-white p-5 sm:grid-cols-4 dark:border-[#252A3C] dark:bg-[#181B26]">
        <div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Media ponderada actual
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-bold text-lavender-600 dark:text-lavender-400">
              {gpa.weightedAverage !== null ? gpa.weightedAverage : '—'}
            </span>
            <span className="text-xs text-slate-400">/ {activeYear.gradingScale.max}</span>
          </div>
          <p className="text-[11px] text-slate-400">Escala: {activeYear.gradingScale.label}</p>
        </div>
        <div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Objetivo del curso
          </span>
          <p className="font-display mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            {activeYear.targetGPA}
          </p>
          <p className="text-[11px] text-slate-400">
            Aprobado mínimo: {activeYear.gradingScale.pass}
          </p>
        </div>
        <div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Carga de créditos
          </span>
          <p className="font-display mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            {gpa.totalCredits} <span className="text-sm font-semibold text-slate-400">{activeYear.creditUnit}</span>
          </p>
          <p className="text-[11px] text-slate-400">{activeSubjects.length} asignaturas registradas</p>
        </div>
        <div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Progreso de temario
          </span>
          {(() => {
            const totalT = activeSubjects.reduce((s, x) => s + x.topics.length, 0);
            const doneT = activeSubjects.reduce(
              (s, x) => s + x.topics.filter((t) => t.completed).length,
              0
            );
            const pct = totalT > 0 ? Math.round((doneT / totalT) * 100) : 0;
            return (
              <>
                <p className="font-display mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                  {pct}%
                </p>
                <p className="text-[11px] text-slate-400">
                  {doneT} de {totalT} temas completados
                </p>
              </>
            );
          })()}
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE7F2] pb-3 dark:border-[#252A3C]">
        <div className="flex gap-1.5">
          {(
            [
              { id: 'subjects', label: `Asignaturas (${activeSubjects.length})`, icon: BookOpen },
              { id: 'assessments', label: `Exámenes y Entregas (${allAssessments.length})`, icon: FileText },
              { id: 'goals', label: `Objetivos (${activeGoals.length})`, icon: Target },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-lavender-600 text-white'
                  : 'bg-white text-slate-600 hover:bg-lavender-50 dark:bg-[#181B26] dark:text-slate-300 dark:hover:bg-[#222638]'
              }`}
            >
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'subjects' && (
          <select
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            className="rounded-xl border border-[#E4E1EE] bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-[#2A2F42] dark:bg-[#181B26] dark:text-slate-200"
          >
            <option value="all">Todos los periodos</option>
            {activeYear.semesters.map((sem) => (
              <option key={sem} value={sem}>
                {sem}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* TAB 1: SUBJECTS */}
      {tab === 'subjects' && (
        <div className="space-y-4">
          {filteredSubjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#DAD6EA] bg-white p-10 text-center dark:border-[#2D3348] dark:bg-[#181B26]">
              <BookOpen className="mx-auto h-8 w-8 text-lavender-400" />
              <h3 className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
                Aún no hay asignaturas en este curso
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Crea tus asignaturas con créditos, dificultad y objetivo de nota para activar el planificador inteligente.
              </p>
              <button
                type="button"
                onClick={openNewSubject}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-lavender-600 px-4 py-2 text-xs font-semibold text-white hover:bg-lavender-700"
              >
                <Plus className="h-4 w-4" /> Añadir primera asignatura
              </button>
            </div>
          ) : (
            filteredSubjects.map((subject) => {
              const grade = calculateSubjectGrade(subject);
              const expanded = expandedSubjectId === subject.id;
              const doneTopics = subject.topics.filter((t) => t.completed).length;
              const topicPct =
                subject.topics.length > 0
                  ? Math.round((doneTopics / subject.topics.length) * 100)
                  : 0;

              return (
                <div
                  key={subject.id}
                  className="overflow-hidden rounded-2xl border border-[#EAE7F2] bg-white shadow-2xs transition dark:border-[#252A3C] dark:bg-[#181B26]"
                >
                  {/* Subject header row */}
                  <div className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
                    <div
                      className="flex min-w-0 flex-1 cursor-pointer items-start gap-3.5"
                      onClick={() => setExpandedSubjectId(expanded ? null : subject.id)}
                    >
                      <div
                        className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-xs"
                        style={{ backgroundColor: subject.color }}
                      >
                        {subject.code}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            {subject.name}
                          </h3>
                          <span
                            className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_META[subject.priority].badgeClass}`}
                          >
                            Prioridad {PRIORITY_META[subject.priority].label}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span>{subject.semester}</span>
                          <span>·</span>
                          <span>
                            {subject.credits} {activeYear.creditUnit}
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5" title="Dificultad">
                            Dificultad:
                            {Array.from({ length: 5 }, (_, i) => (
                              <Star
                                key={i}
                                className={`ml-0.5 h-3 w-3 ${
                                  i < subject.difficulty
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-300 dark:text-slate-600'
                                }`}
                              />
                            ))}
                          </span>
                          {subject.professor && (
                            <>
                              <span>·</span>
                              <span>{subject.professor}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="text-right">
                        <div className="text-xs text-slate-400">Nota actual / Obj.</div>
                        <div className="font-display text-lg font-bold text-slate-900 dark:text-white">
                          <span
                            className={
                              grade.currentAverage !== null && grade.currentAverage >= subject.targetGrade
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-lavender-600 dark:text-lavender-400'
                            }
                          >
                            {grade.currentAverage !== null ? grade.currentAverage : '—'}
                          </span>
                          <span className="text-xs font-normal text-slate-400">
                            {' '}
                            / {subject.targetGrade}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditSubject(subject)}
                          className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          title="Editar asignatura"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSubject(subject.id)}
                          className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                          title="Eliminar asignatura"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedSubjectId(expanded ? null : subject.id)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {expanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expanded details: Topics + Assessments */}
                  {expanded && (
                    <div className="grid grid-cols-1 gap-6 border-t border-[#ECEAF4] bg-[#FAF9FC]/70 p-5 lg:grid-cols-2 dark:border-[#262B3D] dark:bg-[#131620]">
                      {/* Topics column */}
                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <h4 className="text-xs font-bold tracking-wide text-slate-600 uppercase dark:text-slate-300">
                            Temas y Unidades ({doneTopics}/{subject.topics.length} · {topicPct}%)
                          </h4>
                        </div>

                        <div className="space-y-1.5">
                          {subject.topics.map((topic) => (
                            <div
                              key={topic.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE7F2] bg-white px-3 py-2 dark:border-[#262B3E] dark:bg-[#181B26]"
                            >
                              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={topic.completed}
                                  onChange={() => toggleTopic(subject, topic.id)}
                                  className="h-4 w-4 accent-lavender-600"
                                />
                                <span
                                  className={`truncate text-xs font-medium ${
                                    topic.completed
                                      ? 'text-slate-400 line-through'
                                      : 'text-slate-800 dark:text-slate-100'
                                  }`}
                                >
                                  <strong className="text-lavender-600 dark:text-lavender-400">
                                    {topic.unit}:
                                  </strong>{' '}
                                  {topic.title}
                                </span>
                              </label>
                              <div className="flex shrink-0 items-center gap-2">
                                <span className="text-[11px] text-slate-400">
                                  {(topic.estimatedMinutes / 60).toFixed(1)}h
                                </span>
                                <button
                                  type="button"
                                  onClick={() => deleteTopic(subject, topic.id)}
                                  className="text-slate-300 hover:text-rose-500"
                                  title="Eliminar tema"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Quick add topic */}
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <input
                            type="text"
                            value={newTopicUnit}
                            onChange={(e) => setNewTopicUnit(e.target.value)}
                            placeholder="Tema X"
                            className="w-24 rounded-xl border border-[#E4E1EE] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-lavender-500 dark:border-[#2A2F42] dark:bg-[#181B26] dark:text-slate-100"
                          />
                          <input
                            type="text"
                            value={newTopicTitle}
                            onChange={(e) => setNewTopicTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddTopic(subject);
                              }
                            }}
                            placeholder="Nombre del tema o unidad..."
                            className="min-w-[140px] flex-1 rounded-xl border border-[#E4E1EE] bg-white px-3 py-1.5 text-xs outline-none focus:border-lavender-500 dark:border-[#2A2F42] dark:bg-[#181B26] dark:text-slate-100"
                          />
                          <input
                            type="number"
                            min={15}
                            step={15}
                            value={newTopicMins}
                            onChange={(e) => setNewTopicMins(e.target.value)}
                            className="w-16 rounded-xl border border-[#E4E1EE] bg-white px-2 py-1.5 text-xs outline-none dark:border-[#2A2F42] dark:bg-[#181B26] dark:text-slate-100"
                            title="Minutos estimados"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddTopic(subject)}
                            className="rounded-xl bg-lavender-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-lavender-700"
                          >
                            + Añadir
                          </button>
                        </div>
                      </div>

                      {/* Assessments & Grades column */}
                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <h4 className="text-xs font-bold tracking-wide text-slate-600 uppercase dark:text-slate-300">
                            Exámenes, Entregas y Notas ({grade.evaluatedWeight}% evaluado)
                          </h4>
                          <button
                            type="button"
                            onClick={() => openNewAssessment(subject.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-lavender-100 px-2.5 py-1 text-[11px] font-semibold text-lavender-700 hover:bg-lavender-200 dark:bg-lavender-900/50 dark:text-lavender-300"
                          >
                            <Plus className="h-3 w-3" /> Añadir evaluación
                          </button>
                        </div>

                        {grade.neededAverageForTarget !== null && grade.remainingWeight > 0 && (
                          <div className="mb-3 rounded-xl bg-lavender-50/90 px-3 py-2 text-[11px] text-lavender-800 dark:bg-lavender-950/40 dark:text-lavender-300">
                            <Award className="mr-1 inline h-3.5 w-3.5" />
                            Para alcanzar tu objetivo de <strong>{subject.targetGrade}</strong>, necesitas una media de{' '}
                            <strong>
                              {grade.neededAverageForTarget <= activeYear.gradingScale.max
                                ? Math.max(0, grade.neededAverageForTarget)
                                : `${grade.neededAverageForTarget} (supera el máx.)`}
                            </strong>{' '}
                            en el {grade.remainingWeight}% restante.
                          </div>
                        )}

                        <div className="space-y-1.5">
                          {subject.assessments.length === 0 ? (
                            <p className="text-xs text-slate-400">
                              Sin evaluaciones todavía. Añade exámenes o prácticas con su peso (%).
                            </p>
                          ) : (
                            subject.assessments.map((a) => (
                              <div
                                key={a.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE7F2] bg-white px-3 py-2 dark:border-[#262B3E] dark:bg-[#181B26]"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                                    {a.title}
                                  </p>
                                  <p className="text-[11px] text-slate-400">
                                    {formatShortDate(a.date)} · {a.weight}% · {a.convocatoria}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                  <span
                                    className={`rounded-lg px-2 py-0.5 text-xs font-bold ${
                                      a.grade !== null
                                        ? a.grade >= activeYear.gradingScale.pass
                                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                                          : 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                                    }`}
                                  >
                                    {a.grade !== null ? a.grade : 'Pend.'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => openEditAssessment(subject.id, a)}
                                    className="text-slate-400 hover:text-lavender-600"
                                    title="Editar o poner nota"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteAssessment(subject, a.id)}
                                    className="text-slate-300 hover:text-rose-500"
                                    title="Eliminar"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: ALL ASSESSMENTS / EXAMS */}
      {tab === 'assessments' && (
        <div className="overflow-hidden rounded-2xl border border-[#EAE7F2] bg-white dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#ECEAF4] bg-[#FAF9FC] text-[11px] font-semibold text-slate-500 uppercase dark:border-[#262B3D] dark:bg-[#141722] dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Asignatura</th>
                  <th className="px-4 py-3">Evaluación</th>
                  <th className="px-4 py-3">Convocatoria</th>
                  <th className="px-4 py-3">Peso</th>
                  <th className="px-4 py-3">Nota</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEF6] dark:divide-[#24293A]">
                {allAssessments.map(({ subject, assessment }) => (
                  <tr key={assessment.id} className="hover:bg-[#FAF9FC] dark:hover:bg-[#1C2030]">
                    <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-200">
                      {formatShortDate(assessment.date)}
                      {assessment.time && <span className="ml-1 text-slate-400">{assessment.time}</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: subject.color }}
                        />
                        {subject.name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                      {assessment.title}
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                      {assessment.convocatoria}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-600 dark:text-slate-300">
                      {assessment.weight}%
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 font-bold ${
                          assessment.grade !== null
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {assessment.grade !== null ? assessment.grade : 'Pendiente'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEditAssessment(subject.id, assessment)}
                        className="mr-2 font-semibold text-lavender-600 hover:underline dark:text-lavender-400"
                      >
                        Calificar / Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAssessment(subject, assessment.id)}
                        className="text-rose-500 hover:underline"
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ACADEMIC GOALS */}
      {tab === 'goals' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewGoal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-lavender-600 px-4 py-2 text-xs font-semibold text-white hover:bg-lavender-700"
            >
              <Plus className="h-4 w-4" /> Nuevo objetivo académico
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {activeGoals.map((g) => {
              const liveValue =
                g.metricType === 'gpa'
                  ? gpa.weightedAverage || 0
                  : g.metricType === 'study_hours_week'
                    ? weeklyStudyHours
                    : g.metricType === 'tasks_completed'
                      ? activeTasks.filter((t) => t.completed).length
                      : g.currentValue;
              const pct = Math.min(
                100,
                Math.round((liveValue / Math.max(0.01, g.targetValue)) * 100)
              );

              return (
                <div
                  key={g.id}
                  className="rounded-2xl border border-[#EAE7F2] bg-white p-5 shadow-2xs dark:border-[#252A3C] dark:bg-[#181B26]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        {pct >= 100 && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {g.title}
                        </h3>
                      </div>
                      {g.description && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {g.description}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => openEditGoal(g)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'DELETE_GOAL', payload: g.id })}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-lavender-600 dark:text-lavender-400">
                        {liveValue} / {g.targetValue} {g.unit}
                      </span>
                      <span className="font-bold text-slate-700 dark:text-slate-200">{pct}%</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-lavender-500 to-slateblue-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal: Subject */}
      <Modal
        open={subjectModalOpen}
        onClose={() => setSubjectModalOpen(false)}
        title={editingSubject ? 'Editar asignatura' : 'Nueva asignatura'}
      >
        <form onSubmit={handleSaveSubject} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Nombre de la asignatura *
              </label>
              <input
                type="text"
                required
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                placeholder="Ej. Cálculo II"
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Siglas / Código
              </label>
              <input
                type="text"
                value={sCode}
                onChange={(e) => setSCode(e.target.value)}
                placeholder="CAL2"
                maxLength={8}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm uppercase dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Periodo
              </label>
              <select
                value={sSemester}
                onChange={(e) => setSSemester(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-2.5 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              >
                {activeYear.semesters.map((sem) => (
                  <option key={sem} value={sem}>
                    {sem}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {activeYear.creditUnit}
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={sCredits}
                onChange={(e) => setSCredits(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Nota objetivo
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max={activeYear.gradingScale.max}
                value={sTargetGrade}
                onChange={(e) => setSTargetGrade(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Prioridad
              </label>
              <select
                value={sPriority}
                onChange={(e) => setSPriority(e.target.value as Priority)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-2.5 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              >
                <option value="low">Baja</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
                <option value="critical">Crítica</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Dificultad ({sDifficulty}/5)
              </label>
              <div className="flex gap-1.5">
                {([1, 2, 3, 4, 5] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSDifficulty(lvl)}
                    className={`flex-1 rounded-xl py-1.5 text-xs font-bold transition ${
                      sDifficulty === lvl
                        ? 'bg-lavender-600 text-white'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Color identificador
              </label>
              <div className="flex flex-wrap gap-2 pt-1">
                {SUBJECT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setSColor(c.value)}
                    className={`h-6 w-6 rounded-full ${
                      sColor === c.value ? 'ring-2 ring-lavender-600 ring-offset-2 dark:ring-offset-[#181B26]' : ''
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={sProf}
              onChange={(e) => setSProf(e.target.value)}
              placeholder="Profesor/a (opcional)"
              className="rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
            />
            <input
              type="text"
              value={sRoom}
              onChange={(e) => setSRoom(e.target.value)}
              placeholder="Aula / Laboratorio (opcional)"
              className="rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
            />
          </div>

          <textarea
            rows={2}
            value={sNotes}
            onChange={(e) => setSNotes(e.target.value)}
            placeholder="Criterios de evaluación o notas..."
            className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSubjectModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-lavender-600 px-5 py-2 text-xs font-semibold text-white hover:bg-lavender-700"
            >
              Guardar asignatura
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Assessment / Exam / Grade */}
      <Modal
        open={assessModalOpen}
        onClose={() => setAssessModalOpen(false)}
        title={editingAssess ? 'Editar evaluación / calificación' : 'Nuevo examen o entrega'}
      >
        <form onSubmit={handleSaveAssessment} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Asignatura
            </label>
            <select
              value={assessSubjectId}
              onChange={(e) => setAssessSubjectId(e.target.value)}
              disabled={Boolean(editingAssess)}
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
            >
              {activeSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Título *
              </label>
              <input
                type="text"
                required
                value={aTitle}
                onChange={(e) => setATitle(e.target.value)}
                placeholder="Ej. Examen Parcial 1"
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Tipo
              </label>
              <select
                value={aType}
                onChange={(e) => setAType(e.target.value as AssessmentType)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              >
                <option value="exam">Examen</option>
                <option value="delivery">Entrega / Trabajo</option>
                <option value="practice">Práctica de laboratorio</option>
                <option value="project">Proyecto</option>
                <option value="participation">Participación</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Fecha
              </label>
              <input
                type="date"
                value={aDate}
                onChange={(e) => setADate(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Hora
              </label>
              <input
                type="time"
                value={aTime}
                onChange={(e) => setATime(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Peso (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={aWeight}
                onChange={(e) => setAWeight(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Convocatoria
              </label>
              <select
                value={aConv}
                onChange={(e) => setAConv(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              >
                {activeYear.convocatorias.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Calificación obtenida (0–{activeYear.gradingScale.max})
              </label>
              <input
                type="number"
                step="0.05"
                min="0"
                max={activeYear.gradingScale.max}
                value={aGrade}
                onChange={(e) => setAGrade(e.target.value)}
                placeholder="Vacío si aún pendiente"
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
          </div>

          {!editingAssess && (
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={aAddToCalendar}
                onChange={(e) => setAAddToCalendar(e.target.checked)}
                className="h-4 w-4 accent-lavender-600"
              />
              Añadir automáticamente al calendario con alarma 1 hora antes
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAssessModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-lavender-600 px-5 py-2 text-xs font-semibold text-white hover:bg-lavender-700"
            >
              Guardar evaluación
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Academic Goal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? 'Editar objetivo académico' : 'Nuevo objetivo académico'}
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Objetivo *
            </label>
            <input
              type="text"
              required
              value={gTitle}
              onChange={(e) => setGTitle(e.target.value)}
              placeholder="Ej. Superar media de 8.5 este semestre"
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Seguimiento automático vinculado
            </label>
            <select
              value={gMetric}
              onChange={(e) => {
                const m = e.target.value as GoalMetricType;
                setGMetric(m);
                if (m === 'gpa') setGUnit('pts');
                if (m === 'study_hours_week') setGUnit('h/sem');
                if (m === 'tasks_completed') setGUnit('tareas');
              }}
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
            >
              <option value="gpa">Media ponderada actual (automático)</option>
              <option value="study_hours_week">Horas de estudio semanales (automático)</option>
              <option value="tasks_completed">Tareas completadas (automático)</option>
              <option value="custom">Progreso manual personalizado</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Meta
              </label>
              <input
                type="number"
                step="0.1"
                value={gTarget}
                onChange={(e) => setGTarget(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
            {gMetric === 'custom' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Actual
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={gCurrent}
                  onChange={(e) => setGCurrent(e.target.value)}
                  className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Unidad
              </label>
              <input
                type="text"
                value={gUnit}
                onChange={(e) => setGUnit(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
          </div>
          <textarea
            rows={2}
            value={gDesc}
            onChange={(e) => setGDesc(e.target.value)}
            placeholder="Descripción o motivación (opcional)"
            className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-lavender-600 px-5 py-2 text-xs font-semibold text-white hover:bg-lavender-700"
            >
              Guardar objetivo
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
