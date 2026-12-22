import { describe, expect, it } from "vitest";
import { missionDone, missionFor, progressFrom } from "./missions";

describe("daily missions", () => {
  it("gives the same mission for the same date", () => {
    expect(missionFor("2026-12-06")).toEqual(missionFor("2026-12-06"));
  });

  it("completes once the bonus-word target is reached", () => {
    const mission = missionFor("2026-12-06");
    expect(missionDone(mission, progressFrom(Array.from({ length: Math.max(0, mission.target - 1) }, (_, i) => "WORD" + i)))).toBe(false);
    expect(missionDone(mission, progressFrom(Array.from({ length: mission.target }, (_, i) => "WORD" + i)))).toBe(true);
  });

  it("keeps mission credit rewards within the 1-to-3 difficulty cap", () => {
    for (let day = 1; day <= 31; day += 1) {
      const date = "2026-12-" + String(day).padStart(2, "0");
      const mission = missionFor(date);
      expect(mission.creditReward).toBeGreaterThanOrEqual(1);
      expect(mission.creditReward).toBeLessThanOrEqual(3);
      expect(mission.creditReward).toBe(mission.difficulty === "easy" ? 1 : mission.difficulty === "medium" ? 2 : 3);
    }
  });
});
