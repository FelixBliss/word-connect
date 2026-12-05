import { describe, expect, it } from "vitest";
import { createGame, submitTilePath } from "./engine";
import { starterPuzzle } from "../data/puzzles";

const pathFor = (word: string) => [...word].map((letter) => {
  const index = starterPuzzle.letters.indexOf(letter);
  return `tile-${index}`;
});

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