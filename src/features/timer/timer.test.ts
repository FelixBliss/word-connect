import { describe, expect, it } from "vitest";
import { formatTime, timeBudget } from "./timer";

describe("timer mode", () => {
  it("gives 15 seconds per required word", () => {
    expect(timeBudget(3)).toBe(45);
    expect(timeBudget(5)).toBe(75);
  });

  it("formats time as minutes and seconds", () => {
    expect(formatTime(75)).toBe("1:15");
    expect(formatTime(9)).toBe("0:09");
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(4.2)).toBe("0:05");
  });
});
