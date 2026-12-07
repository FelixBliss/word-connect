import { describe, expect, it } from "vitest";
import { createPuzzle, getPuzzleShuffleAnalysis, isWordBuildable, validatePuzzle } from "./generator";
import { buildCrosswordLayout } from "../board/crossword";

describe("shared-wheel puzzle generation", () => {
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
  it("respects repeated-letter tile multiplicity", () => {
    expect(isWordBuildable("BEE", ["B", "E"])).toBe(false);
    expect(isWordBuildable("BEE", ["B", "E", "E"])).toBe(true);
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
