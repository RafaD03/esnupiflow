import { describe, expect, it } from 'vitest';
import type { PomodoroConfig } from '../../types';
import {
  clampPomodoroConfig,
  formatCountdown,
  getPhaseDurationSeconds,
} from '../../utils/pomodoro';

const defaultConfig: PomodoroConfig = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  autoLogToCalendar: true,
  sound: 'lavender',
};

describe('Pomodoro Utilities', () => {
  it('formatCountdown formats zero, small, minute, hour, and negative inputs safely', () => {
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(5)).toBe('00:05');
    expect(formatCountdown(65)).toBe('01:05');
    expect(formatCountdown(1500)).toBe('25:00');
    expect(formatCountdown(3600)).toBe('60:00');
    expect(formatCountdown(-42)).toBe('00:00');
  });

  it('getPhaseDurationSeconds returns accurate seconds per phase and enforces 60s minimum', () => {
    expect(getPhaseDurationSeconds('focus', defaultConfig)).toBe(1500);
    expect(getPhaseDurationSeconds('short_break', defaultConfig)).toBe(300);
    expect(getPhaseDurationSeconds('long_break', defaultConfig)).toBe(900);

    const tinyConfig: PomodoroConfig = {
      ...defaultConfig,
      focusMinutes: 0,
      shortBreakMinutes: -10,
      longBreakMinutes: 0,
    };
    expect(getPhaseDurationSeconds('focus', tinyConfig)).toBe(60);
    expect(getPhaseDurationSeconds('short_break', tinyConfig)).toBe(60);
    expect(getPhaseDurationSeconds('long_break', tinyConfig)).toBe(60);
  });

  it('clampPomodoroConfig clamps out-of-range and NaN values while preserving booleans and sound', () => {
    const lowClamped = clampPomodoroConfig(defaultConfig, {
      focusMinutes: -5,
      shortBreakMinutes: 0,
      longBreakMinutes: 2,
      cyclesBeforeLongBreak: 0,
      autoStartBreaks: true,
      autoStartFocus: true,
      autoLogToCalendar: false,
      sound: 'bright',
    });
    expect(lowClamped).toEqual({
      focusMinutes: 1,
      shortBreakMinutes: 1,
      longBreakMinutes: 5,
      cyclesBeforeLongBreak: 1,
      autoStartBreaks: true,
      autoStartFocus: true,
      autoLogToCalendar: false,
      sound: 'bright',
    });

    const highClamped = clampPomodoroConfig(defaultConfig, {
      focusMinutes: 999,
      shortBreakMinutes: 120,
      longBreakMinutes: 200,
      cyclesBeforeLongBreak: 25,
    });
    expect(highClamped.focusMinutes).toBe(180);
    expect(highClamped.shortBreakMinutes).toBe(60);
    expect(highClamped.longBreakMinutes).toBe(90);
    expect(highClamped.cyclesBeforeLongBreak).toBe(10);
    expect(highClamped.autoStartBreaks).toBe(defaultConfig.autoStartBreaks);
    expect(highClamped.autoStartFocus).toBe(defaultConfig.autoStartFocus);
    expect(highClamped.autoLogToCalendar).toBe(defaultConfig.autoLogToCalendar);
    expect(highClamped.sound).toBe(defaultConfig.sound);

    const nanClamped = clampPomodoroConfig(defaultConfig, {
      focusMinutes: Number.NaN,
      shortBreakMinutes: Number.NaN,
      longBreakMinutes: Number.NaN,
      cyclesBeforeLongBreak: Number.NaN,
    });
    expect(nanClamped.focusMinutes).toBe(defaultConfig.focusMinutes);
    expect(nanClamped.shortBreakMinutes).toBe(defaultConfig.shortBreakMinutes);
    expect(nanClamped.longBreakMinutes).toBe(defaultConfig.longBreakMinutes);
    expect(nanClamped.cyclesBeforeLongBreak).toBe(defaultConfig.cyclesBeforeLongBreak);
  });
});
