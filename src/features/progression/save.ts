import { MISSION_STARS } from "../daily/missions";
import { START_CREDITS } from "../credits/credits";

export type SaveData = {
  campaignLevel: number;
  stars: number;
  totalScore: number;
  completedDaily: string[];
  endlessBest: number;
  /** Best star rating earned on each completed campaign level, keyed by level number. */
  levelStars: Record<string, number>;
  /** Stars from daily challenges and streak bonuses (not tied to a campaign level). */
  bonusStars: number;
  /** Every distinct word found in any game, as normalised spellings, in the order first found. */
  foundWords: string[];
  /** Dates on which the daily mission was completed (its stars are awarded once per date). */
  missionDates: string[];
  /** Days in a row the daily challenge has been completed, ending on lastDaily. */
  streak: number;
  lastDaily: string;
  /** Persistent gameplay credits: purchased or exchanged from earned stars. */
  credits: number;
  /** Puzzles completed in a row, without leaving one unfinished. */
  winRun: number;
  /** Ids of unlocked badges. */
  badges: string[];
};

/** Stars for each daily completion, plus a bonus on every streak milestone. */
export const DAILY_STARS = 1;
export const STREAK_BONUS_EVERY = 7;
export const STREAK_BONUS_STARS = 5;

export const SAVE_KEY = "word-connect-save-v1";

export function createInitialSave(): SaveData {
  return { campaignLevel: 1, stars: 0, totalScore: 0, completedDaily: [], endlessBest: 0, levelStars: {}, bonusStars: 0, foundWords: [], missionDates: [], streak: 0, lastDaily: "", credits: START_CREDITS, winRun: 0, badges: [] };
}

function safeInteger(value: unknown, minimum = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(minimum, Math.floor(parsed)) : minimum;
}

function sanitizeLevelStars(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, number> = {};
  for (const [level, rating] of Object.entries(value as Record<string, unknown>)) {
    if (!/^[1-9]\d*$/.test(level)) continue;
    const stars = safeInteger(rating);
    if (stars >= 0 && stars <= 3) result[level] = stars;
  }
  return result;
}

/** Older saves stored only a total star count. Reconstruct one star per cleared level. */
function migrateLegacyStars(campaignLevel: number, legacyStars: number): Record<string, number> {
  const result: Record<string, number> = {};
  let remaining = legacyStars;
  for (let level = 1; level < campaignLevel && remaining > 0; level++) {
    result[String(level)] = 1;
    remaining--;
  }
  // Preserve extra legacy stars where possible without inventing stars for locked levels.
  for (let level = 1; level < campaignLevel && remaining > 0; level++) {
    const key = String(level);
    const extra = Math.min(2, remaining);
    result[key] = (result[key] ?? 1) + extra;
    remaining -= extra;
  }
  return result;
}

const FOUND_WORD = /^[A-Z][A-Z' ]{1,39}$/;

function sanitizeFoundWords(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((word): word is string => typeof word === "string" && FOUND_WORD.test(word)))];
}

/** Adds words found in a game, keeping the list unique and in the order they were first found. */
export function recordFoundWords(save: SaveData, words: string[]): SaveData {
  const merged = sanitizeFoundWords([...save.foundWords, ...words]);
  if (merged.length === save.foundWords.length) return save;
  return { ...save, foundWords: merged };
}

/** Every star the player has: best level ratings plus daily and streak bonus stars. */
export function starTotal(levelStars: Record<string, number>, bonusStars: number): number {
  return Object.values(levelStars).reduce((sum, rating) => sum + rating, 0) + bonusStars;
}

export function parseSave(raw: string | null): SaveData {
  if (!raw) return createInitialSave();
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const completedDaily = Array.isArray(parsed.completedDaily)
      ? [...new Set(parsed.completedDaily.filter((value): value is string =>
          typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)))]
      : [];
    const campaignLevel = safeInteger(parsed.campaignLevel, 1);
    const legacyStars = safeInteger(parsed.stars);
    const storedLevelStars = sanitizeLevelStars(parsed.levelStars);
    const levelStars = Object.keys(storedLevelStars).length > 0
      ? storedLevelStars
      : migrateLegacyStars(campaignLevel, legacyStars);
    const bonusStars = safeInteger(parsed.bonusStars);
    return {
      campaignLevel,
      stars: starTotal(levelStars, bonusStars),
      totalScore: safeInteger(parsed.totalScore),
      completedDaily,
      endlessBest: safeInteger(parsed.endlessBest),
      levelStars,
      bonusStars,
      foundWords: sanitizeFoundWords(parsed.foundWords),
      missionDates: Array.isArray(parsed.missionDates)
        ? [...new Set(parsed.missionDates.filter((value): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)))]
        : [],
      streak: safeInteger(parsed.streak),
      lastDaily: typeof parsed.lastDaily === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.lastDaily) ? parsed.lastDaily : "",
      credits: (() => {\n        const storedCredits = parsed.credits === undefined ? START_CREDITS : safeInteger(parsed.credits);\n        const hasProgress = campaignLevel > 1 || safeInteger(parsed.totalScore) > 0 || completedDaily.length > 0 || Object.keys(levelStars).length > 0 || sanitizeFoundWords(parsed.foundWords).length > 0 || safeInteger(parsed.streak) > 0 || (Array.isArray(parsed.badges) && parsed.badges.length > 0);\n        return !hasProgress && storedCredits === 10 ? 0 : storedCredits;\n      })(),
      winRun: safeInteger(parsed.winRun),
      badges: Array.isArray(parsed.badges)
        ? [...new Set(parsed.badges.filter((value): value is string => typeof value === "string" && /^[a-z-]{1,40}$/.test(value)))]
        : [],
    };
  } catch {
    return createInitialSave();
  }
}

