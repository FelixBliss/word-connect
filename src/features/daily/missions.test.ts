import { describe, expect, it } from "vitest";
import { MISSION_STARS, missionDone, missionFor, progressFrom } from "./missions";

describe("daily missions", () => {
  it("gives the same mission for the same date", () => {
    expect(missionFor("2026-12-06")).toEqual(missionFor("2026-12-06"));
  });

  it("completes once the bonus-word target is reached", () => {
    const mission = missionFor("2026-12-06");
    expect(missionDone(mission, progressFrom(Array.from({ length: Math.max(0, mission.target - 1) }, (_, i) => "WORD" + i)))).toBe(false);
    expect(missionDone(mission, progressFrom(Array.from({ length: mission.target }, (_, i) => "WORD" + i)))).toBe(true);
  });

  it("awards stars only, with no credit reward attached to a mission", () => {
    expect(MISSION_STARS).toBe(2);
    expect(missionFor("2026-12-06")).not.toHaveProperty("creditReward");
  });
});
