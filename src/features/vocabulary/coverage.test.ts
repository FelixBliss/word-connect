import { describe, expect, it } from "vitest";
import { getVocabularyCoverage, getVocabularyCoverageGaps } from "./coverage";

describe("vocabulary release coverage audit", () => {
  it("reports all 48 supported register, difficulty and length combinations", () => {
    expect(getVocabularyCoverage()).toHaveLength(4 * 4 * 3);
  });

  it("keeps the remaining Medical Expert four-letter gap explicit", () => {
    const coverage = getVocabularyCoverage();
    expect(coverage.filter((row) => row.readyForDefaultPuzzle)).toHaveLength(47);
    expect(getVocabularyCoverageGaps()).toMatchObject([
      { register: "Medical", difficulty: "Expert", length: 4, count: 1, readyForDefaultPuzzle: false },
    ]);
  });

  it("does not label an underfilled category as ready for a default puzzle", () => {
    for (const row of getVocabularyCoverage()) {
      if (row.readyForDefaultPuzzle) expect(row.count).toBeGreaterThanOrEqual(3);
    }
  });

  it("exposes all vocabulary gaps for editorial completion", () => {
    expect(getVocabularyCoverageGaps().every((row) => row.count < 3 || !row.readyForDefaultPuzzle)).toBe(true);
  });
});
