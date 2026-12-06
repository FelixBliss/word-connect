export type SaveData = {
  campaignLevel: number;
  stars: number;
  totalScore: number;
  completedDaily: string[];
  endlessBest: number;
  /** Best star rating earned on each completed campaign level, keyed by level number. */
  levelStars: Record<string, number>;
};

export const SAVE_KEY = "word-connect-save-v1";

export function createInitialSave(): SaveData {
  return { campaignLevel: 1, stars: 0, totalScore: 0, completedDaily: [], endlessBest: 0, levelStars: {} };
}

function safeInteger(value: unknown, minimum = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(minimum, Math.floor(parsed)) : minimum;
}

function sanitizeLevelStars(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, number> = {};
  for (const [level, rating] of Object.entries(value as Record<string, unknown>)) {
    if (!/^[1-9]\\d*$/.test(level)) continue;
    const stars = safeInteger(rating);
    if (stars >= 1 && stars <= 3) result[level] = stars;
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

export function parseSave(raw: string | null): SaveData {
  if (!raw) return createInitialSave();
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const completedDaily = Array.isArray(parsed.completedDaily)
      ? [...new Set(parsed.completedDaily.filter((value): value is string =>
          typeof value === "string" && /^\\d{4}-\\d{2}-\\d{2}$/.test(value)))]
      : [];
    const campaignLevel = safeInteger(parsed.campaignLevel, 1);
    const legacyStars = safeInteger(parsed.stars);
    const storedLevelStars = sanitizeLevelStars(parsed.levelStars);
    const levelStars = Object.keys(storedLevelStars).length > 0
      ? storedLevelStars
      : migrateLegacyStars(campaignLevel, legacyStars);
    const totalStars = Object.values(levelStars).reduce((sum, rating) => sum + rating, 0);
    return {
      campaignLevel,
      stars: totalStars || legacyStars,
      totalScore: safeInteger(parsed.totalScore),
      completedDaily,
      endlessBest: safeInteger(parsed.endlessBest),
      levelStars,
    };
  } catch {
    return createInitialSave();
  }
}

export function serializeSave(save: SaveData): string {
  return JSON.stringify(save);
}

export function rateLevelPerformance(score: number, baseScore: number): number {
  const safeScore = safeInteger(score);
  const baseline = Math.max(1, safeInteger(baseScore, 1));
  if (safeScore >= baseline * 1.5) return 3;
  if (safeScore >= baseline * 1.2) return 2;
  return 1;
}

export function recordLevelCompletion(
  save: SaveData,
  mode: "campaign" | "endless" | "random" | "custom",
  score: number,
  endlessRound: number,
  level = save.campaignLevel,
  baseScore = score,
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
  const rating = Math.max(previousRating, rateLevelPerformance(safeScore, baseScore));
  levelStars[String(level)] = rating;
  return {
    ...save,
    campaignLevel: Math.max(save.campaignLevel, level + 1),
    stars: Object.values(levelStars).reduce((sum, value) => sum + value, 0),
    levelStars,
    totalScore: save.totalScore + safeScore,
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
