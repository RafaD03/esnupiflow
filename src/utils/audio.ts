import type { AlarmSoundId } from '../types';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain = 0.22
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.05);
}

/**
 * Synthesizes a pleasant, modern alarm sound using Web Audio API (100% offline).
 */
export function playAlarmSound(soundId: AlarmSoundId = 'lavender'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (soundId) {
    case 'lavender': {
      // Soft ascending major 9th arpeggio
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
      notes.forEach((f, i) => playTone(ctx, f, i * 0.14, 0.55, 'sine', 0.18));
      break;
    }
    case 'chime': {
      // Pure crystal bell double chime
      playTone(ctx, 880, 0, 0.7, 'sine', 0.2);
      playTone(ctx, 1318.5, 0.04, 0.65, 'triangle', 0.1);
      playTone(ctx, 1046.5, 0.45, 0.8, 'sine', 0.2);
      break;
    }
    case 'focus': {
      // Minimal double pulse
      playTone(ctx, 587.33, 0, 0.22, 'triangle', 0.2);
      playTone(ctx, 587.33, 0.28, 0.22, 'triangle', 0.2);
      playTone(ctx, 880, 0.58, 0.45, 'sine', 0.22);
      break;
    }
    case 'bright': {
      // Energetic clear alarm pattern
      const seq = [784, 987.77, 1174.66, 987.77, 1174.66];
      seq.forEach((f, i) => playTone(ctx, f, i * 0.15, 0.28, 'triangle', 0.24));
      break;
    }
  }
}
