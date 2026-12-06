export type SaveData = {
  campaignLevel: number;
  stars: number;
  totalScore: number;
  completedDaily: string[];
  endlessBest: number;
};

export const SAVE_KEY = "word-connect-save-v1";

export function createInitialSave(): SaveData {
  return { campaignLevel: 1, stars: 0, totalScore: 0, completedDaily: [], endlessBest: 0 };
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

export function recordDailyCompletion(save: SaveData, score: number, date: string): { save: SaveData; awarded: boolean } {
  if (save.completedDaily.includes(date)) return { save, awarded: false };
  return {
    save: {
      ...save,
      totalScore: save.totalScore + safeInteger(score),
      completedDaily: [...save.completedDaily, date],
    },
    awarded: true,
  };
}
