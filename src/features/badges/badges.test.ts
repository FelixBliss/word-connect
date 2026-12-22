import { describe, expect, it } from "vitest";
import { createInitialSave, type SaveData } from "../progression/save";
import { BADGES, unlockBadges } from "./badges";

function saveWith(overrides: Partial<SaveData>): SaveData {
  return { ...createInitialSave(), ...overrides };
}

describe("unlockBadges", () => {
  it("returns the same object when no badge is newly earned", () => {
    const save = createInitialSave();
    expect(unlockBadges(save)).toBe(save);
  });

  it("awards the configured one-credit reward for an easy badge once", () => {
    const save = saveWith({ foundWords: ["CAT"] });
    const unlocked = unlockBadges(save);
    expect(unlocked.badges).toContain("first-word");
    expect(unlocked.credits).toBe(save.credits + 1);
    expect(unlockBadges(unlocked)).toBe(unlocked);
  });

  it("awards different credit amounts for medium and hard badges", () => {
    const medium = unlockBadges(saveWith({ winRun: 5, levelStars: { "1": 3 }, foundWords: ["CAT"] }));
    expect(medium.credits).toBe(6);
    const hard = unlockBadges(saveWith({ foundWords: Array.from({ length: 150 }, (_, i) => "WORD" + i), totalScore: 20000 }));
    expect(hard.credits).toBe(12);
  });

  it("provides a larger badge collection with rewards between one and three credits", () => {
    expect(BADGES.length).toBeGreaterThanOrEqual(12);
    for (const badge of BADGES) expect([1, 2, 3]).toContain(badge.creditReward);
  });

  it("unlocks streak badges at their thresholds", () => {
    expect(unlockBadges(saveWith({ streak: 2 })).badges).not.toContain("three-day-streak");
    expect(unlockBadges(saveWith({ streak: 3 })).badges).toContain("three-day-streak");
    expect(unlockBadges(saveWith({ streak: 14 })).badges).toContain("fortnight-legend");
  });

  it("does not unlock perfect-level for two-star results", () => {
    expect(unlockBadges(saveWith({ levelStars: { "1": 2 } })).badges).not.toContain("perfect-level");
  });
});
