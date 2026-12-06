/**
 * Background music: a slow loop in C major generated with the Web Audio API (no audio files).
 * It starts only after a user gesture, pauses when the tab is hidden, and can be switched off in settings.
 */
import { sharedContext } from "./sfx";

const KEY = "word-connect-music";
const BEAT = 60 / 80; // 80 bpm
const EIGHTH = BEAT / 2;
/** Four chords, each a bar of 4 beats. */
const CHORDS: number[][] = [
  [261.63, 329.63, 392.0], // C
  [220.0, 261.63, 329.63], // Am
  [174.61, 220.0, 261.63], // F
  [196.0, 246.94, 293.66], // G
];
/** Eighth-note arpeggio pattern: indices into the chord. */
const ARP = [0, 1, 2, 1, 0, 2, 1, 2];

function readEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

let enabled = readEnabled();
let playing = false;
let timer: number | null = null;
let master: GainNode | null = null;
let nextTime = 0;
let eighth = 0;

export function musicEnabled(): boolean {
  return enabled;
}

export function setMusicEnabled(next: boolean): void {
  enabled = next;
  try {
    localStorage.setItem(KEY, next ? "on" : "off");
  } catch {
    /* Storage unavailable: the choice lasts for this session only. */
  }
  if (next) startMusic();
  else stopMusic();
}

function pad(c: AudioContext, notes: number[], at: number, dur: number) {
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(0.03, at + 0.8);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  env.connect(master!);
  for (const freq of notes) {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    osc.connect(env);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }
}

function pluck(c: AudioContext, freq: number, at: number) {
  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = "triangle";
  osc.frequency.value = freq;
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(0.045, at + 0.02);
  env.gain.exponentialRampToValueAtTime(0.0001, at + EIGHTH * 1.6);
  osc.connect(env).connect(master!);
  osc.start(at);
  osc.stop(at + EIGHTH * 1.7);
}

function schedule() {
  const c = sharedContext();
  if (!c || !master) return;
  // Queue about a quarter second ahead so the loop stays steady even if the timer runs late.
  while (nextTime < c.currentTime + 0.25) {
    const bar = Math.floor(eighth / 8);
    const chord = CHORDS[bar % CHORDS.length];
    if (eighth % 8 === 0) pad(c, chord, nextTime, BEAT * 4);
    pluck(c, chord[ARP[eighth % ARP.length]] * 2, nextTime);
    nextTime += EIGHTH;
    eighth += 1;
  }
}

export function startMusic(): void {
  if (!enabled) return;
  playing = true;
  const c = sharedContext();
  if (!c || timer !== null) return;
  if (!master) {
    master = c.createGain();
    master.gain.value = 0.5;
    master.connect(c.destination);
  }
  master.gain.cancelScheduledValues(c.currentTime);
  master.gain.setValueAtTime(0.5, c.currentTime);
  nextTime = c.currentTime + 0.1;
  eighth = 0;
  timer = window.setInterval(schedule, 100);
  schedule();
}

export function stopMusic(): void {
  playing = false;
  pauseTimer();
}

function pauseTimer() {
  if (timer !== null) {
    window.clearInterval(timer);
    timer = null;
  }
  const c = sharedContext();
  if (c && master) {
    master.gain.cancelScheduledValues(c.currentTime);
    master.gain.setValueAtTime(master.gain.value, c.currentTime);
    master.gain.linearRampToValueAtTime(0, c.currentTime + 0.3);
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseTimer();
    else if (playing) startMusic();
  });
}
