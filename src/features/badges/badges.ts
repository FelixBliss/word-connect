import type { SaveData } from "../progression/save";

/** Credits granted automatically each time a badge is unlocked. */
export const BADGE_CREDITS = 10;

export type Badge = { id: string; title: string; description: string; earned: (save: SaveData) => boolean };

export const BADGES: Badge[] = [
  { id: "first-word", title: "First word", description: "Find your first word", earned: (save) => save.foundWords.length >= 1 },
  { id: "five-in-a-row", title: "Five in a row", description: "Complete 5 puzzles in a row", earned: (save) => save.winRun >= 5 },
  { id: "three-day-streak", title: "Three-day streak", description: "Complete the daily challenge 3 days in a row", earned: (save) => save.streak >= 3 },
  { id: "word-collector", title: "Word collector", description: "Find 50 different words", earned: (save) => save.foundWords.length >= 50 },
  { id: "perfect-level", title: "Perfect level", description: "Earn 3 stars on a level", earned: (save) => Object.values(save.levelStars).includes(3) },
];

/** Adds any newly earned badges and their credits. Returns the same object when nothing is new. */
export function unlockBadges(save: SaveData): SaveData {
  const fresh = BADGES.filter((badge) => !save.badges.includes(badge.id) && badge.earned(save));
  if (fresh.length === 0) return save;
  return {
    ...save,
    badges: [...save.badges, ...fresh.map((badge) => badge.id)],
    credits: save.credits + fresh.length * BADGE_CREDITS,
  };
}
