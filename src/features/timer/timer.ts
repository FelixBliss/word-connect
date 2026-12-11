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

