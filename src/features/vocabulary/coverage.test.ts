import { describe, expect, it } from "vitest";
import { getSixLetterVocabularyCoverage, getVocabularyCoverage, getVocabularyCoverageGaps, getVocabularyLengthCounts } from "./coverage";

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


describe("six-letter vocabulary foundation", () => {
  it("provides at least three curated six-letter entries in every register and difficulty", () => {
    const coverage = getSixLetterVocabularyCoverage();
    expect(coverage).toHaveLength(4 * 4);
    expect(coverage.every((row) => row.readyForSixLetterCampaign && row.count >= 3)).toBe(true);
  });

  it("contains curated six-letter words and no two-letter curated entries", () => {
    const counts = getVocabularyLengthCounts();
    expect(counts[6]).toBeGreaterThanOrEqual(48);
    expect(counts[2]).toBe(0);
  });

  it("keeps the existing three-to-five-letter coverage audit unchanged", () => {
    expect(getVocabularyCoverage()).toHaveLength(48);
    expect(getVocabularyCoverageGaps()).toEqual([]);
  });
});
