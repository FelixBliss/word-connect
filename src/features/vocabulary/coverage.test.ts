import { describe, expect, it } from "vitest";
import { getVocabularyCoverage, getVocabularyCoverageGaps } from "./coverage";

describe("vocabulary release coverage audit", () => {
  it("reports all 48 supported register, difficulty and length combinations", () => {
    expect(getVocabularyCoverage()).toHaveLength(4 * 4 * 3);
  });

  it("does not label an underfilled category as ready for a default puzzle", () => {
    for (const row of getVocabularyCoverage()) {
      expect(row.readyForDefaultPuzzle).toBe(row.count >= 3);
    }
  });

  it("exposes all vocabulary gaps for editorial completion", () => {
    expect(getVocabularyCoverageGaps().every((row) => row.count < 3)).toBe(true);
  });
});
