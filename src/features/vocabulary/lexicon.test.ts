import { describe, expect, it } from "vitest";
import { analyzeShuffle, getDictionaryWordCount, isDictionaryWord } from "./lexicon";

describe("offline English dictionary", () => {
  it("contains at least 10,000 unique accepted source words", () => {
    expect(getDictionaryWordCount()).toBeGreaterThanOrEqual(10000);
  });

  it("normalizes dictionary lookups", () => {
    expect(isDictionaryWord("orange")).toBe(true);
    expect(isDictionaryWord(" ORANGE ")).toBe(true);
    expect(isDictionaryWord("notarealwordxyz")).toBe(false);
  });

  it("enumerates all formable words only at permitted lengths", () => {
    const result = analyzeShuffle(["O", "R", "A", "N", "G", "E"], [3, 4, 5]);
    expect(result.total).toBe(result.words.length);
    expect(result.words).toContain("RANGE");
    expect(result.words).not.toContain("ORANGE");
    expect(Object.keys(result.byLength).map(Number)).toEqual([3, 4, 5]);
    expect(result.words.every((word) => word.length >= 3 && word.length <= 5)).toBe(true);
  });

  it("respects repeated-letter multiplicity", () => {
    expect(analyzeShuffle(["B", "E"], [3]).words).not.toContain("BEE");
    expect(analyzeShuffle(["B", "E", "E"], [3]).words).toContain("BEE");
  });
});
