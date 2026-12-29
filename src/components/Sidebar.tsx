import React from 'react';
import {
  Archive,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  LayoutDashboard,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Timer,
  Wand2,
  X,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { usePomodoro } from '../store/PomodoroContext';
import { formatCountdown } from '../utils/pomodoro';
import type { NavSection } from '../types';

interface NavItem {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Inicio', shortLabel: 'Inicio', icon: LayoutDashboard },
  { id: 'academics', label: 'Organización Académica', shortLabel: 'Estudios', icon: BookOpen },
  { id: 'scheduler', label: 'Generador de Horarios', shortLabel: 'Horarios', icon: Wand2 },
  { id: 'calendar', label: 'Calendario y Agenda', shortLabel: 'Agenda', icon: Calendar },
  { id: 'tasks', label: 'Gestión de Tareas', shortLabel: 'Tareas', icon: CheckSquare },
  { id: 'pomodoro', label: 'Modo Pomodoro', shortLabel: 'Pomodoro', icon: Timer },
  { id: 'alarms', label: 'Alarmas y Avisos', shortLabel: 'Alarmas', icon: Bell },
  { id: 'analytics', label: 'Rendimiento', shortLabel: 'Stats', icon: BarChart3 },
  { id: 'assistant', label: 'Asistente Inteligente', shortLabel: 'Asistente', icon: Sparkles },
  { id: 'courses', label: 'Cursos e Historial', shortLabel: 'Cursos', icon: Archive },
  { id: 'settings', label: 'Copias y Ajustes', shortLabel: 'Ajustes', icon: Settings },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  pendingTaskCount: number;
  assistantBadgeCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen,
  onCloseMobile,
  pendingTaskCount,
  assistantBadgeCount,
}) => {
  const { state, dispatch, activeYear, currentSection, setCurrentSection } = useApp();
  const { isRunning: pomodoroRunning, secondsLeft: pomodoroSeconds } = usePomodoro();

  const handleSelect = (id: NavSection) => {
    setCurrentSection(id);
    onCloseMobile();
  };

  const content = (
    <div className="flex h-full flex-col bg-white dark:bg-[#151822]">
      {/* Brand header */}
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <div className="flex items-center gap-2.5">
          <img
            src={`${import.meta.env.BASE_URL}esnupiflow-icon.jpg`}
            alt="esnupiflow"
            className="h-10 w-10 rounded-xl border border-[#E7E4F0] bg-white object-contain p-0.5 shadow-xs dark:border-[#2C3147]"
          />
          <div>
            <span className="font-display block text-base font-bold tracking-tight text-slate-900 dark:text-white">
              esnupiflow
            </span>
            <span className="block text-[11px] font-medium text-slate-400">
              Asistente Universitario
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
          aria-label="Cerrar menú"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Active Academic Year selector */}
      <div className="px-4 pb-3">
        <label className="mb-1 block px-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
          Curso activo
        </label>
        <select
          value={activeYear.id}
          onChange={(e) => dispatch({ type: 'SET_ACTIVE_YEAR', payload: e.target.value })}
          className="w-full rounded-xl border border-[#E7E4F0] bg-[#FAF9FC] px-3 py-2 text-xs font-semibold text-slate-800 outline-none transition focus:border-lavender-500 dark:border-[#292E42] dark:bg-[#1C2030] dark:text-slate-100"
        >
          {state.years.map((y) => (
            <option key={y.id} value={y.id}>
              {y.name} {y.archived ? '(Archivado)' : ''}
            </option>
          ))}
        </select>
        {activeYear.archived && (
          <p className="mt-1 px-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
            Consultando curso archivado
          </p>
        )}
      </div>

      {/* Navigation links */}
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = currentSection === item.id;
          const badge: string | number | null =
            item.id === 'pomodoro' && pomodoroRunning
              ? formatCountdown(pomodoroSeconds)
              : item.id === 'tasks' && pendingTaskCount > 0
                ? pendingTaskCount
                : item.id === 'assistant' && assistantBadgeCount > 0
                  ? assistantBadgeCount
                  : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition ${
                isActive
                  ? 'bg-lavender-100/90 font-semibold text-lavender-800 dark:bg-lavender-900/40 dark:text-lavender-200'
                  : 'text-slate-600 hover:bg-[#F5F3FA] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#1E2232] dark:hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`h-4 w-4 shrink-0 transition ${
                    isActive
                      ? 'text-lavender-600 dark:text-lavender-300'
                      : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {badge !== null && (
                <span
                  className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isActive
                      ? 'bg-lavender-600 text-white'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer theme toggle & auto-save indicator */}
      <div className="border-t border-[#ECEAF4] p-4 dark:border-[#252A3B]">
        <div className="flex items-center justify-between">
          <button
            type="button"
            data-testid="theme-toggle"
            onClick={() => dispatch({ type: 'TOGGLE_THEME' })}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E7E4F0] bg-[#FAF9FC] px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-lavender-50 dark:border-[#2A2F42] dark:bg-[#1C2030] dark:text-slate-200 dark:hover:bg-[#252A3D]"
          >
            {state.theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                Modo claro
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-lavender-600" />
                Modo oscuro
              </>
            )}
          </button>
          <div className="text-right">
            <span className="block text-[11px] font-medium text-slate-400" title="Guardado automático local activo">
              Guardado ✓
            </span>
            <span className="block text-[10px] font-semibold text-lavender-500/90">
              v{__APP_VERSION__}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#EAE7F2] lg:block dark:border-[#24293A]">
        <div className="sticky top-0 h-dvh">{content}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-slate-950/45 backdrop-blur-xs lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <div className="w-72 max-w-[82vw] shadow-2xl">{content}</div>
        </div>
      )}

      {/* Mobile quick bottom navigation */}
      <div className="fixed right-0 bottom-0 left-0 z-40 flex items-center justify-around border-t border-[#EAE7F2] bg-white/95 px-2 py-1.5 backdrop-blur-md lg:hidden dark:border-[#24293A] dark:bg-[#151822]/95">
        {(['dashboard', 'calendar', 'tasks', 'scheduler', 'assistant'] as NavSection[]).map((id) => {
          const item = NAV_ITEMS.find((n) => n.id === id)!;
          const Icon = item.icon;
          const isActive = currentSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelect(id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[10px] font-semibold transition ${
                isActive
                  ? 'text-lavender-600 dark:text-lavender-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </>
  );
};
