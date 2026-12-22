import { describe, expect, it } from "vitest";
import { ACTION_CREDIT_COST, changeCredits } from "./credits";
import { createInitialSave } from "../progression/save";

describe("gameplay credits", () => {
  it("charges exactly one credit for each paid action use", () => {
    expect(ACTION_CREDIT_COST).toBe(1);
  });

  it("never lets the persistent credit balance drop below zero", () => {
    const save = { ...createInitialSave(), credits: 3 };
    expect(changeCredits(save, -1).credits).toBe(2);
    expect(changeCredits(save, -9).credits).toBe(0);
    expect(changeCredits(save, 7).credits).toBe(10);
  });
});
