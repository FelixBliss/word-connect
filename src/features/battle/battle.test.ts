import { describe, expect, it } from "vitest";
import { starterPuzzle } from "../../data/puzzles";
import { createCampaignPuzzle } from "../puzzle/generator";
import { classifyWord, submitTilePath, createGame } from "../../game/engine";
import { closeBattleTurn, createBattle, getBattleProgress, resolveBattle, submitBattleWord } from "./battle";
import { advanceComputerTurnSearch, createComputerTurnSearch, getComputerCampaignLevel, planComputerTurn } from "./computer";
import { packCode, unpackCode } from "../friend/link/code";
import { parseLinkMessage } from "../friend/link/protocol";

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
  it("alternates after one accepted answer from each side", () => {
    let state = createBattle(puzzle, 15);
    const playerAnswer = submitBattleWord(state, "player", "CARE", 100);
    expect(playerAnswer.submission.status).toBe("accepted");
    state = playerAnswer.state;
    expect(state.phase).toBe("computer-turn");
    const computerAnswer = submitBattleWord(state, "computer", "RATE", 100);
    expect(computerAnswer.submission.status).toBe("accepted");
    state = computerAnswer.state;
    expect(state.phase).toBe("player-turn");
    expect(state.sides.player.foundRequired).toEqual(["CARE"]);
    expect(state.sides.computer.foundRequired).toEqual(["RATE"]);
  });
  it("keeps both sides' answers visible in stable puzzle order across turn changes", () => {
    const orderedPuzzle = { ...puzzle, requiredWords: ["TEAR", "CARE", "RATE"] };
    let state = createBattle(orderedPuzzle, 10);
    state = submitBattleWord(state, "player", "CARE", 100).state;
    expect(getBattleProgress(state).foundRequired).toEqual(["CARE"]);
    state = submitBattleWord(state, "computer", "RATE", 100).state;
    expect(getBattleProgress(state).foundRequired).toEqual(["CARE", "RATE"]);
    expect(state.phase).toBe("player-turn");
    state = submitBattleWord(state, "player", "TEAR", 100).state;
    expect(getBattleProgress(state).foundRequired).toEqual(["TEAR", "CARE", "RATE"]);
  });
  it("continues alternating for multiple rounds until the required set is exhausted", () => {
    const multiRoundPuzzle = { ...puzzle, requiredWords: ["CARE", "RATE", "TEAR", "RACE"] };
    let state = createBattle(multiRoundPuzzle, 10);
    const turns = [
      ["player", "CARE"],
      ["computer", "RATE"],
      ["player", "TEAR"],
      ["computer", "RACE"],
    ] as const;
    for (const [side, word] of turns) {
      const result = submitBattleWord(state, side, word, 100);
      expect(result.submission.status).toBe("accepted");
      state = result.state;
    }
    expect(state.phase).toBe("finished");
    expect(state.sides.player.foundRequired).toEqual(["CARE", "TEAR"]);
    expect(state.sides.computer.foundRequired).toEqual(["RATE", "RACE"]);
  });
  it("rejects a word already claimed by the other side", () => {
    let state = submitBattleWord(createBattle(puzzle, 15), "player", "CARE", 100).state;
    const repeat = submitBattleWord(state, "computer", "CARE", 100);
    expect(repeat.submission).toEqual({ status: "rejected", reason: "duplicate" });
    expect(repeat.state.sides.computer.score).toBe(0);
    expect(repeat.state.phase).toBe("computer-turn");
  });
  it("passes a timed-out turn to the other side without ending the match", () => {
    let state = closeBattleTurn(createBattle(puzzle, 10));
    expect(state.phase).toBe("computer-turn");
    state = closeBattleTurn(state);
    expect(state.phase).toBe("player-turn");
    expect(state.outcome).toBeUndefined();
  });
  it("finishes only when every required answer has been claimed", () => {
    const smallPuzzle = { ...puzzle, requiredWords: ["CARE", "RATE"] };
    let state = submitBattleWord(createBattle(smallPuzzle, 10), "player", "CARE", 100).state;
    expect(state.phase).toBe("computer-turn");
    state = submitBattleWord(state, "computer", "RATE", 100).state;
    expect(state.phase).toBe("finished");
    expect(state.claimedRequired).toEqual(["CARE", "RATE"]);
    expect(state.outcome).toBe("draw");
    expect(submitBattleWord(state, "player", "TEAR", 1).submission).toEqual({ status: "rejected", reason: "finished" });
  });
  it("resolves ties and score differences", () => {
    expect(resolveBattle(40, 40)).toBe("draw");
    expect(resolveBattle(50, 40)).toBe("player");
    expect(resolveBattle(40, 50)).toBe("computer");
  });
  it("rejects words that cannot be formed or are not dictionary words", () => {
    expect(submitBattleWord(createBattle(puzzle, 15), "player", "ZZZZ", 1).submission).toEqual({ status: "rejected", reason: "not-found" });
  });
});

