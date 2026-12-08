import { describe, expect, it } from "vitest";
import { getSixLetterVocabularyCoverage, getSixLetterVocabularyCoverageGaps, getVocabularyCoverage, getVocabularyCoverageGaps } from "./coverage";
import { vocabulary } from "./catalog";

describe("vocabulary release coverage audit", () => {
  it("reports all 48 supported register, difficulty and length combinations", () => {
    expect(getVocabularyCoverage()).toHaveLength(4 * 4 * 3);
  });

  it("keeps every supported setup combination ready for a default puzzle", () => {
    const coverage = getVocabularyCoverage();
    expect(coverage.filter((row) => row.readyForDefaultPuzzle)).toHaveLength(48);
    expect(getVocabularyCoverageGaps()).toEqual([]);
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


describe("six-letter curated vocabulary foundation", () => {
  it("contains no two-letter curated answers", () => {
    expect(vocabulary.some((entry) => entry.length === 2)).toBe(false);
  });

  it("adds 48 unique six-letter curated entries", () => {
    const sixLetter = vocabulary.filter((entry) => entry.length === 6);
    expect(sixLetter).toHaveLength(48);
    expect(new Set(sixLetter.map((entry) => entry.normalized)).size).toBe(48);
    expect(sixLetter.every((entry) => /^[A-Z]{6}$/.test(entry.normalized))).toBe(true);
  });

  it("provides at least three six-letter entries for every register and difficulty", () => {
    const coverage = getSixLetterVocabularyCoverage();
    expect(coverage).toHaveLength(16);
    expect(coverage.every((row) => row.count >= 3)).toBe(true);
    expect(getSixLetterVocabularyCoverageGaps()).toEqual([]);
  });
});
