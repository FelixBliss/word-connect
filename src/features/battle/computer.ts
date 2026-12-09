import type { PuzzleDefinition } from "../vocabulary/types";
import { dictionaryWords, getAllowedPuzzleLengths } from "../vocabulary/lexicon";
import { classifyWord } from "../../game/engine";
import { turnMilliseconds, type BattleTurnSeconds } from "./battle";

/**
 * Computer opponent for Word Battle.
 *
 * FairPlay: the planner receives only the puzzle and the chosen difficulty and
 * turn length. It never sees the player's words, events or turn state. Every
 * word it plans is checked with the same `classifyWord` the player's words use.
 * Difficulty changes search budget, candidate order and decision pace only.
 */

export type ComputerDifficulty = "easy" | "medium" | "hard";

export type ComputerProfile = {
  label: string;
  /** Maximum number of dictionary candidates the search may examine this turn. */
  examineLimit: number;
  /** "short-first": shortest candidates first. "required-first": required words, then longest. */
  order: "short-first" | "required-first";
  /** Pause before each submission, in ms, drawn from this inclusive range. */
  thinkMs: readonly [number, number];
  /** Pause before the first submission, in ms. */
  openingMs: readonly [number, number];
};

// Starting values. Calibrate from measured win rates and playtests before release.
export const COMPUTER_PROFILES: Record<ComputerDifficulty, ComputerProfile> = {
  easy: { label: "Easy", examineLimit: 60, order: "short-first", thinkMs: [1600, 3200], openingMs: [1200, 2200] },
  medium: { label: "Medium", examineLimit: 300, order: "required-first", thinkMs: [1100, 2400], openingMs: [900, 1800] },
  hard: { label: "Hard", examineLimit: 1500, order: "required-first", thinkMs: [700, 1600], openingMs: [600, 1200] },
};

export type PlannedSubmission = { word: string; atMs: number };

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function between(random: () => number, [min, max]: readonly [number, number]): number {
  return Math.round(min + random() * (max - min));
}

function seededShuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function orderCandidates(puzzle: PuzzleDefinition, profile: ComputerProfile, random: () => number): string[] {
  const allowed = new Set(getAllowedPuzzleLengths(puzzle));
  const required = [...puzzle.requiredWords];
  const dictionary = dictionaryWords.filter((word) => allowed.has(word.length) && !puzzle.requiredWords.includes(word));
  // Length filter first keeps the per-turn scan cheap; classifyWord decides eligibility.

  if (profile.order === "short-first") {
    const byLength = new Map<number, string[]>();
    // Required words are candidates too; they are only ordered by length here.
    for (const word of seededShuffle([...required, ...dictionary], random)) {
      const bucket = byLength.get(word.length) ?? [];
      bucket.push(word);
      byLength.set(word.length, bucket);
    }
    return [...byLength.keys()].sort((a, b) => a - b).flatMap((length) => byLength.get(length) ?? []);
  }

  const longestFirst = seededShuffle(dictionary, random).sort((a, b) => b.length - a.length);
  return [...seededShuffle(required, random), ...longestFirst];
}

/**
 * Plan the computer's whole turn up front: which words it will submit and when.
 * Submissions at or after the turn length are dropped, so nothing is planned past the deadline.
 */
export function planComputerTurn(
  puzzle: PuzzleDefinition,
  difficulty: ComputerDifficulty,
  turnSeconds: BattleTurnSeconds,
): PlannedSubmission[] {
  const profile = COMPUTER_PROFILES[difficulty];
  const random = mulberry32((puzzle.seed ^ 0x9e3779b9 ^ turnSeconds) >>> 0);
  const turnMs = turnMilliseconds(turnSeconds);

  const found: string[] = [];
  const seen = new Set<string>();
  let examined = 0;
  for (const word of orderCandidates(puzzle, profile, random)) {
    if (examined >= profile.examineLimit) break;
    examined++;
    if (seen.has(word)) continue;
    const classification = classifyWord(puzzle, word, { required: [], bonus: [] });
    if (classification.status === "required" || classification.status === "bonus") {
      found.push(word);
      seen.add(word);
    }
  }

  const plan: PlannedSubmission[] = [];
  let clock = between(random, profile.openingMs);
  for (const word of found) {
    if (clock >= turnMs) break;
    plan.push({ word, atMs: clock });
    clock += between(random, profile.thinkMs);
  }
  return plan;
}
