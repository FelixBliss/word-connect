import { describe, expect, it } from "vitest";
import { endlessDifficultyForRound } from "./soloModes";

describe("Endless difficulty progression", () => {
  it("holds each difficulty tier for three completed rounds", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map((round) => endlessDifficultyForRound(round, "Beginner")))
      .toEqual(["Beginner", "Beginner", "Beginner", "Intermediate", "Intermediate", "Intermediate", "Advanced", "Advanced", "Advanced"]);
  });

  it("respects the chosen starting difficulty and caps at Expert", () => {
    expect(endlessDifficultyForRound(1, "Advanced")).toBe("Advanced");
    expect(endlessDifficultyForRound(4, "Advanced")).toBe("Expert");
    expect(endlessDifficultyForRound(100, "Expert")).toBe("Expert");
  });

  it("normalizes invalid round values to the first round", () => {
    expect(endlessDifficultyForRound(0, "Intermediate")).toBe("Intermediate");
    expect(endlessDifficultyForRound(Number.NaN, "Intermediate")).toBe("Intermediate");
  });
});
