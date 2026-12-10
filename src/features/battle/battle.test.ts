import { describe, expect, it } from "vitest";
import { starterPuzzle } from "../../data/puzzles";
import { createCampaignPuzzle } from "../puzzle/generator";
import { classifyWord, submitTilePath, createGame } from "../../game/engine";
import { closeBattleTurn, createBattle, resolveBattle, submitBattleWord } from "./battle";
import { COMPUTER_PROFILES, getComputerCampaignLevel, planComputerTurn } from "./computer";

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

describe("campaign-backed computer opponent", () => {
  it.each([["easy", 1, 20], ["medium", 21, 40], ["hard", 41, 80]] as const)(
    "selects %s puzzles only from its assigned planet range", (difficulty, first, last) => {
      for (const value of [0, 0.25, 0.5, 0.999]) {
        const level = getComputerCampaignLevel(difficulty, () => value);
        expect(level).toBeGreaterThanOrEqual(first);
        expect(level).toBeLessThanOrEqual(last);
      }
    },
  );
  it("uses only required answers from the chosen campaign puzzle", () => {
    const plan = planComputerTurn(puzzle, "hard", 15, 1234);
    expect(plan.length).toBeGreaterThan(0);
    expect(plan.every((step) => puzzle.requiredWords.includes(step.word))).toBe(true);
    expect(plan.every((step) => !puzzle.bonusWords.includes(step.word))).toBe(true);
  });
  it("keeps the opponent's answer count below the full puzzle answer count", () => {
    for (const difficulty of ["easy", "medium", "hard"] as const) {
      const plan = planComputerTurn(sixAnswerPuzzle, difficulty, 15, 321);
      const maximum = Math.max(1, Math.floor(sixAnswerPuzzle.requiredWords.length * COMPUTER_PROFILES[difficulty].answerAccuracy));
      expect(plan.length).toBeGreaterThanOrEqual(1);
      expect(plan.length).toBeLessThanOrEqual(maximum);
      expect(plan.length).toBeLessThan(sixAnswerPuzzle.requiredWords.length);
    }
  });
  it("uses human-paced, unique submissions within both turn lengths", () => {
    for (const difficulty of ["easy", "medium", "hard"] as const) {
      for (const seconds of [10, 15] as const) {
        const plan = planComputerTurn(sixAnswerPuzzle, difficulty, seconds, 999);
        expect(new Set(plan.map((step) => step.word)).size).toBe(plan.length);
        expect(plan.every((step) => step.atMs >= 0 && step.atMs < seconds * 1000)).toBe(true);
        expect(plan.map((step) => step.atMs)).toEqual([...plan.map((step) => step.atMs)].sort((a, b) => a - b));
      }
      expect(planComputerTurn(sixAnswerPuzzle, difficulty, 15, 999).length).toBeGreaterThan(0);
    }
  });
  it("keeps computer wins below 20% across its actual planetary question pools", () => {
    const observed: string[] = [];
    for (const difficulty of ["easy", "medium", "hard"] as const) {
      const [first, last] = COMPUTER_PROFILES[difficulty].campaignRange;
      let computerWins = 0;
      let matches = 0;
      for (let level = first; level <= last; level++) {
        const campaignPuzzle = createCampaignPuzzle(level);
        for (let sample = 1; sample <= 100; sample++) {
          const matchSeed = level * 1000 + sample;
          const plan = planComputerTurn(campaignPuzzle, difficulty, 15, matchSeed);
          const computerScore = plan.reduce((score, step) => score + step.word.length * 10, 0);
          let state = (matchSeed ^ 0x6d2b79f5) >>> 0;
          const random = () => {
            state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
            return state / 0x100000000;
          };
          const playerScore = campaignPuzzle.requiredWords.reduce((score, word) => score + (random() < 0.5 ? word.length * 10 : 0), 0);
          if (computerScore > playerScore) computerWins++;
          matches++;
        }
      }
      const winRate = computerWins / matches;
      observed.push(`${difficulty}: ${(winRate * 100).toFixed(1)}%`);
      expect(winRate, difficulty).toBeLessThan(0.2);
    }
    console.info("Computer win rates vs 50%-completion benchmark across all 80 campaign questions: " + observed.join(", "));
  }, 20000);

  it("sometimes misses every answer instead of always revealing at least one", () => {
    expect(planComputerTurn(sixAnswerPuzzle, "easy", 15, 777)).toEqual([]);
  });
  it("feeds its submissions through the same battle scoring rules", () => {
    const plan = planComputerTurn(puzzle, "medium", 15, 777);
    let state = closeBattleTurn(createBattle(puzzle, 15));
    for (const step of plan) state = submitBattleWord(state, "computer", step.word, step.atMs).state;
    expect(state.sides.computer.foundRequired).toEqual(plan.map((step) => step.word));
    expect(state.sides.computer.foundBonus).toEqual([]);
  });
});
