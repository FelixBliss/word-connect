/**
 * Game sound effects. Synthesised with the Web Audio API, so there are no audio files to ship or license.
 * Sounds start only after a user gesture (browsers block autoplay) and can be switched off in settings.
 */
export type Sfx = "tick" | "found" | "bonus" | "miss" | "hint" | "shuffle" | "complete" | "start";

const KEY = "word-connect-sfx";

function readEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

let enabled = readEnabled();
let ctx: AudioContext | null = null;

export function sfxEnabled(): boolean {
  return enabled;
}

export function setSfxEnabled(next: boolean): void {
  enabled = next;
  try {
    localStorage.setItem(KEY, next ? "on" : "off");
  } catch {
    /* Storage unavailable: the choice lasts for this session only. */
  }
}

/** The shared audio context, created on first use. Used by sound effects and music. */
export function sharedContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx ??= new Ctor();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function context(): AudioContext | null {
  return enabled ? sharedContext() : null;
}

function tone(c: AudioContext, freq: number, at: number, dur: number, type: OscillatorType, gain: number, slideTo?: number) {
  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(gain, at + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(env).connect(c.destination);
  osc.start(at);
  osc.stop(at + dur + 0.03);
}

/** Plays one effect. `step` raises the pitch as a word gets longer (used by the connecting tick). */
export function playSfx(name: Sfx, step = 0): void {
  const c = context();
  if (!c) return;
  const t = c.currentTime + 0.005;
  switch (name) {
    case "tick":
      tone(c, 520 + Math.min(step, 8) * 64, t, 0.07, "triangle", 0.16);
      break;
    case "found":
      [523, 659, 784].forEach((f, i) => tone(c, f, t + i * 0.07, 0.22, "triangle", 0.2));
      break;
    case "bonus":
      [784, 988, 1319, 1568].forEach((f, i) => tone(c, f, t + i * 0.05, 0.18, "sine", 0.18));
      break;
    case "miss":
      tone(c, 220, t, 0.2, "sawtooth", 0.06, 150);
      break;
    case "hint":
      tone(c, 880, t, 0.3, "sine", 0.12);
      tone(c, 1320, t + 0.08, 0.25, "sine", 0.07);
      break;
    case "shuffle":
      tone(c, 300, t, 0.25, "triangle", 0.1, 700);
      break;
    case "complete":
      [523, 659, 784, 1047].forEach((f, i) => tone(c, f, t + i * 0.12, 0.45, "triangle", 0.2));
      tone(c, 1568, t + 0.5, 0.6, "sine", 0.16);
      break;
    case "start":
      tone(c, 440, t, 0.12, "triangle", 0.14, 660);
      break;
  }
}
