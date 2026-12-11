import { describe, expect, it } from "vitest";
import { formatTime, timeBudget, timerProgression } from "./timer";
import { levelSpec } from "../modes/levels";

describe("timer mode", () => {
  it("gives 15 seconds per required word", () => {
    expect(timeBudget(3)).toBe(45);
    expect(timeBudget(5)).toBe(75);
  });

  it("assigns the correct timer budget to every campaign level", () => {
    for (let level = 1; level <= 80; level++) {
      const spec = levelSpec(level);
      expect(timeBudget(spec.requiredCount)).toBe(spec.requiredCount * 15);
    }
  });

  it("formats time as minutes and seconds", () => {
    expect(formatTime(75)).toBe("1:15");
    expect(formatTime(9)).toBe("0:09");
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(4.2)).toBe("0:05");
  });
});


describe("timed campaign progression", () => {
  it("carries the exact remaining time into the next level", () => {
    expect(timerProgression(37, 21)).toEqual({
      kind: "next",
      level: 22,
      remainingSeconds: 37,
    });
  });

  it("returns to the level map when the clock reaches zero", () => {
    expect(timerProgression(0, 21)).toEqual({ kind: "finish" });
  });

  it("returns to the level map after completing Level 80 even with time remaining", () => {
    expect(timerProgression(37, 80)).toEqual({ kind: "finish" });
  });

  it("does not advance beyond the final campaign level", () => {
    expect(timerProgression(120, 80)).toEqual({ kind: "finish" });
  });
});
