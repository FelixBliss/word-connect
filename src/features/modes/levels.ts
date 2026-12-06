import type { Difficulty, VocabularyRegister } from "../vocabulary/types";

/** Solo play has a fixed run of levels. Each level is harder than the one before it. */
export const CAMPAIGN_LEVELS = 48;

const REGISTERS: VocabularyRegister[] = ["General", "Medical", "School", "Market"];
const DIFFICULTIES: Difficulty[] = ["Beginner", "Intermediate", "Advanced", "Expert"];

export type LevelSpec = {
  register: VocabularyRegister;
  difficulty: Difficulty;
  length: 3 | 4 | 5;
  requiredCount: 3 | 4 | 5;
};

/**
 * Settings for each stretch of levels. Difficulty only goes up: the vocabulary band and the word length
 * climb as the levels do. The number of required words grows only in Beginner, because the word list
 * cannot reliably build puzzles with more than three required words in the higher bands.
 */
const STEPS: { until: number; difficulty: Difficulty; length: LevelSpec["length"]; requiredCount: LevelSpec["requiredCount"] }[] = [
  { until: 8, difficulty: "Beginner", length: 3, requiredCount: 3 },
  { until: 16, difficulty: "Beginner", length: 4, requiredCount: 3 },
  { until: 24, difficulty: "Beginner", length: 4, requiredCount: 4 },
  { until: 32, difficulty: "Intermediate", length: 5, requiredCount: 3 },
  { until: 40, difficulty: "Advanced", length: 5, requiredCount: 3 },
  { until: 48, difficulty: "Expert", length: 5, requiredCount: 3 },
];

/** Levels past the last one replay the final level's settings. */
export function levelSpec(level: number): LevelSpec {
  const n = Math.min(Math.max(1, Math.floor(level)), CAMPAIGN_LEVELS);
  const step = STEPS.find((candidate) => n <= candidate.until) ?? STEPS[STEPS.length - 1];
  return {
    register: REGISTERS[(n - 1) % REGISTERS.length],
    difficulty: step.difficulty,
    length: step.length,
    requiredCount: step.requiredCount,
  };
}

export type LevelState = "done" | "current" | "locked";

/** Only the next level can be played; finished levels are shown as done. */
export function levelState(level: number, current: number): LevelState {
  if (level < current) return "done";
  if (level === current) return "current";
  return "locked";
}
