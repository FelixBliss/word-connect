import { describe, expect, it } from "vitest";
import {
  createInitialSave,
  parseSave,
  recordDailyCompletion,
  recordLevelCompletion,
  rateLevelPerformance,
  serializeSave,
} from "./save";

describe("local progression save", () => {
  it("uses a clean initial save for missing or corrupt data", () => {
    expect(parseSave(null)).toEqual(createInitialSave());
    expect(parseSave("{not-json")).toEqual(createInitialSave());
  });

  it("sanitizes invalid values and duplicate daily dates", () => {
    expect(parseSave(JSON.stringify({
      campaignLevel: -4,
      stars: "not-a-number",
      totalScore: 12.8,
      endlessBest: Infinity,
      completedDaily: ["2026-12-06", "2026-12-06", "bad-date", 12],
    }))).toEqual({
      campaignLevel: 1,
      stars: 0,
      totalScore: 12,
      endlessBest: 0,
      completedDaily: ["2026-12-06"],
      levelStars: {},
    });
  });

  it("migrates the old aggregate star count into completed levels", () => {
    const migrated = parseSave(JSON.stringify({
      campaignLevel: 4,
      stars: 3,
      totalScore: 120,
      completedDaily: [],
      endlessBest: 0,
    }));
    expect(migrated).toMatchObject({
      campaignLevel: 4,
      stars: 3,
      levelStars: { "1": 1, "2": 1, "3": 1 },
    });
    const next = recordLevelCompletion(migrated, "campaign", 150, 1, 4, 100);
    expect(next.stars).toBe(6);
    expect(next.levelStars).toEqual({ "1": 1, "2": 1, "3": 1, "4": 3 });
  });

  it("round-trips a valid save", () => {
    const levelStars = Object.fromEntries(Array.from({ length: 7 }, (_, index) => [String(index + 1), 1]));
    const save = { ...createInitialSave(), campaignLevel: 8, stars: 7, totalScore: 920, endlessBest: 4, completedDaily: ["2026-12-06"], levelStars };
    expect(parseSave(serializeSave(save))).toEqual(save);
  });

  it("advances campaign progress and awards one star per completed level", () => {
    const next = recordLevelCompletion(createInitialSave(), "campaign", 140, 1);
    expect(next).toMatchObject({ campaignLevel: 2, stars: 1, totalScore: 140 });
  });

  it("rates completed levels from one to three stars using score thresholds", () => {
    expect(rateLevelPerformance(100, 100)).toBe(1);
    expect(rateLevelPerformance(119, 100)).toBe(1);
    expect(rateLevelPerformance(120, 100)).toBe(2);
    expect(rateLevelPerformance(150, 100)).toBe(3);
  });

  it("stores the best star rating per campaign level", () => {
    const first = recordLevelCompletion(createInitialSave(), "campaign", 120, 1, 1, 100);
    expect(first).toMatchObject({ campaignLevel: 2, stars: 2, levelStars: { "1": 2 } });
    const replay = recordLevelCompletion(first, "campaign", 150, 1, 1, 100);
    expect(replay).toMatchObject({ campaignLevel: 2, stars: 3, levelStars: { "1": 3 } });
  });

  it("records the highest endless round without changing campaign progress", () => {
    const save = { ...createInitialSave(), endlessBest: 5 };
    expect(recordLevelCompletion(save, "endless", 80, 3)).toMatchObject({
      campaignLevel: 1, stars: 0, endlessBest: 5, totalScore: 80,
    });
    expect(recordLevelCompletion(save, "endless", 80, 8).endlessBest).toBe(8);
  });

  it("does not award daily score more than once on the same date", () => {
    const first = recordDailyCompletion(createInitialSave(), 75, "2026-12-06");
    expect(first.awarded).toBe(true);
    expect(first.save.totalScore).toBe(75);
    const second = recordDailyCompletion(first.save, 200, "2026-12-06");
    expect(second.awarded).toBe(false);
    expect(second.save.totalScore).toBe(75);
  });
});
