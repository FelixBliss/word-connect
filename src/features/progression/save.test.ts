import { describe, expect, it } from "vitest";
import {
  createInitialSave,
  parseSave,
  recordDailyCompletion,
  recordLevelCompletion,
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
    });
  });

  it("round-trips a valid save", () => {
    const save = { ...createInitialSave(), campaignLevel: 8, stars: 7, totalScore: 920, endlessBest: 4, completedDaily: ["2026-12-06"] };
    expect(parseSave(serializeSave(save))).toEqual(save);
  });

  it("advances campaign progress and awards one star per completed level", () => {
    const next = recordLevelCompletion(createInitialSave(), "campaign", 140, 1);
    expect(next).toMatchObject({ campaignLevel: 2, stars: 1, totalScore: 140 });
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
