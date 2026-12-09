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
export const DEFAULT_BATTLE_REQUIRED_COUNT = 4;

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
  outcome?: BattleOutcome;
};

export type BattleSubmission =
  | { status: "accepted"; classification: WordClassification }
  | { status: "rejected"; reason: "not-your-turn" | "turn-closed" | "finished" | "duplicate" | "not-found" };

export function turnMilliseconds(seconds: BattleTurnSeconds): number {
  return seconds * 1000;
}

export function isEvenRequiredCount(count: number): boolean {
  return Number.isInteger(count) && count >= 2 && count % 2 === 0;
}

export function createBattle(puzzle: PuzzleDefinition, turnSeconds: BattleTurnSeconds): BattleState {
  if (!isEvenRequiredCount(puzzle.requiredWords.length)) {
    throw new Error("Word Battle requires an even number of required words.");
  }
  const empty = (): SideProgress => ({ foundRequired: [], foundBonus: [], score: 0 });
  return {
    puzzle,
    turnSeconds,
    phase: "player-turn",
    sides: { player: empty(), computer: empty() },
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
  const classification = classifyWord(state.puzzle, word, { required: progress.foundRequired, bonus: progress.foundBonus });

  if (classification.status === "duplicate") return { state, submission: { status: "rejected", reason: "duplicate" } };
  if (classification.status === "not-found") return { state, submission: { status: "rejected", reason: "not-found" } };

  const nextProgress: SideProgress = classification.status === "required"
    ? { ...progress, foundRequired: [...progress.foundRequired, word], score: progress.score + classification.score }
    : { ...progress, foundBonus: [...progress.foundBonus, word], score: progress.score + classification.score };

  return {
    state: { ...state, sides: { ...state.sides, [side]: nextProgress } },
    submission: { status: "accepted", classification },
  };
}

/**
 * Close the current turn (call at its deadline, or when the side ends early).
 * Player closes into the computer turn; computer closes into the finished match.
 */
export function closeBattleTurn(state: BattleState): BattleState {
  if (state.phase === "player-turn") return { ...state, phase: "computer-turn" };
  if (state.phase === "computer-turn") {
    return { ...state, phase: "finished", outcome: resolveBattle(state.sides.player.score, state.sides.computer.score) };
  }
  return state;
}

export function resolveBattle(playerScore: number, computerScore: number): BattleOutcome {
  if (playerScore === computerScore) return "draw";
  return playerScore > computerScore ? "player" : "computer";
}
