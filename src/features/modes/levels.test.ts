import { describe, expect, it } from "vitest";
import { CAMPAIGN_LEVELS, levelSpec, levelState } from "./levels";

const order = { Beginner: 0, Intermediate: 1, Advanced: 2, Expert: 3 } as const;

describe("80-level campaign chapters", () => {
  it("contains four 20-level chapters with exact wheel sizes and answer ceilings", () => {
    expect(CAMPAIGN_LEVELS).toBe(80);
    const chapters = [
      { level: 1, difficulty: "Beginner", wheelSize: 3, allowedLengths: [3], requiredCount: 2 },
      { level: 20, difficulty: "Beginner", wheelSize: 3, allowedLengths: [3], requiredCount: 2 },
      { level: 21, difficulty: "Intermediate", wheelSize: 4, allowedLengths: [3, 4], requiredCount: 3 },
      { level: 40, difficulty: "Intermediate", wheelSize: 4, allowedLengths: [3, 4], requiredCount: 4 },
      { level: 41, difficulty: "Advanced", wheelSize: 5, allowedLengths: [3, 4, 5], requiredCount: 3 },
      { level: 60, difficulty: "Advanced", wheelSize: 5, allowedLengths: [3, 4, 5], requiredCount: 5 },
      { level: 61, difficulty: "Expert", wheelSize: 6, allowedLengths: [3, 4, 5, 6], requiredCount: 3 },
      { level: 80, difficulty: "Expert", wheelSize: 6, allowedLengths: [3, 4, 5, 6], requiredCount: 6 },
    ];
    for (const expected of chapters) {
      const { level, ...spec } = expected;
      expect(levelSpec(level)).toMatchObject(spec);
    }
  });

  it("uses the agreed required-answer ranges within each planet chapter", () => {
    const checkpoints = [1, 5, 6, 20, 21, 25, 26, 30, 31, 40, 41, 45, 46, 52, 53, 60, 61, 65, 66, 70, 71, 75, 76, 80];
    expect(checkpoints.map((level) => levelSpec(level).requiredCount))
      .toEqual([2, 2, 3, 2, 3, 3, 3, 3, 4, 4, 3, 3, 4, 4, 5, 5, 3, 3, 4, 4, 5, 5, 6, 6]);
  });

  it("never drops in chapter difficulty or wheel size as levels advance", () => {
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
