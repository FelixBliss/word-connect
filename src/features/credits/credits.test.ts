import { describe, expect, it } from "vitest";
import { changeCredits, HINT_COST, hintsAvailable, wordCredits, wrongPenalty } from "./credits";
import { createInitialSave } from "../progression/save";

describe("credits", () => {
  it("values words by their points", () => {
    expect(wordCredits("ANT", "required")).toBe(30);
    expect(wordCredits("ANTS", "bonus")).toBe(20);
    expect(wrongPenalty("ANTS")).toBe(20);
  });

  it("never drops below zero", () => {
    const save = { ...createInitialSave(), credits: 3 };
    expect(changeCredits(save, -HINT_COST).credits).toBe(0);
    expect(changeCredits(save, 7).credits).toBe(10);
  });

  it("counts hints from the balance", () => {
    expect(hintsAvailable(4)).toBe(0);
    expect(hintsAvailable(12)).toBe(2);
  });
});
