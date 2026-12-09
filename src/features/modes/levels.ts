import type { Difficulty, VocabularyRegister } from "../vocabulary/types";

/** The 80-level campaign is split into four 20-level chapters. */
export const CAMPAIGN_LEVELS = 80;

const REGISTERS: VocabularyRegister[] = ["General", "Medical", "School", "Market"];
const CHAPTERS = [
  { difficulty: "Beginner", wheelSize: 3 },
  { difficulty: "Intermediate", wheelSize: 4 },
  { difficulty: "Advanced", wheelSize: 5 },
  { difficulty: "Expert", wheelSize: 6 },
] as const;

export type LevelSpec = {
  register: VocabularyRegister;
  difficulty: Difficulty;
  /** Retained for Timer mode, where answers use one exact length. */
  length: 3 | 4 | 5 | 6;
  /** Exact number of physical letter tiles in a Campaign wheel. */
  wheelSize: 3 | 4 | 5 | 6;
  /** The chapter ceiling applies to required answers and bonus words alike. */
  allowedLengths: number[];
  /** Exact required answer count for this campaign level; Timer mode remains at three. */
  requiredCount: 2 | 3 | 4 | 5 | 6;
};

export function levelSpec(level: number): LevelSpec {
  const n = Math.min(Math.max(1, Math.floor(level)), CAMPAIGN_LEVELS);
  const chapterIndex = Math.floor((n - 1) / 20);
  const chapter = CHAPTERS[chapterIndex];
  return {
    register: REGISTERS[(n - 1) % REGISTERS.length],
    difficulty: chapter.difficulty,
    length: chapter.wheelSize,
    wheelSize: chapter.wheelSize,
    allowedLengths: Array.from({ length: chapter.wheelSize - 2 }, (_, index) => index + 3),
    requiredCount: chapterIndex === 0
      ? ([3, 6, 9, 12, 15, 18].includes((n - 1) % 20 + 1) ? 3 : 2)
      : chapterIndex === 1 ? (n <= 30 ? 3 : 4)
      : chapterIndex === 2 ? (n <= 45 ? 3 : n <= 52 ? 4 : 5)
      : (n <= 65 ? 3 : n <= 70 ? 4 : n <= 75 ? 5 : 6),
  };
}

export type LevelState = "done" | "current" | "available";

/** Future levels remain selectable for QA; campaign progress is tracked separately. */
export function levelState(level: number, current: number): LevelState {
  if (level < current) return "done";
  if (level === current) return "current";
  return "available";
}
