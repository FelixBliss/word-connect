import type { SaveData } from "../progression/save";

/** Credits are the hint currency: earned by finding words, spent on hints. */
export const START_CREDITS = 10;
export const HINT_COST = 1;
export const ACTION_CREDIT_COST = 1;
/** Wrong guesses in a row before a penalty applies. A found word resets the run. */
export const WRONG_RUN = 3;

/** A found word earns credits equal to its points: required words length × 10, bonus words length × 5. */
export function wordCredits(word: string, kind: "required" | "bonus"): number {
  return word.length * (kind === "required" ? 10 : 5);
}

/** A wrong-guess penalty costs the value of the wrong word, the same scale as a bonus word. */
export function wrongPenalty(word: string): number {
  return word.length * 5;
}

/** Adds or removes credits, never going below zero. */
export function changeCredits(save: SaveData, delta: number): SaveData {
  const credits = Math.max(0, save.credits + Math.trunc(delta));
  return credits === save.credits ? save : { ...save, credits };
}

export function hintsAvailable(credits: number): number {
  return Math.floor(credits / HINT_COST);
}