describe("campaign-wide computer opponent", () => {
  it.each([
    { difficulty: "easy", first: 1, last: 20 },
    { difficulty: "medium", first: 21, last: 40 },
    { difficulty: "hard", first: 41, last: 80 },
  ] as const)("selects only the $difficulty campaign chapter", ({ difficulty, first, last }) => {
    const levels = new Set<number>();
    for (let sample = 0; sample < 1000; sample++) levels.add(getComputerCampaignLevel(difficulty, () => sample / 1000));
    expect(Math.min(...levels)).toBe(first);
    expect(Math.max(...levels)).toBe(last);
    expect(levels.size).toBe(last - first + 1);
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
  it("excludes every answer already claimed by either side before spending search budget", () => {
    const unfiltered = createComputerTurnSearch(sixAnswerPuzzle, "hard", 15, 1234);
    expect(unfiltered.candidates).toContain("CARE");
    expect(unfiltered.candidates).toContain("RATE");
    const search = createComputerTurnSearch(sixAnswerPuzzle, "hard", 15, 1234, ["CARE", "RATE"]);
    expect(search.candidates).not.toContain("CARE");
    expect(search.candidates).not.toContain("RATE");
  });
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
  it("submits one computer answer through the shared battle scoring rules before handing back to the player", () => {
    const plan = planComputerTurn(puzzle, "medium", 15, 777);
    const state = closeBattleTurn(createBattle(puzzle, 15));
    const first = plan[0];
    const next = submitBattleWord(state, "computer", first.word, first.atMs);
    expect(next.submission.status).toBe("accepted");
    expect(next.state.phase).toBe("player-turn");
    expect([...next.state.sides.computer.foundRequired, ...next.state.sides.computer.foundBonus]).toContain(first.word);
  });
});


describe("Friend Link code and message validation", () => {
  it("round-trips offer and reply payloads through the copyable code format", async () => {
    for (const payload of [
      JSON.stringify({ k: "offer", sdp: "v=0\\r\\no=- test" }),
      JSON.stringify({ k: "reply", sdp: "answer" }),
    ]) {
      const code = await packCode(payload);
      expect(code[0]).toMatch(/[pz]/);
      expect(await unpackCode(code)).toBe(payload);
      expect(await unpackCode(code.slice(0, 5) + " \n " + code.slice(5))).toBe(payload);
    }
  });

  it("rejects empty, unknown and malformed copy codes", async () => {
    expect(await unpackCode("")).toBeNull();
    expect(await unpackCode("xnot-a-code")).toBeNull();
    expect(await unpackCode("z%%%")).toBeNull();
    expect(await unpackCode("p%%%")).toBeNull();
  });

  it("validates independent player turn settings in match messages", () => {
    const valid = {
      t: "match",
      puzzle: { ...puzzle, friendMode: true },
      turnSeconds: [10, 15],
      names: ["Ama", "Kojo"],
      requiredCount: 4,
    };
    expect(parseLinkMessage(valid)).toMatchObject({ t: "match", turnSeconds: [10, 15], names: ["Ama", "Kojo"] });
    expect(parseLinkMessage({ ...valid, requiredCount: 2 })).toBeNull();
    expect(parseLinkMessage({ ...valid, turnSeconds: [10, 30] })).toBeNull();
    expect(parseLinkMessage({ ...valid, names: ["A name that is much too long", "B"] })).toBeNull();
    expect(parseLinkMessage({ t: "word", word: "CARE", elapsedMs: -1 })).toBeNull();
    expect(parseLinkMessage({ t: "unknown" })).toBeNull();
  });
});
