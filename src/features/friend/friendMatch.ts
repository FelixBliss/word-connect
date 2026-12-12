import type { PuzzleDefinition } from "../vocabulary/types";
import { classifyWord } from "../../game/engine";

/**
 * Play with Friend: two people share one device and one puzzle, taking turns.
 *
 * Rules (pure, no UI):
 * - Required words are shared: once either player finds one, nobody else can score it.
 * - A required word scores and passes the turn to the other player.
 * - A bonus word scores and keeps the turn, so the same player may keep searching.
 * - A turn that runs out of time passes the turn without scoring.
 * - The match ends when every required word is found. The higher score wins; equal scores are a draw.
 * - The required count is always even (2, 4 or 6), so neither player gets the first-move advantage
 *   on the last required word by parity.
 *
 * Timing: the caller passes elapsed milliseconds since the current turn started.
 */

export const FRIEND_TURN_OPTIONS = [10, 15] as const;
export type FriendTurnSeconds = (typeof FRIEND_TURN_OPTIONS)[number];
export const FRIEND_REQUIRED_OPTIONS = [2, 4, 6] as const;
export type FriendRequiredCount = (typeof FRIEND_REQUIRED_OPTIONS)[number];
export const DEFAULT_FRIEND_TURN_SECONDS: FriendTurnSeconds = 10;
export const DEFAULT_FRIEND_REQUIRED_COUNT: FriendRequiredCount = 4;

export type FriendPlayerIndex = 0 | 1;
export type FriendPhase = "handoff" | "turn" | "finished";
export type FriendOutcome = FriendPlayerIndex | "draw";

export type FriendPlayer = {
  name: string;
  score: number;
  foundRequired: string[];
  foundBonus: string[];
};

export type FriendTurnSettings = [FriendTurnSeconds, FriendTurnSeconds];

export type FriendMatch = {
  puzzle: PuzzleDefinition;
  /** Independent per-turn limits for Player 1 and Player 2. */
  turnSeconds: FriendTurnSettings;
  phase: FriendPhase;
  active: FriendPlayerIndex;
  players: [FriendPlayer, FriendPlayer];
  outcome?: FriendOutcome;
};

export type FriendSubmission =
  | { status: "accepted"; kind: "required" | "bonus"; score: number; passedTurn: boolean; matchFinished: boolean }
  | { status: "rejected"; reason: "not-your-turn" | "turn-closed" | "finished" | "duplicate" | "not-found" };

export function friendTurnMilliseconds(seconds: FriendTurnSeconds): number {
  return seconds * 1000;
}

export function isAllowedRequiredCount(count: number): count is FriendRequiredCount {
  return (FRIEND_REQUIRED_OPTIONS as readonly number[]).includes(count);
}

export function createFriendMatch(
  puzzle: PuzzleDefinition,
  turnSeconds: FriendTurnSettings | FriendTurnSeconds,
  names: [string, string] = ["Player 1", "Player 2"],
): FriendMatch {
  if (!isAllowedRequiredCount(puzzle.requiredWords.length)) {
    throw new Error("Play with Friend requires 2, 4 or 6 required words.");
  }
  const settings: FriendTurnSettings = typeof turnSeconds === "number" ? [turnSeconds, turnSeconds] : [...turnSeconds];
  if (settings.some((seconds) => !(FRIEND_TURN_OPTIONS as readonly number[]).includes(seconds))) {
    throw new Error("Each player must choose a supported turn length.");
  }
  const player = (name: string): FriendPlayer => ({ name, score: 0, foundRequired: [], foundBonus: [] });
  return {
    puzzle,
    turnSeconds: settings,
    phase: "handoff",
    active: 0,
    players: [player(names[0]), player(names[1])],
  };
}

/** Words already claimed by either player. Required and bonus words are shared pools. */
export function sharedFound(match: FriendMatch): { required: string[]; bonus: string[] } {
  return {
    required: match.players.flatMap((player) => player.foundRequired),
    bonus: match.players.flatMap((player) => player.foundBonus),
  };
}

/** The active player confirms the device has been handed over. The turn clock starts after this. */
export function beginFriendTurn(match: FriendMatch): FriendMatch {
  if (match.phase !== "handoff") return match;
  return { ...match, phase: "turn" };
}

function otherPlayer(index: FriendPlayerIndex): FriendPlayerIndex {
  return index === 0 ? 1 : 0;
}

function resolveOutcome(players: FriendMatch["players"]): FriendOutcome {
  if (players[0].score === players[1].score) return "draw";
  return players[0].score > players[1].score ? 0 : 1;
}

export function submitFriendWord(
  match: FriendMatch,
  word: string,
  elapsedMs: number,
): { match: FriendMatch; submission: FriendSubmission } {
  if (match.phase === "finished") return { match, submission: { status: "rejected", reason: "finished" } };
  if (match.phase !== "turn") return { match, submission: { status: "rejected", reason: "turn-closed" } };
  if (elapsedMs < 0 || elapsedMs >= friendTurnMilliseconds(match.turnSeconds[match.active])) {
    return { match, submission: { status: "rejected", reason: "turn-closed" } };
  }

  const classification = classifyWord(match.puzzle, word, sharedFound(match));
  if (classification.status === "duplicate") return { match, submission: { status: "rejected", reason: "duplicate" } };
  if (classification.status === "not-found") return { match, submission: { status: "rejected", reason: "not-found" } };

  const isRequired = classification.status === "required";
  const players = match.players.map((player, index) => {
    if (index !== match.active) return player;
    return isRequired
      ? { ...player, score: player.score + classification.score, foundRequired: [...player.foundRequired, word] }
      : { ...player, score: player.score + classification.score, foundBonus: [...player.foundBonus, word] };
  }) as FriendMatch["players"];

  const requiredFound = players[0].foundRequired.length + players[1].foundRequired.length;
  const matchFinished = requiredFound === match.puzzle.requiredWords.length;
  const passedTurn = isRequired && !matchFinished;

  const next: FriendMatch = matchFinished
    ? { ...match, players, phase: "finished", outcome: resolveOutcome(players) }
    : passedTurn
      ? { ...match, players, phase: "handoff", active: otherPlayer(match.active) }
      : { ...match, players };

  return {
    match: next,
    submission: { status: "accepted", kind: isRequired ? "required" : "bonus", score: classification.score, passedTurn, matchFinished },
  };
}

/** Call when the active player's clock reaches zero. Passes the turn without scoring. */
export function closeFriendTurn(match: FriendMatch): FriendMatch {
  if (match.phase !== "turn") return match;
  return { ...match, phase: "handoff", active: otherPlayer(match.active) };
}

/** Starts a new match with the same puzzle and settings. Used for rematches after a draw or a finished match. */
export function rematchFriend(match: FriendMatch): FriendMatch {
  return createFriendMatch(match.puzzle, match.turnSeconds, [match.players[0].name, match.players[1].name]);
}
