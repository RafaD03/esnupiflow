import React from 'react';
import { Maximize2, Pause, Play, RotateCcw } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { usePomodoro } from '../store/PomodoroContext';
import { formatCountdown, PHASE_LABELS } from '../utils/pomodoro';

/**
 * Compact floating mini-timer visible when Pomodoro is active/paused
 * and the user navigates to another section of StudyFlow.
 */
export const PomodoroMiniWidget: React.FC = () => {
  const { currentSection, setCurrentSection, activeSubjects } = useApp();
  const {
    phase,
    secondsLeft,
    isRunning,
    hasStartedCurrentPhase,
    subjectId,
    toggleRun,
    resetPhase,
  } = usePomodoro();

  if (currentSection === 'pomodoro' || (!isRunning && !hasStartedCurrentPhase)) {
    return null;
  }

  const subj = activeSubjects.find((s) => s.id === subjectId);
  const accentColor =
    phase === 'focus' ? subj?.color || '#7C6CF0' : '#5B9A8B';

  return (
    <div className="animate-fade-up fixed bottom-20 left-4 z-40 flex items-center gap-3 rounded-2xl border border-[#E4E1EE] bg-white/95 px-3.5 py-2.5 shadow-xl backdrop-blur-md lg:bottom-5 lg:left-72 dark:border-[#2C3147] dark:bg-[#1A1E2B]/95">
      <button
        type="button"
        onClick={() => setCurrentSection('pomodoro')}
        className="flex items-center gap-2.5 text-left"
        title="Abrir Pomodoro"
      >
        <span
          className={`h-2.5 w-2.5 rounded-full ${isRunning ? 'animate-pulse' : ''}`}
          style={{ backgroundColor: accentColor }}
        />
        <div>
          <span className="block font-display text-sm font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCountdown(secondsLeft)}
          </span>
          <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400">
            {PHASE_LABELS[phase]}
            {subj ? ` · ${subj.code}` : ''}
          </span>
        </div>
      </button>

      <div className="flex items-center gap-1 border-l border-[#ECEAF4] pl-2.5 dark:border-[#2A2F42]">
        <button
          type="button"
          onClick={toggleRun}
          className="rounded-xl bg-lavender-600 p-1.5 text-white transition hover:bg-lavender-700"
          aria-label={isRunning ? 'Pausar Pomodoro' : 'Reanudar Pomodoro'}
        >
          {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          onClick={resetPhase}
          className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          aria-label="Reiniciar Pomodoro"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setCurrentSection('pomodoro')}
          className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-lavender-600 dark:hover:bg-slate-800"
          aria-label="Expandir Pomodoro"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
