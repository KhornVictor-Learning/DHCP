// Lightweight Web Audio API synthesizer for playful 1930s cartoon SFX (no external files)
import type { SfxKind } from '../data/dhcpData';

let audioCtx: AudioContext | null = null;
let sfxEnabled = false;

export function setSfxEnabled(enabled: boolean): void {
  sfxEnabled = enabled;
  if (enabled) {
    ensureContext();
  }
}

export function isSfxEnabled(): boolean {
  return sfxEnabled;
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    audioCtx = new AudioCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  type: OscillatorType,
  startFreq: number,
  endFreq: number,
  startTime: number,
  duration: number,
  peakGain = 0.08
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, startTime);
  if (endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
  }
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function playToonSfx(kind: SfxKind): void {
  if (!sfxEnabled) return;
  const ctx = ensureContext();
  if (!ctx) return;

  const t = ctx.currentTime;
  switch (kind) {
    case 'discover':
      // Classic cartoon slide-whistle upward sweep
      playTone(ctx, 'sine', 330, 880, t, 0.24, 0.08);
      break;
    case 'offer':
      // Cheerful brassy bell ding-ding
      playTone(ctx, 'triangle', 659.25, 659.25, t, 0.14, 0.09);
      playTone(ctx, 'triangle', 880, 880, t + 0.11, 0.22, 0.09);
      break;
    case 'request':
      // Springy rubber-hose boing
      playTone(ctx, 'triangle', 220, 520, t, 0.14, 0.08);
      playTone(ctx, 'triangle', 520, 310, t + 0.11, 0.18, 0.06);
      break;
    case 'stamp':
      // Punchy rubber stamp thunk
      playTone(ctx, 'square', 165, 62, t, 0.13, 0.09);
      playTone(ctx, 'sine', 95, 48, t, 0.18, 0.12);
      break;
    case 'dual':
      // Double telegram chime
      playTone(ctx, 'triangle', 523.25, 783.99, t, 0.16, 0.07);
      playTone(ctx, 'triangle', 587.33, 880, t + 0.09, 0.18, 0.07);
      break;
    case 'ack':
      // Happy vintage ragtime triad fanfare
      playTone(ctx, 'triangle', 523.25, 523.25, t, 0.15, 0.08);
      playTone(ctx, 'triangle', 659.25, 659.25, t + 0.08, 0.15, 0.08);
      playTone(ctx, 'triangle', 783.99, 783.99, t + 0.16, 0.18, 0.08);
      playTone(ctx, 'triangle', 1046.5, 1046.5, t + 0.24, 0.34, 0.09);
      break;
    case 'pop':
    default:
      playTone(ctx, 'sine', 420, 620, t, 0.09, 0.06);
      break;
  }
}
