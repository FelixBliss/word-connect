import { describe, expect, it } from "vitest";
import { starterPuzzle } from "../../data/puzzles";
import { chooseComputerWord, getComputerCampaignLevel, type ComputerDifficulty } from "./computer";

// Deterministic pseudo-random source so every run of these tests sees the same sequence.
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const difficulties: ComputerDifficulty[] = ["easy", "medium", "hard"];

describe("chooseComputerWord", () => {
  it("returns null when every puzzle word is already claimed", () => {
    const all = [...starterPuzzle.requiredWords, ...starterPuzzle.bonusWords];
    expect(chooseComputerWord(starterPuzzle, "hard", all, seeded(1))).toBeNull();
  });

  it("never returns a word the player has already claimed", () => {
    const claimed = ["CARE", "RATE", "CART"];
    for (const difficulty of difficulties) {
      const random = seeded(42);
      for (let attempt = 0; attempt < 500; attempt++) {
        const word = chooseComputerWord(starterPuzzle, difficulty, claimed, random);
        if (word !== null) expect(claimed).not.toContain(word);
      }
    }
  });

  it("only ever plays words from this puzzle", () => {
    const allowed = new Set([...starterPuzzle.requiredWords, ...starterPuzzle.bonusWords]);
    const random = seeded(7);
    for (let attempt = 0; attempt < 500; attempt++) {
      const word = chooseComputerWord(starterPuzzle, "medium", [], random);
      if (word !== null) expect(allowed.has(word)).toBe(true);
    }
  });

  it("passes the turn when its miss roll succeeds", () => {
    // A roll of zero is always below every miss chance, so the computer misses.
    for (const difficulty of difficulties) {
      expect(chooseComputerWord(starterPuzzle, difficulty, [], () => 0)).toBeNull();
    }
  });

  it("prefers required answers over bonus words", () => {
    const random = seeded(2024);
    let required = 0;
    let total = 0;
    for (let attempt = 0; attempt < 2000; attempt++) {
      const word = chooseComputerWord(starterPuzzle, "hard", [], random);
      if (word === null) continue;
      total++;
      if (starterPuzzle.requiredWords.includes(word)) required++;
    }
    expect(total).toBeGreaterThan(0);
    expect(required / total).toBeGreaterThan(0.5);
  });

  it("varies its choices between games rather than repeating one fixed order", () => {
    const firsts = new Set<string>();
    for (let game = 1; game <= 30; game++) {
      const word = chooseComputerWord(starterPuzzle, "medium", [], seeded(game * 7919));
      if (word !== null) firsts.add(word);
    }
    expect(firsts.size).toBeGreaterThan(1);
  });
});

describe("getComputerCampaignLevel", () => {
  it("keeps Easy in Mercury, Medium in Venus, and Hard in Earth/Mars", () => {
    expect(getComputerCampaignLevel("easy", () => 0)).toBe(1);
    expect(getComputerCampaignLevel("easy", () => 0.999999)).toBe(20);
    expect(getComputerCampaignLevel("medium", () => 0)).toBe(21);
    expect(getComputerCampaignLevel("medium", () => 0.999999)).toBe(40);
    expect(getComputerCampaignLevel("hard", () => 0)).toBe(41);
    expect(getComputerCampaignLevel("hard", () => 0.999999)).toBe(80);
  });
});
