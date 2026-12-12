import { describe, expect, it } from "vitest";
import { starterPuzzle } from "../../data/puzzles";
import { createCampaignPuzzle } from "../puzzle/generator";
import { classifyWord, submitTilePath, createGame } from "../../game/engine";
import { closeBattleTurn, createBattle, resolveBattle, submitBattleWord } from "./battle";
import { advanceComputerTurnSearch, createComputerTurnSearch, getComputerCampaignLevel, planComputerTurn } from "./computer";

const puzzle = starterPuzzle;
const sixAnswerPuzzle = { ...starterPuzzle, requiredWords: ["CARE", "RATE", "TEAR", "RACE", "CART", "CATER"] };

describe("shared word classification", () => {
  it("matches submitTilePath for required, bonus, duplicate and unknown words", () => {
    const state = createGame(puzzle);
    const path = (word: string) => [...word].map((letter) => "tile-" + puzzle.letters.indexOf(letter));
    expect(submitTilePath(state, path("CARE")).result.status).toBe("required");
    expect(classifyWord(puzzle, "CARE", { required: [], bonus: [] }).status).toBe("required");
    expect(classifyWord(puzzle, "CARE", { required: ["CARE"], bonus: [] }).status).toBe("duplicate");
    expect(classifyWord(puzzle, "ZZZZ", { required: [], bonus: [] }).status).toBe("not-found");
  });
});

describe("Word Battle turn rules", () => {
  it("accepts campaign answer counts including odd counts, but requires at least two", () => {
    expect(() => createBattle({ ...puzzle, requiredWords: ["CARE", "RATE", "TEAR"] }, 15)).not.toThrow();
    expect(() => createBattle({ ...puzzle, requiredWords: ["CARE", "RATE"] }, 10)).not.toThrow();
    expect(() => createBattle({ ...puzzle, requiredWords: ["CARE"] }, 10)).toThrow();
  });
  it("starts with the player and rejects computer submissions during the player turn", () => {
    const state = createBattle(puzzle, 15);
    expect(state.phase).toBe("player-turn");
    expect(submitBattleWord(state, "computer", "CARE", 0).submission).toEqual({ status: "rejected", reason: "not-your-turn" });
  });
  it("accepts submissions strictly before the deadline and rejects at or after it", () => {
    const state = createBattle(puzzle, 10);
    expect(submitBattleWord(state, "player", "CARE", 9999).submission.status).toBe("accepted");
    expect(submitBattleWord(state, "player", "RATE", 10000).submission).toEqual({ status: "rejected", reason: "turn-closed" });
    expect(submitBattleWord(state, "player", "TEAR", 10500).submission).toEqual({ status: "rejected", reason: "turn-closed" });
  });
  it("supports 15-second turns with the same boundary rule", () => {
    const state = createBattle(puzzle, 15);
    expect(submitBattleWord(state, "player", "CARE", 14999).submission.status).toBe("accepted");
    expect(submitBattleWord(state, "player", "CARE", 15000).submission.status).toBe("rejected");
  });
  it("moves from player to computer only when the player turn is closed", () => {
    const afterPlayer = closeBattleTurn(createBattle(puzzle, 10));
    expect(afterPlayer.phase).toBe("computer-turn");
    expect(submitBattleWord(afterPlayer, "player", "RATE", 1).submission).toEqual({ status: "rejected", reason: "not-your-turn" });
    expect(submitBattleWord(afterPlayer, "computer", "RATE", 1).submission.status).toBe("accepted");
  });
  it("rejects everything after the match finishes", () => {
    const finished = closeBattleTurn(closeBattleTurn(createBattle(puzzle, 10)));
    expect(finished.phase).toBe("finished");
    expect(submitBattleWord(finished, "computer", "RATE", 1).submission).toEqual({ status: "rejected", reason: "finished" });
  });
  it("scores each side independently and allows overlapping words", () => {
    let state = submitBattleWord(createBattle(puzzle, 15), "player", "CARE", 100).state;
    state = closeBattleTurn(state);
    const computerTry = submitBattleWord(state, "computer", "CARE", 100);
    expect(computerTry.submission.status).toBe("accepted");
    expect(computerTry.state.sides.player.score).toBe(40);
    expect(computerTry.state.sides.computer.score).toBe(40);
  });
  it("treats a repeat within one side as a duplicate, not as a score", () => {
    const state = submitBattleWord(createBattle(puzzle, 15), "player", "CARE", 100).state;
    const repeat = submitBattleWord(state, "player", "CARE", 200);
    expect(repeat.submission).toEqual({ status: "rejected", reason: "duplicate" });
    expect(repeat.state.sides.player.score).toBe(40);
  });
  it("rejects words that cannot be formed or are not dictionary words", () => {
    expect(submitBattleWord(createBattle(puzzle, 15), "player", "ZZZZ", 1).submission).toEqual({ status: "rejected", reason: "not-found" });
  });
  it("resolves ties as a draw", () => {
    expect(resolveBattle(40, 40)).toBe("draw");
    expect(resolveBattle(50, 40)).toBe("player");
    expect(resolveBattle(40, 50)).toBe("computer");
  });
  it("finishes a no-answer turn for either side without changing the other side", () => {
    const state = closeBattleTurn(closeBattleTurn(createBattle(puzzle, 10)));
    expect(state.outcome).toBe("draw");
    expect(state.sides.player.foundRequired).toEqual([]);
  });
});

