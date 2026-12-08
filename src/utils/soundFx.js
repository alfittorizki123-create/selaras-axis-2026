export const SOUND_STORAGE_KEY = 'selaras_v2_sfx';

let sharedAudioCtx = null;

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (sharedAudioCtx && sharedAudioCtx.state !== 'closed') {
    return sharedAudioCtx;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  sharedAudioCtx = new AudioCtx();
  return sharedAudioCtx;
}

/**
 * Enabled by default (true) unless user explicitly stored 'off' in localStorage
 * OR prefers-reduced-motion is active.
 *
 * @returns {boolean}
 */
export function isSoundEnabled() {
  if (typeof window === 'undefined') return false;
  if (prefersReducedMotion()) return false;
  try {
    const stored = window.localStorage.getItem(SOUND_STORAGE_KEY);
    return stored !== 'off';
  } catch {
    return true;
  }
}

/**
 * Persists sound preference ('on' | 'off') and notifies listeners via 'selaras-sfx-change'.
 *
 * @param {boolean} enabled
 * @returns {boolean}
 */
export function setSoundEnabled(enabled) {
  const next = Boolean(enabled);
  if (typeof window === 'undefined') return next;
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, next ? 'on' : 'off');
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
  try {
    window.dispatchEvent(
      new CustomEvent('selaras-sfx-change', {
        detail: { enabled: next },
      })
    );
  } catch {
    // Ignore custom event errors in restricted environments
  }
  return next;
}

/**
 * Flips sound preference, plays a soft confirmation tick when turning ON, and returns new state.
 *
 * @returns {boolean}
 */
export function toggleSoundEnabled() {
  const next = !isSoundEnabled();
  setSoundEnabled(next);
  if (next) {
    playSfx('tick');
  }
  return next;
}

/**
 * Pure Web Audio API tactile micro-sound synthesizer (zero external audio assets).
 *
 * @param {'tick' | 'complete' | 'pop'} [kind='tick']
 */
export function playSfx(kind = 'tick') {
  if (!isSoundEnabled()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;

    if (kind === 'complete') {
      // Warm two-note ascending chime (C5 523.25Hz -> E5 659.25Hz, ~140ms)
      const notes = [
        { freq: 523.25, start: now, duration: 0.085, peak: 0.034 },
        { freq: 659.25, start: now + 0.055, duration: 0.09, peak: 0.038 },
      ];

      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.freq, note.start);

        gain.gain.setValueAtTime(0.0001, note.start);
        gain.gain.linearRampToValueAtTime(note.peak, note.start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, note.start + note.duration);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };

        osc.start(note.start);
        osc.stop(note.start + note.duration + 0.005);
      }
      return;
    }

    if (kind === 'pop') {
      // Soft 55ms upward pop (copy link, inline task add, modal open)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.055);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };

      osc.start(now);
      osc.stop(now + 0.06);
      return;
    }

    // Default 'tick': crisp 40ms subtle mechanical tap (tab switch, Cmd+K open, filter toggle)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.038);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.028, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };

    osc.start(now);
    osc.stop(now + 0.044);
  } catch {
    // Fail silently if Web Audio API is blocked by autoplay/sandbox policy
  }
}
