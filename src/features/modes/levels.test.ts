import { describe, expect, it } from "vitest";
import { CAMPAIGN_LEVELS, levelSpec, levelState, wrongAnswerLimitForLevel } from "./levels";

const order = { Beginner: 0, Intermediate: 1, Advanced: 2, Expert: 3 } as const;

describe("80-level planetary campaign", () => {
  it("maps the four 20-level chapters to Mercury, Venus, Earth and Mars", () => {
    expect(CAMPAIGN_LEVELS).toBe(80);
    expect([1, 20, 21, 40, 41, 60, 61, 80].map((level) => levelSpec(level).planet))
      .toEqual(["Mercury", "Mercury", "Venus", "Venus", "Earth", "Earth", "Mars", "Mars"]);
  });
  it("applies the approved wrong-answer limit to each planetary chapter", () => {
    expect([1, 20, 21, 40, 41, 60, 61, 80].map(wrongAnswerLimitForLevel))
      .toEqual([5, 5, 4, 4, 3, 3, 2, 2]);
  });
  it("uses the correct wheel sizes and permitted answer lengths", () => {
    expect(levelSpec(1)).toMatchObject({ wheelSize: 3, allowedLengths: [3] });
    expect(levelSpec(14)).toMatchObject({ wheelSize: 3, allowedLengths: [3] });
    expect(levelSpec(15)).toMatchObject({ wheelSize: 4, allowedLengths: [3] });
    expect(levelSpec(20)).toMatchObject({ wheelSize: 4, allowedLengths: [3] });
    expect(levelSpec(21)).toMatchObject({ wheelSize: 4, allowedLengths: [3, 4] });
    expect(levelSpec(41)).toMatchObject({ wheelSize: 5, allowedLengths: [3, 4, 5] });
    expect(levelSpec(61)).toMatchObject({ wheelSize: 6, allowedLengths: [3, 4, 5, 6] });
  });
  it("keeps every required-answer count within its planet's approved range", () => {
    const levels = Array.from({ length: 80 }, (_, index) => levelSpec(index + 1));
    expect(levels.slice(0, 20).every((spec) => spec.requiredCount >= 2 && spec.requiredCount <= 4)).toBe(true);
    expect(levels.slice(0, 20).map((spec) => spec.requiredCount)).toEqual([
      2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4,
    ]);
    expect(levels.slice(20, 40).every((spec) => spec.requiredCount >= 3 && spec.requiredCount <= 4)).toBe(true);
    expect(levels.slice(40, 60).every((spec) => spec.requiredCount >= 3 && spec.requiredCount <= 5)).toBe(true);
    expect(levels.slice(60, 80).every((spec) => spec.requiredCount >= 3 && spec.requiredCount <= 6)).toBe(true);
  });
  it("uses a gradual answer-count progression within each chapter", () => {
    const checkpoints = [1, 5, 6, 8, 9, 14, 15, 20, 21, 25, 26, 30, 31, 40, 41, 45, 46, 52, 53, 60, 61, 65, 66, 70, 71, 75, 76, 80];
    expect(checkpoints.map((level) => levelSpec(level).requiredCount))
      .toEqual([2, 2, 2, 2, 3, 3, 4, 4, 3, 3, 3, 3, 4, 4, 3, 3, 3, 4, 4, 5, 3, 3, 4, 4, 5, 5, 6, 6]);
  });
  it("never drops in difficulty or wheel size as levels advance", () => {
    let last = levelSpec(1);
    for (let level = 2; level <= CAMPAIGN_LEVELS; level++) {
      const spec = levelSpec(level);
      expect(order[spec.difficulty]).toBeGreaterThanOrEqual(order[last.difficulty]);
      expect(spec.wheelSize).toBeGreaterThanOrEqual(last.wheelSize);
      last = spec;
    }
  });
  it("clamps levels outside the campaign", () => {
    expect(levelSpec(0)).toEqual(levelSpec(1));
    expect(levelSpec(999)).toEqual(levelSpec(CAMPAIGN_LEVELS));
  });
});
describe("campaign level access", () => {
  it("keeps completed and current labels but makes every future level available for testing", () => {
    expect(levelState(1, 3)).toBe("done");
    expect(levelState(3, 3)).toBe("current");
    expect(levelState(4, 3)).toBe("available");
    expect(levelState(80, 3)).toBe("available");
  });
});
