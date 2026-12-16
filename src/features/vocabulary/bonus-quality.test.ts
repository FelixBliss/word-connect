import { describe, expect, it } from "vitest";
import definitionsSource from "./definitions.json?raw";
import { commonWords } from "./common-words";
import { vocabulary } from "./catalog";
import { analyzeShuffle, dictionaryWords, isDictionaryWord, isRejectedWord, playableWords } from "./lexicon";
import { normalizeWord } from "./normalize";
import { createCampaignPuzzle } from "../puzzle/generator";

const definitions = JSON.parse(definitionsSource) as Record<string, string[]>;
const curated = new Set(vocabulary.map((entry) => normalizeWord(entry.spelling)));
const hasMeaning = (word: string) => curated.has(word) || (definitions[word.toLowerCase()]?.length ?? 0) > 0;

describe("bonus words exclude abbreviations and acronyms", () => {
  it("does not accept well-known abbreviations as words", () => {
    for (const word of ["CEO", "TBA", "TBD", "ASAP", "CFO", "FAQ", "USB", "PDF", "DVD", "GPS", "RSVP", "DIY"]) {
      expect(isDictionaryWord(word), word).toBe(false);
    }
  });

  it("still accepts ordinary words, plurals and verb forms", () => {
    for (const word of ["RANGE", "ORANGE", "RATS", "RUNNING", "TAPPED", "THE", "WAS"]) {
      expect(isDictionaryWord(word), word).toBe(true);
    }
  });

  it("gives every playable word a meaning", () => {
    const missing = playableWords.filter((word) => !hasMeaning(word) && !commonWords.has(word));
    expect(missing.slice(0, 20)).toEqual([]);
  });

  it("gives common answers a meaning too", () => {
    const missing = [...commonWords].filter((word) => dictionaryWords.includes(word) && !hasMeaning(word));
    expect(missing).toEqual([]);
  });

  it("reports rejected lexicon entries", () => {
    expect(playableWords.length).toBeLessThanOrEqual(dictionaryWords.length);
    for (const word of dictionaryWords.filter((entry) => isRejectedWord(entry)).slice(0, 50)) {
      expect(isDictionaryWord(word)).toBe(false);
    }
  });

  it("every bonus word on every campaign wheel is playable and has a meaning", () => {
    for (let level = 1; level <= 80; level += 1) {
      const puzzle = createCampaignPuzzle(level);
      const bonus = analyzeShuffle(puzzle.letters, puzzle.allowedLengths).words;
      const bad = bonus.filter((word) => !isDictionaryWord(word) || !hasMeaning(word));
      expect(bad, "level " + level).toEqual([]);
    }
  }, 15_000);
});