describe("campaign-wide computer opponent", () => {
  it.each(["easy", "medium", "hard"] as const)("can be matched against all 80 campaign levels at %s difficulty", (difficulty) => {
    const levels = new Set<number>();
    for (let sample = 0; sample < 1000; sample++) levels.add(getComputerCampaignLevel(difficulty, () => sample / 1000));
    expect(Math.min(...levels)).toBe(1); expect(Math.max(...levels)).toBe(80); expect(levels.size).toBe(80);
  });
  it("runs valid bounded opponent searches across all 80 campaign puzzles at every skill level", () => {
    const difficulties = ["easy", "medium", "hard"] as const;
    for (let level = 1; level <= 80; level++) {
      const campaignPuzzle = createCampaignPuzzle(level);
      for (const difficulty of difficulties) {
        const plan = planComputerTurn(campaignPuzzle, difficulty, 15, level * 1000 + difficulties.indexOf(difficulty));
        expect(plan.length, `level ${level} / ${difficulty} should find at least one candidate`).toBeGreaterThan(0);
        expect(plan.every((step) => ["required", "bonus"].includes(classifyWord(campaignPuzzle, step.word, { required: [], bonus: [] }).status))).toBe(true);
        expect(plan.every((step) => step.atMs >= 0 && step.atMs < 15000)).toBe(true);
      }
    }
  }, 30000);
  it("searches words accepted by the same required/bonus validator as the player", () => {
    const plan = planComputerTurn(puzzle, "hard", 15, 1234);
    expect(plan.length).toBeGreaterThan(0);
    expect(plan.every((step) => ["required", "bonus"].includes(classifyWord(puzzle, step.word, { required: [], bonus: [] }).status))).toBe(true);
  });
  it("searches incrementally and stays within its bounded work budget", () => {
    const search = createComputerTurnSearch(sixAnswerPuzzle, "medium", 15, 321);
    expect(advanceComputerTurnSearch(search, 1, 0)).toBe(false); expect(search.examined).toBe(1);
    expect(advanceComputerTurnSearch(search, 1, 0)).toBe(false); expect(search.examined).toBe(2);
    while (!advanceComputerTurnSearch(search, 1, 0)) { /* one candidate per slice */ }
    expect(search.searchCostMs).toBeLessThanOrEqual(search.profile.searchBudgetMs);
    expect(new Set(search.selectedWords).size).toBe(search.selectedWords.length);
  });
  it("increases average search depth with higher difficulty", () => {
    const average = (difficulty: "easy" | "medium" | "hard") => {
      let total = 0; for (let seed = 1; seed <= 120; seed++) total += planComputerTurn(sixAnswerPuzzle, difficulty, 15, seed).length;
      return total / 120;
    };
    const easy = average("easy"), medium = average("medium"), hard = average("hard");
    expect(medium).toBeGreaterThanOrEqual(easy); expect(hard).toBeGreaterThanOrEqual(medium);
  });
  it("uses unique, human-paced submissions within 10- and 15-second turns", () => {
    for (const difficulty of ["easy", "medium", "hard"] as const) for (const seconds of [10, 15] as const) {
      const plan = planComputerTurn(sixAnswerPuzzle, difficulty, seconds, 999);
      expect(new Set(plan.map((step) => step.word)).size).toBe(plan.length);
      expect(plan.every((step) => step.atMs >= 0 && step.atMs < seconds * 1000)).toBe(true);
      expect(plan.map((step) => step.atMs)).toEqual([...plan.map((step) => step.atMs)].sort((a,b)=>a-b));
    }
  });
  it("stops searching at the deadline", () => {
    const search = createComputerTurnSearch(sixAnswerPuzzle, "hard", 10, 555);
    expect(advanceComputerTurnSearch(search, 1, 10000)).toBe(true); expect(search.selectedWords).toEqual([]);
  });
  it("submits through the same battle scoring rules", () => {
    const plan = planComputerTurn(puzzle, "medium", 15, 777);
    let state = closeBattleTurn(createBattle(puzzle, 15));
    for (const step of plan) state = submitBattleWord(state, "computer", step.word, step.atMs).state;
    expect([...state.sides.computer.foundRequired, ...state.sides.computer.foundBonus].sort()).toEqual(plan.map((step) => step.word).sort());
  });
});
