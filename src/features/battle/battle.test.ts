import { describe, expect, it } from "vitest";
import { starterPuzzle } from "../../data/puzzles";
import { classifyWord, submitTilePath, createGame } from "../../game/engine";
import { closeBattleTurn, createBattle, resolveBattle, submitBattleWord } from "./battle";
import { advanceComputerTurnSearch, COMPUTER_PROFILES, createComputerTurnPlan, createComputerTurnSearch, planComputerTurn } from "./computer";

const puzzle = starterPuzzle;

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
  it("requires an even required-word count", () => {
    expect(() => createBattle({ ...puzzle, requiredWords: ["CARE", "RATE", "TEAR"] }, 15)).toThrow();
    expect(() => createBattle(puzzle, 10)).not.toThrow();
  });

  it("starts with the player and rejects computer submissions during the player turn", () => {
    const state = createBattle(puzzle, 15);
    expect(state.phase).toBe("player-turn");
    const { submission } = submitBattleWord(state, "computer", "CARE", 0);
    expect(submission).toEqual({ status: "rejected", reason: "not-your-turn" });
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
    const state = createBattle(puzzle, 10);
    const afterPlayer = closeBattleTurn(state);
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
    let state = createBattle(puzzle, 15);
    state = submitBattleWord(state, "player", "CARE", 100).state;
    state = closeBattleTurn(state);
    const computerTry = submitBattleWord(state, "computer", "CARE", 100);
    expect(computerTry.submission.status).toBe("accepted");
    expect(computerTry.state.sides.player.score).toBe(40);
    expect(computerTry.state.sides.computer.score).toBe(40);
  });

  it("treats a repeat within one side as a duplicate, not as a score", () => {
    let state = createBattle(puzzle, 15);
    state = submitBattleWord(state, "player", "CARE", 100).state;
    const repeat = submitBattleWord(state, "player", "CARE", 200);
    expect(repeat.submission).toEqual({ status: "rejected", reason: "duplicate" });
    expect(repeat.state.sides.player.score).toBe(40);
  });

  it("rejects words that cannot be formed or are not dictionary words", () => {
    const state = createBattle(puzzle, 15);
    expect(submitBattleWord(state, "player", "ZZZZ", 1).submission).toEqual({ status: "rejected", reason: "not-found" });
  });

  it("resolves ties as a draw", () => {
    expect(resolveBattle(40, 40)).toBe("draw");
    expect(resolveBattle(50, 40)).toBe("player");
    expect(resolveBattle(40, 50)).toBe("computer");
  });

  it("finishes a no-answer turn for either side without changing the other side", () => {
    let state = closeBattleTurn(createBattle(puzzle, 10));
    state = closeBattleTurn(state);
    expect(state.outcome).toBe("draw");
    expect(state.sides.player.foundRequired).toEqual([]);
  });
});

describe("computer opponent planning", () => {
  const difficulties = ["easy", "medium", "hard"] as const;

  for (const difficulty of difficulties) {
    for (const seconds of [10, 15] as const) {
      it(`${difficulty} ${seconds}s plans only valid words inside the turn`, () => {
        const plan = planComputerTurn(puzzle, difficulty, seconds);
        const seen = new Set<string>();
        for (const step of plan) {
          expect(step.atMs).toBeGreaterThanOrEqual(0);
          expect(step.atMs).toBeLessThan(seconds * 1000);
          expect(seen.has(step.word)).toBe(false);
          seen.add(step.word);
          const status = classifyWord(puzzle, step.word, { required: [], bonus: [] }).status;
          expect(status === "required" || status === "bonus").toBe(true);
        }
        const times = plan.map((step) => step.atMs);
        expect([...times].sort((a, b) => a - b)).toEqual(times);
      });
    }

    it(`${difficulty} plans are deterministic for the same puzzle`, () => {
      expect(planComputerTurn(puzzle, difficulty, 15)).toEqual(planComputerTurn(puzzle, difficulty, 15));
    });
  }

  it("Hard searches more candidates than Medium, and Medium more than Easy", () => {
    expect(COMPUTER_PROFILES.hard.examineLimit).toBeGreaterThan(COMPUTER_PROFILES.medium.examineLimit);
    expect(COMPUTER_PROFILES.medium.examineLimit).toBeGreaterThan(COMPUTER_PROFILES.easy.examineLimit);
  });

  it("advances computer search in bounded slices and produces the same plan", () => {
    const search = createComputerTurnSearch(puzzle, "medium", 15);
    let slices = 0;
    while (!advanceComputerTurnSearch(search, 7, slices * 2)) slices++;
    expect(slices).toBeGreaterThan(1);
    expect(search.examined).toBeLessThanOrEqual(COMPUTER_PROFILES.medium.examineLimit);
    expect(createComputerTurnPlan(search, 0)).toEqual(planComputerTurn(puzzle, "medium", 15));
  });

  it("stops incremental search at the turn deadline", () => {
    const search = createComputerTurnSearch(puzzle, "hard", 10);
    expect(advanceComputerTurnSearch(search, 10, 10000)).toBe(true);
    expect(search.done).toBe(true);
    expect(search.examined).toBe(0);
    expect(createComputerTurnPlan(search, 10000)).toEqual([]);
  });

  it("the computer plan can be fed through the same battle rules as the player", () => {
    const plan = planComputerTurn(puzzle, "hard", 15);
    let state = closeBattleTurn(createBattle(puzzle, 15));
    for (const step of plan) {
      state = submitBattleWord(state, "computer", step.word, step.atMs).state;
    }
    expect(state.sides.computer.foundRequired.length + state.sides.computer.foundBonus.length).toBe(plan.length);
  });
});
