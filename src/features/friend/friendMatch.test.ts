import { describe, expect, it } from "vitest";
import { starterPuzzle } from "../../data/puzzles";
import {
  beginFriendTurn, closeFriendTurn, createFriendMatch, friendTurnMilliseconds, rematchFriend, sharedFound, submitFriendWord,
} from "./friendMatch";

const puzzle = starterPuzzle; // four required words: CARE, RATE, TEAR, RACE
const ready = (seconds: 10 | 15 = 10) => beginFriendTurn(createFriendMatch(puzzle, seconds));

describe("Play with Friend setup", () => {
  it("accepts only 2, 4 or 6 required words", () => {
    expect(() => createFriendMatch({ ...puzzle, requiredWords: ["CARE", "RATE", "TEAR"] }, 10)).toThrow();
    expect(() => createFriendMatch({ ...puzzle, requiredWords: ["CARE", "RATE"] }, 10)).not.toThrow();
    expect(() => createFriendMatch({ ...puzzle, requiredWords: ["CARE", "RATE", "TEAR", "RACE", "CART", "ACRE"] }, 10)).not.toThrow();
    expect(() => createFriendMatch({ ...puzzle, requiredWords: ["CARE", "RATE", "TEAR", "RACE", "CART"] }, 10)).toThrow();
  });

  it("stores independent turn lengths for both players and preserves them on rematch", () => {
    const match = createFriendMatch(puzzle, [10, 15]);
    expect(match.turnSeconds).toEqual([10, 15]);
    expect(rematchFriend(match).turnSeconds).toEqual([10, 15]);
  });

  it("starts with player 1 at a handoff, and the clock does not run until it is confirmed", () => {
    const match = createFriendMatch(puzzle, 10);
    expect(match.phase).toBe("handoff");
    expect(match.active).toBe(0);
    expect(submitFriendWord(match, "CARE", 100).submission).toEqual({ status: "rejected", reason: "turn-closed" });
    expect(beginFriendTurn(match).phase).toBe("turn");
  });
});

describe("turn passing", () => {
  it("a required word scores for the active player and passes the turn", () => {
    const { match, submission } = submitFriendWord(ready(), "CARE", 500);
    expect(submission).toMatchObject({ status: "accepted", kind: "required", passedTurn: true, matchFinished: false });
    expect(match.players[0].score).toBe(40);
    expect(match.players[0].foundRequired).toEqual(["CARE"]);
    expect(match.active).toBe(1);
    expect(match.phase).toBe("handoff");
  });

  it("the next player must confirm the handoff before scoring", () => {
    const { match } = submitFriendWord(ready(), "CARE", 500);
    expect(submitFriendWord(match, "RATE", 100).submission).toEqual({ status: "rejected", reason: "turn-closed" });
    const next = submitFriendWord(beginFriendTurn(match), "RATE", 100);
    expect(next.submission).toMatchObject({ status: "accepted", passedTurn: true });
    expect(next.match.players[1].score).toBe(40);
    expect(next.match.active).toBe(0);
  });

  it("a bonus word scores and keeps the turn", () => {
    const { match, submission } = submitFriendWord(ready(), "ACE", 500);
    if (submission.status !== "accepted") throw new Error("expected ACE to be accepted by the starter lexicon");
    expect(submission).toMatchObject({ kind: "bonus", passedTurn: false });
    expect(match.active).toBe(0);
    expect(match.phase).toBe("turn");
  });

  it("a timed-out turn passes without scoring and uses the next player's own limit", () => {
    const configured = beginFriendTurn(createFriendMatch(puzzle, [10, 15]));
    expect(friendTurnMilliseconds(configured.turnSeconds[configured.active])).toBe(10000);
    const after = closeFriendTurn(configured);
    const nextTurn = beginFriendTurn(after);
    expect(friendTurnMilliseconds(nextTurn.turnSeconds[nextTurn.active])).toBe(15000);
    expect(after.active).toBe(1);
    expect(after.phase).toBe("handoff");
    expect(after.players.map((player) => player.score)).toEqual([0, 0]);
  });
});

