import { describe, expect, it } from "vitest";
import { createGame, submitTilePath, updateTilePath } from "./engine";
import { starterPuzzle } from "../data/puzzles";

const pathForPuzzle = (puzzle: typeof starterPuzzle, word: string) => [...word].map((letter) => {
  const index = puzzle.letters.indexOf(letter);
  return "tile-" + index;
});
const pathFor = (word: string) => pathForPuzzle(starterPuzzle, word);

describe("shared wheel puzzle engine", () => {
  it("records a required word and awards score once", () => {
    const initial = createGame(starterPuzzle);
    const { state, result } = submitTilePath(initial, pathFor("CARE"));
    expect(result.status).toBe("required");
    expect(state.foundRequired).toContain("CARE");
    expect(state.score).toBe(40);
  });

  it("does not complete until every required answer is found", () => {
    let state = createGame(starterPuzzle);
    for (const word of ["CARE", "RATE", "TEAR"]) state = submitTilePath(state, pathFor(word)).state;
    expect(state.completed).toBe(false);
    state = submitTilePath(state, pathFor("RACE")).state;
    expect(state.completed).toBe(true);
  });

  it("bonus words never complete the puzzle", () => {
    const { state, result } = submitTilePath(createGame(starterPuzzle), pathFor("CATER"));
    expect(result.status).toBe("bonus");
    expect(state.completed).toBe(false);
    expect(state.foundBonus).toContain("CATER");
  });

  it("awards each bonus word once and never lets it fill a required slot", () => {
    let state = createGame(starterPuzzle);
    const first = submitTilePath(state, pathFor("CATER"));
    expect(first.result.status).toBe("bonus");
    state = first.state;
    expect(state.foundBonus).toEqual(["CATER"]);
    expect(state.foundRequired).toEqual([]);
    expect(state.completed).toBe(false);
    const scoreAfterFirstDiscovery = state.score;
    const repeated = submitTilePath(state, pathFor("CATER"));
    expect(repeated.result.status).toBe("duplicate");
    expect(repeated.state.score).toBe(scoreAfterFirstDiscovery);
    expect(repeated.state.foundBonus).toEqual(["CATER"]);
    expect(repeated.state.foundRequired).toEqual([]);
    expect(repeated.state.completed).toBe(false);
  });

  it("does not count a required answer as a bonus discovery", () => {
    const { state, result } = submitTilePath(createGame(starterPuzzle), pathFor("CARE"));
    expect(result.status).toBe("required");
    expect(state.foundRequired).toEqual(["CARE"]);
    expect(state.foundBonus).toEqual([]);
  });

  it("accepts a dictionary word as a bonus even when it is not pre-generated", () => {
    const puzzle = { ...starterPuzzle, bonusWords: [] };
    const { state, result } = submitTilePath(createGame(puzzle), pathFor("ACT"));
    expect(result.status).toBe("bonus");
    expect(state.foundBonus).toContain("ACT");
    expect(state.score).toBe(15);
  });

  it("rejects a real six-letter word when the puzzle permits only three-to-five-letter answers", () => {
    const puzzle = {
      ...starterPuzzle,
      targetLength: undefined,
      allowedLengths: [3, 4, 5],
      letters: ["O", "R", "A", "N", "G", "E"],
      requiredWords: ["RANGE"],
      bonusWords: [],
    };
    const { result } = submitTilePath(createGame(puzzle), pathForPuzzle(puzzle, "ORANGE"));
    expect(result.status).toBe("not-found");
  });

  it("rejects a five-letter bonus when this puzzle permits only three- and four-letter words", () => {
    const puzzle = { ...starterPuzzle, allowedLengths: [3, 4] };
    const { result } = submitTilePath(createGame(puzzle), pathForPuzzle(puzzle, "CATER"));
    expect(result.status).toBe("not-found");
  });

  it("backs up when the player drags backwards through the path", () => {
    const path = ["tile-0", "tile-1", "tile-2"];
    const backedUp = updateTilePath(path, "tile-1");
    expect(backedUp).toEqual(["tile-0", "tile-1"]);
    expect(updateTilePath(backedUp, "tile-3")).toEqual(["tile-0", "tile-1", "tile-3"]);
  });

  it("rejects selecting one tile twice in a submission", () => {
    const initial = createGame(starterPuzzle);
    const { state, result } = submitTilePath(initial, ["tile-0", "tile-1", "tile-0"]);
    expect(result.status).toBe("invalid-path");
    expect(state).toBe(initial);
  });

  it("rejects duplicate discoveries without awarding score again", () => {
    let state = createGame(starterPuzzle);
    state = submitTilePath(state, pathFor("CARE")).state;
    const { state: unchanged, result } = submitTilePath(state, pathFor("CARE"));
    expect(result.status).toBe("duplicate");
    expect(unchanged.score).toBe(40);
  });
});
