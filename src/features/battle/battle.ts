import type { PuzzleDefinition } from "../vocabulary/types";
import { classifyWord, type WordClassification } from "../../game/engine";

/**
 * Word Battle: turn-based player vs computer on the same puzzle.
 * Pure rules only. Timing is supplied by the caller as elapsed milliseconds
 * since the start of the current turn, so the rules are deterministic and testable.
 */

export type BattleSide = "player" | "computer";
export type BattleTurnSeconds = 10 | 15;
export type BattlePhase = "player-turn" | "computer-turn" | "finished";
export type BattleOutcome = "player" | "computer" | "draw";

export const BATTLE_TURN_OPTIONS: readonly BattleTurnSeconds[] = [15, 10];

export type SideProgress = {
  foundRequired: string[];
  foundBonus: string[];
  score: number;
};

export type BattleState = {
  puzzle: PuzzleDefinition;
  turnSeconds: BattleTurnSeconds;
  phase: BattlePhase;
  sides: Record<BattleSide, SideProgress>;
  claimedRequired: string[];
  claimedBonus: string[];
  outcome?: BattleOutcome;
};

export type BattleSubmission =
  | { status: "accepted"; classification: WordClassification }
  | { status: "rejected"; reason: "not-your-turn" | "turn-closed" | "finished" | "duplicate" | "not-found" };

export function turnMilliseconds(seconds: BattleTurnSeconds): number {
  return seconds * 1000;
}

export function createBattle(puzzle: PuzzleDefinition, turnSeconds: BattleTurnSeconds): BattleState {
  if (!Number.isInteger(puzzle.requiredWords.length) || puzzle.requiredWords.length < 2) {
    throw new Error("Word Battle requires at least two required answers.");
  }
  const empty = (): SideProgress => ({ foundRequired: [], foundBonus: [], score: 0 });
  return {
    puzzle,
    turnSeconds,
    phase: "player-turn",
    sides: { player: empty(), computer: empty() },
    claimedRequired: [],
    claimedBonus: [],
  };
}

/**
 * Submit a normalized word for `side` at `elapsedMs` into that side's turn.
 * Late submissions (at or after the deadline) are rejected, never clamped.
 */
export function submitBattleWord(
  state: BattleState,
  side: BattleSide,
  word: string,
  elapsedMs: number,
): { state: BattleState; submission: BattleSubmission } {
  if (state.phase === "finished") return { state, submission: { status: "rejected", reason: "finished" } };
  if (state.phase !== `${side}-turn`) return { state, submission: { status: "rejected", reason: "not-your-turn" } };
  if (elapsedMs < 0 || elapsedMs >= turnMilliseconds(state.turnSeconds)) {
    return { state, submission: { status: "rejected", reason: "turn-closed" } };
  }

  const progress = state.sides[side];
  const classification = classifyWord(state.puzzle, word, { required: state.claimedRequired, bonus: state.claimedBonus });

  if (classification.status === "duplicate") return { state, submission: { status: "rejected", reason: "duplicate" } };
  if (classification.status === "not-found") return { state, submission: { status: "rejected", reason: "not-found" } };

  const nextProgress: SideProgress = classification.status === "required"
    ? { ...progress, foundRequired: [...progress.foundRequired, word], score: progress.score + classification.score }
    : { ...progress, foundBonus: [...progress.foundBonus, word], score: progress.score + classification.score };
  const claimedRequired = classification.status === "required" ? [...state.claimedRequired, word] : state.claimedRequired;
  const claimedBonus = classification.status === "bonus" ? [...state.claimedBonus, word] : state.claimedBonus;
  const sides = { ...state.sides, [side]: nextProgress };
  const complete = claimedRequired.length === state.puzzle.requiredWords.length;

  return {
    state: {
      ...state,
      sides,
      claimedRequired,
      claimedBonus,
      phase: complete ? "finished" : side === "player" ? "computer-turn" : "player-turn",
      ...(complete ? { outcome: resolveBattle(sides.player.score, sides.computer.score) } : {}),
    },
    submission: { status: "accepted", classification },
  };
}

/**
 * A timeout passes control to the other side. Accepted answers also pass the
 * turn immediately; the match ends only after every required answer is claimed.
 */
export function closeBattleTurn(state: BattleState): BattleState {
  if (state.phase === "player-turn") return { ...state, phase: "computer-turn" };
  if (state.phase === "computer-turn") return { ...state, phase: "player-turn" };
  return state;
}

/** Return every answer claimed by either side in stable puzzle order. */
export function getBattleProgress(state: BattleState): SideProgress {
  const requiredSet = new Set([...state.sides.player.foundRequired, ...state.sides.computer.foundRequired]);
  const bonusSet = new Set([...state.sides.player.foundBonus, ...state.sides.computer.foundBonus]);
  return {
    foundRequired: state.puzzle.requiredWords.filter((word) => requiredSet.has(word)),
    foundBonus: [...bonusSet].sort((a, b) => a.localeCompare(b)),
    score: state.sides.player.score + state.sides.computer.score,
  };
}

export function resolveBattle(playerScore: number, computerScore: number): BattleOutcome {
  if (playerScore === computerScore) return "draw";
  return playerScore > computerScore ? "player" : "computer";
}
