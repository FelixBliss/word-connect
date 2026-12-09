import type { PuzzleDefinition } from "../vocabulary/types";
import { getDictionaryWordsByLength, getAllowedPuzzleLengths } from "../vocabulary/lexicon";
import { classifyWord } from "../../game/engine";
import { turnMilliseconds, type BattleTurnSeconds } from "./battle";

/**
 * Computer opponent for Word Battle.
 *
 * FairPlay: search receives only the puzzle, difficulty and turn duration. It
 * never receives player discoveries or player events. Search is advanced in
 * bounded batches so the browser can render between batches.
 */

export type ComputerDifficulty = "easy" | "medium" | "hard";

export type ComputerProfile = {
  label: string;
  /** Maximum dictionary candidates examined during this turn. */
  examineLimit: number;
  /** Easy searches short words first; Medium/Hard prioritize required answers. */
  order: "short-first" | "required-first";
  /** Pause between submissions, in ms. */
  thinkMs: readonly [number, number];
  /** Pause before the first submission, in ms. */
  openingMs: readonly [number, number];
};

export const COMPUTER_PROFILES: Record<ComputerDifficulty, ComputerProfile> = {
  easy: { label: "Easy", examineLimit: 60, order: "short-first", thinkMs: [1600, 3200], openingMs: [1200, 2200] },
  medium: { label: "Medium", examineLimit: 300, order: "required-first", thinkMs: [1100, 2400], openingMs: [900, 1800] },
  hard: { label: "Hard", examineLimit: 1500, order: "required-first", thinkMs: [700, 1600], openingMs: [600, 1200] },
};

export const COMPUTER_SEARCH_BATCH_SIZE = 100;

export type PlannedSubmission = { word: string; atMs: number };

type CandidateCursor = {
  words: readonly string[];
  index: number;
  step: number;
  visited: number;
};

export type ComputerTurnSearch = {
  puzzle: PuzzleDefinition;
  difficulty: ComputerDifficulty;
  turnSeconds: BattleTurnSeconds;
  profile: ComputerProfile;
  groups: CandidateCursor[];
  groupIndex: number;
  examined: number;
  found: string[];
  seen: Set<string>;
  done: boolean;
  random: () => number;
};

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

function gcd(a: number, b: number): number {
  while (b !== 0) [a, b] = [b, a % b];
  return a;
}

/** Walk a dictionary bucket in a deterministic permutation without copying/shuffling it. */
function makeCursor(words: readonly string[], random: () => number): CandidateCursor {
  if (words.length < 2) return { words, index: 0, step: 1, visited: 0 };
  const start = Math.floor(random() * words.length);
  let step = 1 + Math.floor(random() * (words.length - 1));
  while (gcd(step, words.length) !== 1) step = step === words.length - 1 ? 1 : step + 1;
  return { words, index: start, step, visited: 0 };
}

function nextCandidate(cursor: CandidateCursor): string | undefined {
  if (cursor.visited >= cursor.words.length) return undefined;
  const word = cursor.words[cursor.index];
  cursor.index = (cursor.index + cursor.step) % cursor.words.length;
  cursor.visited++;
  return word;
}

export function createComputerTurnSearch(
  puzzle: PuzzleDefinition,
  difficulty: ComputerDifficulty,
  turnSeconds: BattleTurnSeconds,
): ComputerTurnSearch {
  const profile = COMPUTER_PROFILES[difficulty];
  const random = mulberry32((puzzle.seed ^ 0x9e3779b9 ^ turnSeconds) >>> 0);
  const lengths = getAllowedPuzzleLengths(puzzle);
  const groups: CandidateCursor[] = [];

  if (profile.order === "required-first") {
    groups.push(makeCursor(seededShuffle([...puzzle.requiredWords], random), random));
    for (const length of [...lengths].sort((a, b) => b - a)) {
      groups.push(makeCursor(getDictionaryWordsByLength(length), random));
    }
  } else {
    // Easy still gets a fair chance to score required answers, but prioritizes
    // shorter required words before scanning short-to-long bonus candidates.
    groups.push(makeCursor([...puzzle.requiredWords].sort((a, b) => a.length - b.length), random));
    for (const length of [...lengths].sort((a, b) => a - b)) {
      groups.push(makeCursor(getDictionaryWordsByLength(length), random));
    }
  }

  return {
    puzzle, difficulty, turnSeconds, profile, groups,
    groupIndex: 0, examined: 0, found: [], seen: new Set(), done: false, random,
  };
}

/**
 * Examine at most maxCandidates this slice. The caller should yield to the
 * browser between slices and pass elapsed monotonic time to enforce the turn deadline.
 * Returns true when the search is complete or its time/budget is exhausted.
 */
export function advanceComputerTurnSearch(
  search: ComputerTurnSearch,
  maxCandidates: number,
  elapsedMs: number,
): boolean {
  if (search.done) return true;
  if (elapsedMs >= turnMilliseconds(search.turnSeconds) || search.examined >= search.profile.examineLimit) {
    search.done = true;
    return true;
  }

  let processed = 0;
  while (processed < Math.max(1, Math.floor(maxCandidates))) {
    if (search.examined >= search.profile.examineLimit) {
      search.done = true;
      break;
    }
    let cursor = search.groups[search.groupIndex];
    while (cursor && cursor.visited >= cursor.words.length) {
      search.groupIndex++;
      cursor = search.groups[search.groupIndex];
    }
    if (!cursor) {
      search.done = true;
      break;
    }

    const word = nextCandidate(cursor);
    if (word === undefined) continue;
    processed++;
    search.examined++;
    if (search.seen.has(word)) continue;
    search.seen.add(word);
    const classification = classifyWord(search.puzzle, word, { required: [], bonus: [] });
    if (classification.status === "required" || classification.status === "bonus") {
      search.found.push(word);
    }
  }

  return search.done;
}

/** Convert discovered words into plausible, deadline-safe submission timestamps. */
export function createComputerTurnPlan(search: ComputerTurnSearch, elapsedMs: number): PlannedSubmission[] {
  const plan: PlannedSubmission[] = [];
  const turnMs = turnMilliseconds(search.turnSeconds);
  let clock = Math.max(0, elapsedMs) + between(search.random, search.profile.openingMs);
  for (const word of search.found) {
    if (clock >= turnMs) break;
    plan.push({ word, atMs: clock });
    clock += between(search.random, search.profile.thinkMs);
  }
  return plan;
}

/** Synchronous helper retained for deterministic unit tests and non-UI callers. */
export function planComputerTurn(
  puzzle: PuzzleDefinition,
  difficulty: ComputerDifficulty,
  turnSeconds: BattleTurnSeconds,
): PlannedSubmission[] {
  const search = createComputerTurnSearch(puzzle, difficulty, turnSeconds);
  advanceComputerTurnSearch(search, search.profile.examineLimit, 0);
  return createComputerTurnPlan(search, 0);
}
