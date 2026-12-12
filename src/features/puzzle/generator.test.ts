import { describe, expect, it } from "vitest";
import { createCampaignPuzzle, createPuzzle, getPuzzleShuffleAnalysis, isWordBuildable, validatePuzzle } from "./generator";
import { buildCrosswordLayout } from "../board/crossword";

import { isDictionaryWord } from "../vocabulary/lexicon";
import { commonWords } from "../vocabulary/common-words";
import { levelSpec } from "../modes/levels";

describe("shared-wheel puzzle generation", () => {
  it("keeps the editorial common-word list inside the accepted offline dictionary", () => {
    expect([...commonWords].filter((word) => !isDictionaryWord(word))).toEqual([]);
  });

  it("creates a reproducible puzzle for the same seed and filters", () => {
    const options = { targetLength: 3 as const, register: "General" as const, difficulty: "Beginner" as const, seed: 2718 };
    expect(createPuzzle(options)).toEqual(createPuzzle(options));
  });
  it("creates fixed-length custom puzzles with eligible, buildable required words", () => {
    const puzzle = createPuzzle({ targetLength: 4, register: "Medical", difficulty: "Beginner", seed: 42 });
    expect(puzzle.requiredWords.length).toBeGreaterThanOrEqual(2);
    expect(puzzle.requiredWords.every((word) => word.length === 4)).toBe(true);
    expect(puzzle.requiredWords.every((word) => isWordBuildable(word, puzzle.letters))).toBe(true);
    expect(validatePuzzle(puzzle)).toEqual([]);
  });
  it("creates mixed-length required answers when no fixed target length is selected", () => {
    const puzzle = createPuzzle({ register: "General", difficulty: "Beginner", seed: 20261206, requiredCount: 5 });
    expect(puzzle.targetLength).toBeUndefined();
    expect(puzzle.requiredWords).toHaveLength(5);
    expect(new Set(puzzle.requiredWords.map((word) => word.length)).size).toBeGreaterThan(1);
    expect(puzzle.requiredWords.every((word) => isWordBuildable(word, puzzle.letters))).toBe(true);
    expect(buildCrosswordLayout(puzzle.requiredWords)).not.toBeNull();
    expect(validatePuzzle(puzzle)).toEqual([]);
  });
  it("honours solo required-answer counts from three through seven", () => {
    for (const requiredCount of [3, 4, 5, 6, 7]) {
      const puzzle = createPuzzle({ targetLength: 3, register: "General", difficulty: "Beginner", seed: 12 + requiredCount, requiredCount });
      expect(puzzle.requiredWords).toHaveLength(requiredCount);
      expect(validatePuzzle(puzzle)).toEqual([]);
    }
  });
  it("keeps the two-answer minimum exclusive to explicitly tagged Friend puzzles", () => {
    const ordinaryTwo = createPuzzle({ register: "General", difficulty: "Beginner", seed: 42, requiredCount: 2 });
    expect(ordinaryTwo.requiredWords).toHaveLength(3);
    expect(ordinaryTwo.friendMode).toBeUndefined();
    expect(validatePuzzle({ ...ordinaryTwo, requiredWords: ordinaryTwo.requiredWords.slice(0, 2) })).toContain("A puzzle needs at least three required answers.");
  });

  it("builds Play with Friend matches with 2, 4 and 6 required answers", () => {
    for (const requiredCount of [2, 4, 6]) {
      const puzzle = createPuzzle({ register: "General", difficulty: "Beginner", seed: 40 + requiredCount, requiredCount, friendMode: true });
      expect(puzzle.requiredWords).toHaveLength(requiredCount);
      expect(validatePuzzle(puzzle)).toEqual([]);
    }
  });
  it.each([
    { wheelSize: 3 as const, allowedLengths: [3] },
    { wheelSize: 4 as const, allowedLengths: [3, 4] },
    { wheelSize: 5 as const, allowedLengths: [3, 4, 5] },
    { wheelSize: 6 as const, allowedLengths: [3, 4, 5, 6] },
  ])("builds a $wheelSize-tile campaign wheel and restricts required and bonus lengths", ({ wheelSize, allowedLengths }) => {
    const puzzle = createPuzzle({
      wheelSize,
      allowedLengths,
      register: "General",
      difficulty: "Beginner",
      seed: 20261208 + wheelSize,
    });
    expect(puzzle.wheelSize).toBe(wheelSize);
    expect(puzzle.letters).toHaveLength(wheelSize);
    expect(puzzle.requiredWords.length).toBeGreaterThanOrEqual(2);
    expect(puzzle.requiredWords.every((word) => allowedLengths.includes(word.length))).toBe(true);
    expect(puzzle.bonusWords.every((word) => allowedLengths.includes(word.length))).toBe(true);
    expect(validatePuzzle(puzzle)).toEqual([]);
  });

  it("uses four-tile wheels for Mercury's final six levels while keeping all answers three letters", () => {
    for (const level of [15, 16, 17, 18, 19, 20]) {
      const spec = levelSpec(level);
      const puzzle = createCampaignPuzzle(level);
      expect(spec).toMatchObject({ wheelSize: 4, allowedLengths: [3], requiredCount: 4 });
      expect(puzzle.letters).toHaveLength(4);
      expect(puzzle.requiredWords).toHaveLength(4);
      expect(puzzle.requiredWords.every((word) => word.length === 3)).toBe(true);
      expect(validatePuzzle(puzzle)).toEqual([]);
    }
  }, 15000);

  it("generates valid campaign puzzles at every chapter boundary and QA checkpoint", () => {
    for (const level of [1, 2, 20, 21, 24, 40, 41, 42, 60, 61, 62, 80]) {
      const chapter = Math.floor((level - 1) / 20);
      const wheelSize = (chapter + 3) as 3 | 4 | 5 | 6;
      const allowedLengths = Array.from({ length: wheelSize - 2 }, (_, index) => index + 3);
      const puzzle = createPuzzle({
        wheelSize,
        allowedLengths,
        register: "General",
        difficulty: (["Beginner", "Intermediate", "Advanced", "Expert"] as const)[chapter],
        seed: (level * 104729 + 20261206) >>> 0,
      });
      expect(puzzle.letters).toHaveLength(wheelSize);
      expect(puzzle.requiredWords.length).toBeGreaterThanOrEqual(2);
      expect(validatePuzzle(puzzle)).toEqual([]);
    }
  });


  it("builds 80 reproducible, unique campaign questions with no repeated answer sets", () => {
    const puzzles = Array.from({ length: 80 }, (_, index) => createCampaignPuzzle(index + 1));
    expect(puzzles.map((puzzle) => puzzle.campaignLevel)).toEqual(Array.from({ length: 80 }, (_, index) => index + 1));
    expect(new Set(puzzles.map((puzzle) => [...puzzle.letters].sort().join(""))).size).toBe(80);
    expect(new Set(puzzles.map((puzzle) => [...puzzle.requiredWords].sort().join("|"))).size).toBe(80);
    const wordFrequency = new Map<string, number>();
    for (const puzzle of puzzles) {
      for (const word of puzzle.requiredWords) wordFrequency.set(word, (wordFrequency.get(word) ?? 0) + 1);
    }
    expect(Math.max(...wordFrequency.values())).toBeLessThanOrEqual(3);
    for (let first = 0; first < puzzles.length; first++) {
      for (let second = first + 1; second < puzzles.length; second++) {
        const firstWords = new Set(puzzles[first].requiredWords);
        const shared = puzzles[second].requiredWords.filter((word) => firstWords.has(word));
        expect(shared.length, `levels ${first + 1} and ${second + 1} share too many required answers`).toBeLessThanOrEqual(2);
      }
    }
    for (const puzzle of puzzles) {
      expect(new Set(puzzle.letters).size).toBe(puzzle.letters.length);
      expect([...puzzle.requiredWords, ...puzzle.bonusWords].every((word) => isWordBuildable(word, puzzle.letters))).toBe(true);
      expect(validatePuzzle(puzzle)).toEqual([]);
    }
    expect(puzzles).toEqual(Array.from({ length: 80 }, (_, index) => createCampaignPuzzle(index + 1)));
  }, 20000);

  it("assigns a different letter multiset to every level in each 20-level chapter", () => {
    for (const chapterStart of [1, 21, 41, 61]) {
      const puzzles = Array.from({ length: 20 }, (_, index) => createCampaignPuzzle(chapterStart + index));
      expect(new Set(puzzles.map((puzzle) => [...puzzle.letters].sort().join(""))).size).toBe(20);
      puzzles.forEach((puzzle, index) => {
        const spec = levelSpec(chapterStart + index);
        expect(puzzle.letters).toHaveLength(spec.wheelSize);
        expect(puzzle.requiredWords).toHaveLength(spec.requiredCount);
        expect(puzzle.requiredWords.every((word) => spec.allowedLengths.includes(word.length))).toBe(true);
      });
    }
  });

  it("keeps common formable words required instead of demoting them to bonuses", () => {
    const puzzle = createPuzzle({
      wheelSize: 3,
      allowedLengths: [3],
      register: "General",
      difficulty: "Beginner",
      seed: 20261208,
    });
    expect(puzzle.bonusWords.every((word) => !puzzle.requiredWords.includes(word))).toBe(true);
    expect(puzzle.bonusWords.every((word) => word.length === 3)).toBe(true);
  });

  it("never allows duplicate wheel letters or words that need a repeated letter", () => {
    expect(isWordBuildable("BEE", ["B", "E"])).toBe(false);
    expect(isWordBuildable("BEE", ["B", "E", "E"])).toBe(false);
    expect(isWordBuildable("BED", ["B", "E", "D"])).toBe(true);
    const puzzle = createPuzzle({ targetLength: 3, register: "General", difficulty: "Beginner", seed: 2718 });
    expect(validatePuzzle({ ...puzzle, letters: ["B", "E", "E"] })).toContain(
      "Every wheel letter must be unique; duplicate letter tiles are not allowed.",
    );
  });
  it("keeps every required and bonus answer buildable from a unique-letter wheel", () => {
    const solo = createPuzzle({ targetLength: 3, register: "General", difficulty: "Beginner", seed: 271828, requiredCount: 3 });
    expect(new Set(solo.letters).size).toBe(solo.letters.length);
    expect([...solo.requiredWords, ...solo.bonusWords].every((word) => isWordBuildable(word, solo.letters))).toBe(true);
  });
  it("keeps bonus words optional, complete, buildable and within permitted lengths", () => {
    const puzzle = createPuzzle({ targetLength: 3, register: "General", difficulty: "Beginner", seed: 7 });
    expect(puzzle.bonusWords.every((word) => isWordBuildable(word, puzzle.letters))).toBe(true);
    expect(puzzle.bonusWords.every((word) => [3, 4, 5].includes(word.length))).toBe(true);
    const analysis = getPuzzleShuffleAnalysis(puzzle);
    expect(analysis.total).toBe(puzzle.requiredWords.length + puzzle.bonusWords.length);
    expect(puzzle.bonusWords).toEqual(analysis.words.filter((word) => !puzzle.requiredWords.includes(word)));
    expect(puzzle.bonusWords.some((word) => !puzzle.requiredWords.includes(word))).toBe(true);
  });
  it("can narrow a puzzle to three- and four-letter bonus answers", () => {
    const puzzle = createPuzzle({ targetLength: 4, allowedLengths: [3, 4], register: "General", difficulty: "Beginner", seed: 91 });
    expect(puzzle.allowedLengths).toEqual([3, 4]);
    expect(puzzle.bonusWords.every((word) => word.length === 3 || word.length === 4)).toBe(true);
    expect(validatePuzzle(puzzle)).toEqual([]);
  });
});
