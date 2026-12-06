import { describe, expect, it } from "vitest";
import { missionDone, missionFor, progressFrom } from "./missions";

describe("daily missions", () => {
  it("gives the same mission for the same date", () => {
    expect(missionFor("2026-12-06")).toEqual(missionFor("2026-12-06"));
  });

  it("completes once the bonus-word target is reached", () => {
    const mission = { id: "t", text: "Find 2 bonus words", target: 2 };
    expect(missionDone(mission, progressFrom(["ANT"]))).toBe(false);
    expect(missionDone(mission, progressFrom(["ANT", "CAT"]))).toBe(true);
  });
});
