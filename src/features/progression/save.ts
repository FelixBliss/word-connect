export type SaveData = {
  campaignLevel: number;
  stars: number;
  totalScore: number;
  completedDaily: string[];
  endlessBest: number;
  /** Days in a row the daily challenge has been completed, ending on lastDaily. */
  streak: number;
  lastDaily: string;
};

/** Stars for each daily completion, plus a bonus on every streak milestone. */
export const DAILY_STARS = 1;
export const STREAK_BONUS_EVERY = 7;
export const STREAK_BONUS_STARS = 5;

export const SAVE_KEY = "word-connect-save-v1";

export function createInitialSave(): SaveData {
  return { campaignLevel: 1, stars: 0, totalScore: 0, completedDaily: [], endlessBest: 0, streak: 0, lastDaily: "" };
}

function safeInteger(value: unknown, minimum = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(minimum, Math.floor(parsed)) : minimum;
}

export function parseSave(raw: string | null): SaveData {
  if (!raw) return createInitialSave();
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const completedDaily = Array.isArray(parsed.completedDaily)
      ? [...new Set(parsed.completedDaily.filter((value): value is string =>
          typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)))]
      : [];
    return {
      campaignLevel: safeInteger(parsed.campaignLevel, 1),
      stars: safeInteger(parsed.stars),
      totalScore: safeInteger(parsed.totalScore),
      completedDaily,
      endlessBest: safeInteger(parsed.endlessBest),
      streak: safeInteger(parsed.streak),
      lastDaily: typeof parsed.lastDaily === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.lastDaily) ? parsed.lastDaily : "",
    };
  } catch {
    return createInitialSave();
  }
}

export function serializeSave(save: SaveData): string {
  return JSON.stringify(save);
}

export function recordLevelCompletion(
  save: SaveData,
  mode: "campaign" | "endless" | "random" | "custom",
  score: number,
  endlessRound: number,
): SaveData {
  const safeScore = safeInteger(score);
  return {
    ...save,
    campaignLevel: mode === "campaign" ? save.campaignLevel + 1 : save.campaignLevel,
    stars: mode === "campaign" ? save.stars + 1 : save.stars,
    totalScore: save.totalScore + safeScore,
    endlessBest: mode === "endless" ? Math.max(save.endlessBest, safeInteger(endlessRound)) : save.endlessBest,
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

export function recordDailyCompletion(save: SaveData, score: number, date: string): { save: SaveData; awarded: boolean; streak: number; bonus: number } {
  if (save.completedDaily.includes(date)) return { save, awarded: false, streak: save.streak, bonus: 0 };
  const streak = save.lastDaily === previousDate(date) ? save.streak + 1 : 1;
  const bonus = streak % STREAK_BONUS_EVERY === 0 ? STREAK_BONUS_STARS : 0;
  return {
    save: {
      ...save,
      totalScore: save.totalScore + safeInteger(score),
      stars: save.stars + DAILY_STARS + bonus,
      completedDaily: [...save.completedDaily, date],
      streak,
      lastDaily: date,
    },
    awarded: true,
    streak,
    bonus,
  };
}
