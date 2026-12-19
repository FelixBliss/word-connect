import { describe, expect, it } from "vitest";
import { createInitialSave, type SaveData } from "../progression/save";
import { BADGE_CREDITS, unlockBadges } from "./badges";

function saveWith(overrides: Partial<SaveData>): SaveData {
  return { ...createInitialSave(), ...overrides };
}

describe("unlockBadges", () => {
  it("returns the same object when no badge is newly earned", () => {
    const save = createInitialSave();
    expect(unlockBadges(save)).toBe(save);
  });

  it("unlocks the first-word badge and pays its credits once", () => {
    const save = saveWith({ foundWords: ["CAT"] });
    const unlocked = unlockBadges(save);
    expect(unlocked.badges).toEqual(["first-word"]);
    expect(unlocked.credits).toBe(save.credits + BADGE_CREDITS);
  });

  it("does not pay again for a badge already held", () => {
    const once = unlockBadges(saveWith({ foundWords: ["CAT"] }));
    const twice = unlockBadges(once);
    expect(twice).toBe(once);
    expect(twice.credits).toBe(once.credits);
  });

  it("unlocks several badges in one pass and pays for each", () => {
    const save = saveWith({
      foundWords: ["CAT"],
      winRun: 5,
      levelStars: { "1": 3 },
    });
    const unlocked = unlockBadges(save);
    expect(unlocked.badges).toEqual(expect.arrayContaining(["first-word", "five-in-a-row", "perfect-level"]));
    expect(unlocked.badges).toHaveLength(3);
    expect(unlocked.credits).toBe(save.credits + 3 * BADGE_CREDITS);
  });

  it("unlocks the streak badge at three days and not before", () => {
    expect(unlockBadges(saveWith({ streak: 2 })).badges).not.toContain("three-day-streak");
    expect(unlockBadges(saveWith({ streak: 3 })).badges).toContain("three-day-streak");
  });

  it("does not unlock perfect-level for two-star results", () => {
    expect(unlockBadges(saveWith({ levelStars: { "1": 2 } })).badges).not.toContain("perfect-level");
  });
});
