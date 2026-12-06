const MUTE_KEY = 'wayfinder_sound_muted';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function playTone(
  freq: number,
  durationSec = 0.08,
  type: OscillatorType = 'sine',
  gainPeak = 0.08
): void {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationSec + 0.02);
  } catch {
    // Ignore audio context errors
  }
}

export const soundFx = {
  move: () => playTone(320, 0.04, 'triangle', 0.04),
  score: () => {
    playTone(523.25, 0.07, 'sine', 0.07);
    setTimeout(() => playTone(659.25, 0.09, 'sine', 0.07), 55);
  },
  win: () => {
    playTone(523.25, 0.09, 'triangle', 0.08);
    setTimeout(() => playTone(659.25, 0.09, 'triangle', 0.08), 80);
    setTimeout(() => playTone(783.99, 0.16, 'triangle', 0.08), 160);
  },
  hit: () => playTone(220, 0.06, 'square', 0.05),
  gameOver: () => {
    playTone(280, 0.12, 'sawtooth', 0.05);
    setTimeout(() => playTone(190, 0.2, 'sawtooth', 0.05), 100);
  },
};
