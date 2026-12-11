import { describe, expect, it } from "vitest";
import { formatTime, timeBudget } from "./timer";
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


describe("timer run boundaries", () => {
  it("uses a fresh level-specific budget for each run", () => {
    expect(timeBudget(3)).toBe(45);
    expect(timeBudget(4)).toBe(60);
  });

  it("represents an exhausted clock as zero", () => {
    expect(formatTime(0)).toBe("0:00");
  });
});
