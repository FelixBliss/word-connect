import type { Difficulty, VocabularyRegister } from "../vocabulary/types";

/** The campaign is an 80-question journey split into four planetary chapters. */
export const CAMPAIGN_LEVELS = 80;
export type CampaignPlanet = "Mercury" | "Venus" | "Earth" | "Mars";

const REGISTERS: VocabularyRegister[] = ["General", "Medical", "School", "Market"];
const CHAPTERS = [
  { planet: "Mercury", difficulty: "Beginner", wheelSize: 3 },
  { planet: "Venus", difficulty: "Intermediate", wheelSize: 4 },
  { planet: "Earth", difficulty: "Advanced", wheelSize: 5 },
  { planet: "Mars", difficulty: "Expert", wheelSize: 6 },
] as const;

export type LevelSpec = {
  planet: CampaignPlanet;
  register: VocabularyRegister;
  difficulty: Difficulty;
  length: 3 | 4 | 5 | 6;
  wheelSize: 3 | 4 | 5 | 6;
  allowedLengths: number[];
  requiredCount: 2 | 3 | 4 | 5 | 6;
};

export const WRONG_ANSWER_LIMIT_BY_PLANET: Record<CampaignPlanet, number> = {
  Mercury: 5,
  Venus: 4,
  Earth: 3,
  Mars: 2,
};

export function wrongAnswerLimitForLevel(level: number): number {
  return WRONG_ANSWER_LIMIT_BY_PLANET[levelSpec(level).planet];
}

export function levelSpec(level: number): LevelSpec {
  const n = Math.min(Math.max(1, Math.floor(level)), CAMPAIGN_LEVELS);
  const chapterIndex = Math.floor((n - 1) / 20);
  const chapter = CHAPTERS[chapterIndex];
  const chapterPosition = (n - 1) % 20 + 1;
  // Mercury's final six levels keep three-letter answers but use a four-tile wheel
  // to support the four-answer boards without relaxing answer-length rules.
  const wheelSize = chapterIndex === 0 && chapterPosition >= 15 ? 4 : chapter.wheelSize;
  const allowedLengths = chapterIndex === 0 && chapterPosition >= 15
    ? [3]
    : Array.from({ length: chapter.wheelSize - 2 }, (_, index) => index + 3);
  const requiredCount = chapterIndex === 0
    ? (chapterPosition <= 8 ? 2 : chapterPosition <= 14 ? 3 : 4)
    : chapterIndex === 1 ? (n <= 30 ? 3 : 4)
    : chapterIndex === 2 ? (n <= 46 ? 3 : n <= 53 ? 4 : 5)
    : (n <= 65 ? 3 : n <= 70 ? 4 : n <= 75 ? 5 : 6);

  return {
    planet: chapter.planet,
    register: REGISTERS[(n - 1) % REGISTERS.length],
    difficulty: chapter.difficulty,
    length: wheelSize,
    wheelSize,
    allowedLengths,
    requiredCount,
  };
}

export type LevelState = "done" | "current" | "available";

/** Future levels remain selectable for QA; campaign progress is tracked separately. */
export function levelState(level: number, current: number): LevelState {
  if (level < current) return "done";
  if (level === current) return "current";
  return "available";
}
