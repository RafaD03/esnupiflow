import React, { lazy, Suspense, useMemo, useState } from 'react';
import { Bell, Menu, Moon, Plus, Sun } from 'lucide-react';
import { AlarmOverlay } from './components/AlarmOverlay';
import { EventModal } from './components/EventModal';
import { PomodoroMiniWidget } from './components/PomodoroMiniWidget';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { analyzeStudentWorkspace } from './engine/assistant';
import { useAlarmEngine } from './hooks/useAlarmEngine';
import { useAppUpdater } from './hooks/useAppUpdater';
import { DashboardPage } from './pages/DashboardPage';
import { AppProvider, useApp } from './store/AppContext';
import { PomodoroProvider } from './store/PomodoroContext';
import type { CalendarEvent } from './types';
import { toLocalDateStr } from './utils/date';

const AcademicsPage = lazy(() =>
  import('./pages/AcademicsPage').then((m) => ({ default: m.AcademicsPage }))
);
const AlarmsPage = lazy(() =>
  import('./pages/AlarmsPage').then((m) => ({ default: m.AlarmsPage }))
);
const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const AssistantPage = lazy(() =>
  import('./pages/AssistantPage').then((m) => ({ default: m.AssistantPage }))
);
const CalendarPage = lazy(() =>
  import('./pages/CalendarPage').then((m) => ({ default: m.CalendarPage }))
);
const CoursesPage = lazy(() =>
  import('./pages/CoursesPage').then((m) => ({ default: m.CoursesPage }))
);
const PomodoroPage = lazy(() =>
  import('./pages/PomodoroPage').then((m) => ({ default: m.PomodoroPage }))
);
const SchedulerPage = lazy(() =>
  import('./pages/SchedulerPage').then((m) => ({ default: m.SchedulerPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const TasksPage = lazy(() =>
  import('./pages/TasksPage').then((m) => ({ default: m.TasksPage }))
);

const PageFallback: React.FC = () => (
  <div className="flex min-h-[40vh] items-center justify-center">
    <div className="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-lavender-200 border-t-lavender-600 dark:border-lavender-900 dark:border-t-lavender-400" />
      <span className="text-xs font-medium">Cargando vista...</span>
    </div>
  </div>
);

const StudyFlowShell: React.FC = () => {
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
    currentSection,
    setCurrentSection,
  } = useApp();

  const { snoozeAlert, completeEventFromAlert, triggerTestAlarm } = useAlarmEngine();
  const {
    isDesktop,
    updateAvailable,
    updateReadyToInstall,
    downloadPercent,
    availableVersion,
    applyUpdate,
  } = useAppUpdater();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [eventDefaultDate, setEventDefaultDate] = useState<string>(() => toLocalDateStr());
  const [eventDefaultStart, setEventDefaultStart] = useState('16:00');
  const [eventDefaultEnd, setEventDefaultEnd] = useState('17:00');

  const pendingTaskCount = useMemo(
    () => activeTasks.filter((t) => !t.completed).length,
    [activeTasks]
  );

  const assistantBadgeCount = useMemo(() => {
    const analysis = analyzeStudentWorkspace({
      yearId: activeYear.id,
      subjects: activeSubjects,
      events: activeEvents,
      tasks: activeTasks,
      commitments: activeCommitments,
      holidays: activeHolidays,
      prefs: activePrefs,
      defaultSound: state.defaultAlarmSound,
      dismissedIds: state.dismissedSuggestions,
    });
    return analysis.proposals.length;
  }, [
    activeYear.id,
    activeSubjects,
    activeEvents,
    activeTasks,
    activeCommitments,
    activeHolidays,
    activePrefs,
    state.defaultAlarmSound,
    state.dismissedSuggestions,
  ]);

  const openNewEvent = (defaultDate?: string, startTime = '16:00', endTime = '17:00') => {
    setEditingEvent(null);
    setEventDefaultDate(defaultDate || toLocalDateStr(new Date()));
    setEventDefaultStart(startTime);
    setEventDefaultEnd(endTime);
    setEventModalOpen(true);
  };

  const openEditEvent = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setEventModalOpen(true);
  };

  return (
    <div className="flex min-h-screen bg-[#FAF9FC] text-slate-900 dark:bg-[#11131B] dark:text-slate-100">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        pendingTaskCount={pendingTaskCount}
        assistantBadgeCount={assistantBadgeCount}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#EAE7F2] bg-white/90 px-4 py-3 backdrop-blur-md lg:hidden dark:border-[#24293A] dark:bg-[#151822]/90">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Abrir menú"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <img
                src={`${import.meta.env.BASE_URL}esnupiflow-icon.jpg`}
                alt="esnupiflow"
                className="h-7 w-7 rounded-lg border border-[#E7E4F0] bg-white object-contain p-0.5 dark:border-[#2C3147]"
              />
              <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                esnupiflow
              </span>
              <span className="rounded-md bg-lavender-100 px-1.5 py-0.5 text-[10px] font-semibold text-lavender-700 dark:bg-lavender-900/50 dark:text-lavender-300">
                {activeYear.name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => dispatch({ type: 'TOGGLE_THEME' })}
              className="rounded-xl p-2 text-slate-500 hover:bg-lavender-50 hover:text-lavender-600 dark:text-slate-300"
              aria-label="Cambiar tema"
            >
              {state.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setCurrentSection('alarms')}
              className="rounded-xl p-2 text-slate-500 hover:bg-lavender-50 hover:text-lavender-600 dark:text-slate-300"
              aria-label="Alarmas"
            >
              <Bell className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => openNewEvent()}
              className="inline-flex items-center gap-1 rounded-xl bg-lavender-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Actividad
            </button>
          </div>
        </header>

        {/* Main page container */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          {currentSection === 'dashboard' ? (
            <DashboardPage onOpenNewEvent={openNewEvent} onEditEvent={openEditEvent} />
          ) : (
            <Suspense fallback={<PageFallback />}>
              {currentSection === 'academics' && <AcademicsPage />}
              {currentSection === 'scheduler' && <SchedulerPage />}
              {currentSection === 'calendar' && (
                <CalendarPage onOpenNewEvent={openNewEvent} onEditEvent={openEditEvent} />
              )}
              {currentSection === 'tasks' && <TasksPage />}
              {currentSection === 'pomodoro' && <PomodoroPage />}
              {currentSection === 'alarms' && <AlarmsPage onTestAlarm={triggerTestAlarm} />}
              {currentSection === 'analytics' && <AnalyticsPage />}
              {currentSection === 'assistant' && <AssistantPage onEditEvent={openEditEvent} />}
              {currentSection === 'courses' && <CoursesPage />}
              {currentSection === 'settings' && <SettingsPage />}
            </Suspense>
          )}
        </main>
      </div>

      {/* Global Event Modal */}
      <EventModal
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        editingEvent={editingEvent}
        defaultDate={eventDefaultDate}
        defaultStartTime={eventDefaultStart}
        defaultEndTime={eventDefaultEnd}
      />

      {/* Global Interactive Alarm Overlay */}
      <AlarmOverlay
        onSnooze={snoozeAlert}
        onCompleteEvent={completeEventFromAlert}
      />

      {/* Global Floating Pomodoro Mini-Timer */}
      <PomodoroMiniWidget />

      {/* Auto-update notification banner when a new GitHub release is live */}
      {updateAvailable && (
        <div className="animate-fade-up fixed top-4 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-lavender-300 bg-white/95 px-4 py-2.5 text-xs shadow-xl backdrop-blur-md dark:border-lavender-600/60 dark:bg-[#1A1E2C]/95">
          <span className="font-semibold text-slate-800 dark:text-slate-100">
            {isDesktop
              ? updateReadyToInstall
                ? `Versión v${availableVersion} de esnupiflow lista para instalar.`
                : `Descargando esnupiflow v${availableVersion}… (${downloadPercent ?? 0}%)`
              : `Nueva versión v${availableVersion} de esnupiflow disponible. Actualizando automáticamente…`}
          </span>
          {(!isDesktop || updateReadyToInstall) && (
            <button
              type="button"
              onClick={applyUpdate}
              className="rounded-lg bg-lavender-600 px-3 py-1 font-semibold text-white hover:bg-lavender-700"
            >
              {isDesktop ? 'Reiniciar e instalar' : 'Actualizar ya'}
            </button>
          )}
        </div>
      )}

      {/* Global Toasts */}
      <ToastContainer />
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <PomodoroProvider>
        <StudyFlowShell />
      </PomodoroProvider>
    </AppProvider>
  );
}

export default App;
