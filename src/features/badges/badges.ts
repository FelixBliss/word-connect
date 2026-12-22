import type { SaveData } from "../progression/save";

export type Badge = { id: string; title: string; description: string; creditReward: 1 | 2 | 3; earned: (save: SaveData) => boolean };

export const BADGES: Badge[] = [
  { id: "first-word", title: "First word", description: "Find your first word", creditReward: 1, earned: (save) => save.foundWords.length >= 1 },
  { id: "first-victory", title: "First victory", description: "Complete your first puzzle", creditReward: 1, earned: (save) => save.winRun >= 1 },
  { id: "word-explorer", title: "Word explorer", description: "Discover 10 different words", creditReward: 1, earned: (save) => save.foundWords.length >= 10 },
  { id: "daily-starter", title: "Daily starter", description: "Complete your first daily challenge", creditReward: 1, earned: (save) => save.streak >= 1 },
  { id: "three-day-streak", title: "Three-day streak", description: "Complete daily challenges 3 days in a row", creditReward: 1, earned: (save) => save.streak >= 3 },
  { id: "five-in-a-row", title: "Five in a row", description: "Complete 5 puzzles in a row", creditReward: 2, earned: (save) => save.winRun >= 5 },
  { id: "perfect-level", title: "Perfect level", description: "Earn 3 stars on a level", creditReward: 2, earned: (save) => Object.values(save.levelStars).includes(3) },
  { id: "word-collector", title: "Word collector", description: "Find 50 different words", creditReward: 2, earned: (save) => save.foundWords.length >= 50 },
  { id: "star-seeker", title: "Star seeker", description: "Earn 25 stars", creditReward: 1, earned: (save) => save.stars >= 25 },
  { id: "seven-day-streak", title: "Seven-day streak", description: "Complete daily challenges 7 days in a row", creditReward: 2, earned: (save) => save.streak >= 7 },
  { id: "score-chaser", title: "Score chaser", description: "Reach 5,000 total points", creditReward: 2, earned: (save) => save.totalScore >= 5000 },
  { id: "word-master", title: "Word master", description: "Find 150 different words", creditReward: 3, earned: (save) => save.foundWords.length >= 150 },
  { id: "star-champion", title: "Star champion", description: "Earn 75 stars", creditReward: 2, earned: (save) => save.stars >= 75 },
  { id: "fortnight-legend", title: "Fortnight legend", description: "Complete daily challenges 14 days in a row", creditReward: 3, earned: (save) => save.streak >= 14 },
  { id: "high-scorer", title: "High scorer", description: "Reach 20,000 total points", creditReward: 3, earned: (save) => save.totalScore >= 20000 },
];

export function unlockBadges(save: SaveData): SaveData {
  const fresh = BADGES.filter((badge) => !save.badges.includes(badge.id) && badge.earned(save));
  if (fresh.length === 0) return save;
  const creditReward = fresh.reduce((total, badge) => total + badge.creditReward, 0);
  return { ...save, badges: [...save.badges, ...fresh.map((badge) => badge.id)], credits: save.credits + creditReward };
}
