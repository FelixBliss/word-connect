import { describe, expect, it } from "vitest";
import { vocabulary } from "./catalog";
import { buildVocabularyIndex, findEligibleWord, isEligible, normalizeWord } from "./normalize";

describe("vocabulary foundation", () => {
  const index = buildVocabularyIndex(vocabulary);

  it("normalizes user input consistently", () => {
    expect(normalizeWord("  care ")).toBe("CARE");
    expect(normalizeWord("café")).toBe("CAFÉ");
  });

  it("validates curated records and builds a unique lookup index", () => {
    expect(index.size).toBe(vocabulary.length);
    expect(index.get("VEIN")?.registers).toContain("Medical");
  });

  it("filters by length, register and difficulty together", () => {
    const entry = vocabulary.find((word) => word.spelling === "DOSE")!;
    expect(isEligible(entry, { length: 4, register: "Medical", difficulty: "Intermediate" })).toBe(true);
    expect(isEligible(entry, { length: 4, register: "General", difficulty: "Intermediate" })).toBe(false);
    expect(isEligible(entry, { length: 3, register: "Medical", difficulty: "Intermediate" })).toBe(false);
  });

  it("only returns eligible words from lookup", () => {
    expect(findEligibleWord("dose", index, { register: "Medical" })?.spelling).toBe("DOSE");
    expect(findEligibleWord("dose", index, { register: "Market" })).toBeUndefined();
  });
});
