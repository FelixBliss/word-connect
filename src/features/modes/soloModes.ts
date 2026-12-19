import type { Difficulty } from "../vocabulary/types";

const DIFFICULTY_ORDER: Difficulty[] = ["Beginner", "Intermediate", "Advanced", "Expert"];

/** Endless advances one difficulty tier after each three completed rounds. */
export function endlessDifficultyForRound(round: number, startingDifficulty: Difficulty): Difficulty {
  const start = DIFFICULTY_ORDER.indexOf(startingDifficulty);
  const safeRound = Number.isFinite(round) ? Math.max(1, Math.floor(round)) : 1;
  const index = Math.min(DIFFICULTY_ORDER.length - 1, Math.max(0, start) + Math.floor((safeRound - 1) / 3));
  return DIFFICULTY_ORDER[index];
}
