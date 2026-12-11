import type { Difficulty } from "../vocabulary/types";

/** Wrong submissions allowed before Game Over, by the selected puzzle difficulty. */
export const MISTAKE_ALLOWANCE: Record<Difficulty, number> = {
  Beginner: 5,
  Intermediate: 4,
  Advanced: 3,
  Expert: 2,
};

export function mistakeAllowance(difficulty: Difficulty): number {
  return MISTAKE_ALLOWANCE[difficulty];
}

export function isGameOver(difficulty: Difficulty, wrongSubmissions: number): boolean {
  return Math.max(0, Math.floor(wrongSubmissions)) >= mistakeAllowance(difficulty);
}