export function serializeSave(save: SaveData): string {
  return JSON.stringify(save);
}

/**
 * Scores needed for 2 and 3 stars on a level whose required words are worth baseScore.
 * Integer arithmetic keeps the thresholds exact.
 */
export function starTargets(baseScore: number): { two: number; three: number } {
  const baseline = Math.max(1, safeInteger(baseScore, 1));
  return { two: Math.ceil((baseline * 6) / 5), three: Math.ceil((baseline * 3) / 2) };
}

export function rateLevelPerformance(score: number, baseScore: number): number {
  const safeScore = safeInteger(score);
  const targets = starTargets(baseScore);
  if (safeScore >= targets.three) return 3;
  if (safeScore >= targets.two) return 2;
  return 1;
}

export function recordLevelCompletion(
  save: SaveData,
  mode: "campaign" | "endless" | "random" | "custom",
  score: number,
  endlessRound: number,
  level = save.campaignLevel,
  baseScore = score,
  performanceRating?: number,
): SaveData {
  const safeScore = safeInteger(score);
  if (mode !== "campaign") {
    return {
      ...save,
      totalScore: save.totalScore + safeScore,
      endlessBest: mode === "endless" ? Math.max(save.endlessBest, safeInteger(endlessRound)) : save.endlessBest,
    };
  }
  const levelStars = { ...save.levelStars };
  const previousRating = levelStars[String(level)] ?? 0;
  const measuredRating = performanceRating === undefined ? rateLevelPerformance(safeScore, baseScore) : Math.max(0, Math.min(3, Math.floor(performanceRating)));
  const rating = Math.max(previousRating, measuredRating);
  levelStars[String(level)] = rating;
  return {
    ...save,
    // QA can play future levels without skipping genuine campaign progression.
    campaignLevel: measuredRating > 0 && level <= save.campaignLevel ? Math.max(save.campaignLevel, level + 1) : save.campaignLevel,
    stars: starTotal(levelStars, save.bonusStars),
    levelStars,
    totalScore: save.totalScore + safeScore,
  };
}

/** The calendar day before a YYYY-MM-DD date (UTC). */
export function previousDate(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

/** The streak as it stands today: it is lost once a whole day passes without a daily completion. */
export function currentStreak(save: SaveData, today: string): number {
  return save.lastDaily === today || save.lastDaily === previousDate(today) ? save.streak : 0;
}

/** Days left until the next streak bonus (1 to STREAK_BONUS_EVERY). */
export function daysToStreakBonus(streak: number): number {
  return STREAK_BONUS_EVERY - (streak % STREAK_BONUS_EVERY);
}

export type DailyResult = { save: SaveData; awarded: boolean; streak: number; bonus: number; missionAwarded: boolean };

export function recordDailyCompletion(save: SaveData, score: number, date: string, missionDone = false): DailyResult {
  const missionDue = missionDone && !save.missionDates.includes(date);
  const missionDates = missionDue ? [...save.missionDates, date] : save.missionDates;
  if (save.completedDaily.includes(date)) {
    if (!missionDue) return { save, awarded: false, streak: save.streak, bonus: 0, missionAwarded: false };
    const bonusStars = save.bonusStars + MISSION_STARS;
    return {
      save: { ...save, bonusStars, stars: starTotal(save.levelStars, bonusStars), missionDates },
      awarded: false,
      streak: save.streak,
      bonus: 0,
      missionAwarded: true,
    };
  }
  const streak = save.lastDaily === previousDate(date) ? save.streak + 1 : 1;
  const bonus = streak % STREAK_BONUS_EVERY === 0 ? STREAK_BONUS_STARS : 0;
  const bonusStars = save.bonusStars + DAILY_STARS + bonus + (missionDue ? MISSION_STARS : 0);
  return {
    save: {
      ...save,
      totalScore: save.totalScore + safeInteger(score),
      bonusStars,
      stars: starTotal(save.levelStars, bonusStars),
      completedDaily: [...save.completedDaily, date],
      missionDates,
      streak,
      lastDaily: date,
    },
    awarded: true,
    streak,
    bonus,
    missionAwarded: missionDue,
  };
}

/**
 * Campaign frontier after a player pays to unlock the next level from a zero-star result.
 * Only a genuine campaign level advances progress; QA access to future levels never does.
 */
export function campaignLevelAfterZeroStarUnlock(save: SaveData, playedLevel: number): number {
  return playedLevel <= save.campaignLevel ? Math.max(save.campaignLevel, playedLevel + 1) : save.campaignLevel;
}
