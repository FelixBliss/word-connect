import { describe, it } from "vitest";
import { createCampaignPuzzle } from "./generator";

describe("temporary campaign editorial audit", () => {
  it("prints all 80 generated required-answer sets and overlap metrics", () => {
    const puzzles = Array.from({ length: 80 }, (_, index) => createCampaignPuzzle(index + 1));
    const frequency = new Map<string, number>();
    for (const puzzle of puzzles) for (const word of puzzle.requiredWords) {
      frequency.set(word, (frequency.get(word) ?? 0) + 1);
    }
    const pairs = [];
    for (let i = 0; i < puzzles.length; i++) {
      for (let j = i + 1; j < puzzles.length; j++) {
        const a = new Set(puzzles[i].requiredWords);
        const shared = puzzles[j].requiredWords.filter((word) => a.has(word));
        if (shared.length) pairs.push({ levels: [i + 1, j + 1], shared });
      }
    }
    console.log("CAMPAIGN_EDITORIAL_AUDIT=" + JSON.stringify({
      levels: puzzles.map((puzzle, index) => ({
        level: index + 1,
        planet: ["Mercury", "Venus", "Earth", "Mars"][Math.floor(index / 20)],
        wheel: puzzle.letters.join(""),
        required: puzzle.requiredWords,
        bonusCount: puzzle.bonusWords.length,
      })),
      repeatedRequiredWords: [...frequency].filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1]),
      overlapPairs: pairs,
    }));
  });
});
