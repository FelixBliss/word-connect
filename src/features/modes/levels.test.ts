import { describe, expect, it } from "vitest";
import { CAMPAIGN_LEVELS, levelSpec, levelState } from "./levels";

const order = { Beginner: 0, Intermediate: 1, Advanced: 2, Expert: 3 } as const;

describe("level progression", () => {
  it("never drops in vocabulary band or word length as the level goes up", () => {
    let last = levelSpec(1);
    for (let level = 2; level <= CAMPAIGN_LEVELS; level++) {
      const spec = levelSpec(level);
      expect(order[spec.difficulty]).toBeGreaterThanOrEqual(order[last.difficulty]);
      expect(spec.length).toBeGreaterThanOrEqual(last.length);
      last = spec;
    }
  });

  it("starts at Beginner with 3-letter words and ends at Expert with 5-letter words", () => {
    expect(levelSpec(1)).toEqual(expect.objectContaining({ difficulty: "Beginner", length: 3, requiredCount: 3 }));
    expect(levelSpec(CAMPAIGN_LEVELS)).toEqual(expect.objectContaining({ difficulty: "Expert", length: 5 }));
  });

  it("clamps levels outside the run", () => {
    expect(levelSpec(0)).toEqual(levelSpec(1));
    expect(levelSpec(999)).toEqual(levelSpec(CAMPAIGN_LEVELS));
  });
});

describe("level states", () => {
  it("marks finished, next and locked levels", () => {
    expect(levelState(1, 3)).toBe("done");
    expect(levelState(3, 3)).toBe("current");
    expect(levelState(4, 3)).toBe("locked");
  });
});
