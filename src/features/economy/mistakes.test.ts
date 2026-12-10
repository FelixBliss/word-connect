import { describe, expect, it } from "vitest";
import { isGameOver, mistakeAllowance } from "./mistakes";

describe("difficulty-based mistake allowance", () => {
  it.each([
    ["Beginner", 5],
    ["Intermediate", 4],
    ["Advanced", 3],
    ["Expert", 2],
  ] as const)("allows %i wrong submissions at %s difficulty", (difficulty, allowance) => {
    expect(mistakeAllowance(difficulty)).toBe(allowance);
    expect(isGameOver(difficulty, allowance - 1)).toBe(false);
    expect(isGameOver(difficulty, allowance)).toBe(true);
    expect(isGameOver(difficulty, allowance + 1)).toBe(true);
  });
});
