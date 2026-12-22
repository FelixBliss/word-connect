import type { SaveData } from "../progression/save";

/** Credits are persistent currency for paid gameplay actions. */
export const START_CREDITS = 10;
export const ACTION_CREDIT_COST = 1;
/** Wrong guesses in a row before a penalty applies. A found word resets the run. */
export const WRONG_RUN = 3;

/** Adds or removes credits, never going below zero. */
export function changeCredits(save: SaveData, delta: number): SaveData {
  const credits = Math.max(0, save.credits + Math.trunc(delta));
  return credits === save.credits ? save : { ...save, credits };
}

