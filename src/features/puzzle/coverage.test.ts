import { describe, expect, it } from "vitest";
import { createPuzzle, validatePuzzle } from "./generator";
import { getVocabularyCoverage } from "../vocabulary/coverage";

describe("puzzle generation coverage", () => {
  it("generates valid shared-wheel puzzles for every category with enough curated words", () => {
    const ready = getVocabularyCoverage().filter((row) => row.readyForDefaultPuzzle);
    expect(ready).toHaveLength(48);
    for (const row of ready) {
      for (const seed of [1, 17, 2026]) {
        const puzzle = createPuzzle({
          targetLength: row.length,
          register: row.register,
          difficulty: row.difficulty,
          seed,
        });
        expect(validatePuzzle(puzzle), `${row.register}/${row.difficulty}/${row.length}, seed ${seed}`).toEqual([]);
      }
    }
  });

  it("generates mixed-length campaign puzzles across every register and difficulty", () => {
    const registers = ["General", "Medical", "School", "Market"] as const;
    const difficulties = ["Beginner", "Intermediate", "Advanced", "Expert"] as const;
    for (const register of registers) {
      for (const difficulty of difficulties) {
        const puzzle = createPuzzle({
          register,
          difficulty,
          seed: 20261206 + registers.indexOf(register) * 101 + difficulties.indexOf(difficulty) * 17,
          requiredCount: 3,
        });
        expect(new Set(puzzle.requiredWords.map((word) => word.length)).size,
          `${register}/${difficulty} should contain mixed answer lengths`).toBeGreaterThan(1);
        expect(validatePuzzle(puzzle), `${register}/${difficulty}`).toEqual([]);
      }
    }
  });

  it("does not leave any supported setup combination without a valid puzzle", () => {
    const gaps = getVocabularyCoverage().filter((row) => !row.readyForDefaultPuzzle);
    expect(gaps).toEqual([]);
  });
});
