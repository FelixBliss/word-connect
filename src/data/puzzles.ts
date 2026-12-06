import type { PuzzleDefinition } from "../features/vocabulary/types";

export type Puzzle = PuzzleDefinition;

export const starterPuzzle: PuzzleDefinition = {
  id: "general-starter-001",
  seed: 1,
  targetLength: 4,
  letters: ["C", "A", "R", "E", "T"],
  requiredWords: ["CARE", "RATE", "TEAR", "RACE"],
  bonusWords: ["CATER", "CART", "RAT", "ART", "EAR", "ATE"],
  register: "General",
  difficulty: "Beginner",
};
