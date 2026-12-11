/** Timer mode gives every required word 15 seconds. */
export const SECONDS_PER_WORD = 15;

/** Total time for a puzzle: 15 seconds for each required word. */
export function timeBudget(requiredCount: number): number {
  return Math.max(0, Math.floor(requiredCount)) * SECONDS_PER_WORD;
}

/** Formats seconds as m:ss, rounding up so the clock never shows 0:00 while time is left. */
export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}


export type TimerProgression =
  | { kind: "next"; level: number; remainingSeconds: number }
  | { kind: "finish" };

/** Continue the timed campaign with the remaining clock, or return to the level map. */
export function timerProgression(remainingSeconds: number, completedLevel: number): TimerProgression {
  if (remainingSeconds > 0 && completedLevel < 80) {
    return { kind: "next", level: completedLevel + 1, remainingSeconds };
  }
  return { kind: "finish" };
}