describe("shared submissions", () => {
  it("a word claimed by one player cannot be scored again by the other", () => {
    const { match } = submitFriendWord(ready(), "CARE", 500);
    const again = submitFriendWord(beginFriendTurn(match), "CARE", 500);
    expect(again.submission).toEqual({ status: "rejected", reason: "duplicate" });
    expect(again.match.players[1].score).toBe(0);
  });

  it("shared pools include both players' words", () => {
    let match = ready();
    match = submitFriendWord(match, "CARE", 100).match;
    match = submitFriendWord(beginFriendTurn(match), "RATE", 100).match;
    expect(sharedFound(match).required.sort()).toEqual(["CARE", "RATE"]);
  });

  it("rejects words that cannot be formed", () => {
    expect(submitFriendWord(ready(), "ZZZZ", 100).submission).toEqual({ status: "rejected", reason: "not-found" });
  });

  it("enforces each active player's own deadline", () => {
    const playerOne = beginFriendTurn(createFriendMatch(puzzle, [10, 15]));
    const afterPlayerOne = submitFriendWord(playerOne, "CARE", 9999).match;
    const playerTwo = beginFriendTurn(afterPlayerOne);
    expect(submitFriendWord(playerTwo, "RATE", 14999).submission.status).toBe("accepted");
    expect(submitFriendWord(playerTwo, "RATE", 15000).submission).toEqual({ status: "rejected", reason: "turn-closed" });
  });

  it("rejects submissions at or after the deadline", () => {
    expect(submitFriendWord(ready(10), "CARE", 9999).submission.status).toBe("accepted");
    expect(submitFriendWord(ready(10), "CARE", 10000).submission).toEqual({ status: "rejected", reason: "turn-closed" });
    expect(submitFriendWord(ready(15), "CARE", 15000).submission).toEqual({ status: "rejected", reason: "turn-closed" });
  });
});

describe("ending the match", () => {
  it("alternates required words, so with four required each player gets two", () => {
    let match = ready();
    for (const word of ["CARE", "RATE", "TEAR", "RACE"]) {
      match = submitFriendWord(match, word, 100).match;
      if (match.phase !== "finished") match = beginFriendTurn(match);
    }
    expect(match.phase).toBe("finished");
    expect(match.players.map((player) => player.foundRequired.length)).toEqual([2, 2]);
  });

  it("the match ends on the last required word mid-turn, even if time remains", () => {
    let match = ready();
    match = submitFriendWord(match, "CARE", 100).match;
    match = beginFriendTurn(match);
    match = submitFriendWord(match, "RATE", 100).match;
    match = beginFriendTurn(match);
    match = submitFriendWord(match, "TEAR", 100).match;
    match = beginFriendTurn(match);
    const last = submitFriendWord(match, "RACE", 100);
    expect(last.submission).toMatchObject({ status: "accepted", matchFinished: true });
    expect(last.match.phase).toBe("finished");
  });

  it("the higher score wins", () => {
    let match = ready();
    match = submitFriendWord(match, "ACE", 100).match; // bonus keeps turn for player 1
    match = submitFriendWord(match, "CARE", 100).match;
    match = beginFriendTurn(match);
    match = submitFriendWord(match, "RATE", 100).match;
    match = beginFriendTurn(match);
    match = submitFriendWord(match, "TEAR", 100).match;
    match = beginFriendTurn(match);
    match = submitFriendWord(match, "RACE", 100).match;
    expect(match.phase).toBe("finished");
    expect(match.players[0].score).toBeGreaterThan(match.players[1].score);
    expect(match.outcome).toBe(0);
  });

  it("equal scores end in a draw, and a rematch keeps names and settings", () => {
    let match = ready();
    for (const word of ["CARE", "RATE", "TEAR", "RACE"]) {
      match = submitFriendWord(match, word, 100).match;
      if (match.phase !== "finished") match = beginFriendTurn(match);
    }
    expect(match.outcome).toBe("draw");
    const again = rematchFriend(match);
    expect(again.phase).toBe("handoff");
    expect(again.players.map((player) => player.score)).toEqual([0, 0]);
    expect(again.turnSeconds).toEqual(match.turnSeconds);
  });

  it("nothing changes after the match is finished", () => {
    let match = ready();
    for (const word of ["CARE", "RATE", "TEAR", "RACE"]) {
      match = submitFriendWord(match, word, 100).match;
      if (match.phase !== "finished") match = beginFriendTurn(match);
    }
    expect(submitFriendWord(match, "ACE", 100).submission).toEqual({ status: "rejected", reason: "finished" });
    expect(closeFriendTurn(match)).toBe(match);
  });
});
