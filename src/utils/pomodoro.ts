import type { PomodoroConfig, PomodoroPhase } from '../types';
import { pad2 } from './date';

export const PHASE_LABELS: Record<PomodoroPhase, string> = {
  focus: 'Enfoque',
  short_break: 'Descanso corto',
  long_break: 'Descanso largo',
};

export function getPhaseDurationSeconds(
  phase: PomodoroPhase,
  config: PomodoroConfig
): number {
  if (phase === 'focus') return Math.max(1, config.focusMinutes) * 60;
  if (phase === 'short_break') return Math.max(1, config.shortBreakMinutes) * 60;
  return Math.max(1, config.longBreakMinutes) * 60;
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${pad2(mins)}:${pad2(secs)}`;
}

export function clampPomodoroConfig(
  base: PomodoroConfig,
  patch: Partial<PomodoroConfig>
): PomodoroConfig {
  const clamp = (val: number | undefined, fallback: number, min: number, max: number) => {
    const raw = val === undefined || Number.isNaN(val) ? fallback : val;
    return Math.max(min, Math.min(max, Math.round(raw)));
  };

  return {
    ...base,
    ...patch,
    focusMinutes: clamp(patch.focusMinutes, base.focusMinutes, 1, 180),
    shortBreakMinutes: clamp(patch.shortBreakMinutes, base.shortBreakMinutes, 1, 60),
    longBreakMinutes: clamp(patch.longBreakMinutes, base.longBreakMinutes, 5, 90),
    cyclesBeforeLongBreak: clamp(patch.cyclesBeforeLongBreak, base.cyclesBeforeLongBreak, 1, 10),
  };
}
