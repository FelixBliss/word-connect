import type { PuzzleDefinition } from "../vocabulary/types";
import { turnMilliseconds, type BattleTurnSeconds } from "./battle";

export type ComputerDifficulty = "easy" | "medium" | "hard";

export type ComputerProfile = {
  label: string;
  /** Probability of noticing an individual answer; capped to keep the opponent fair. */
  answerAccuracy: number;
  /** Campaign chapter pool used to choose the match question. */
  campaignRange: readonly [number, number];
  openingMs: readonly [number, number];
  thinkMs: readonly [number, number];
};

export const COMPUTER_PROFILES: Record<ComputerDifficulty, ComputerProfile> = {
  easy: {
    label: "Easy",
    answerAccuracy: 0.25,
    campaignRange: [1, 20],
    openingMs: [1900, 2900],
    thinkMs: [2300, 3400],
  },
  medium: {
    label: "Medium",
    answerAccuracy: 0.35,
    campaignRange: [21, 40],
    openingMs: [1550, 2450],
    thinkMs: [1900, 2900],
  },
  hard: {
    label: "Hard",
    answerAccuracy: 0.45,
    campaignRange: [41, 80],
    openingMs: [1250, 2100],
    thinkMs: [1550, 2450],
  },
};

export type PlannedSubmission = { word: string; atMs: number };

export type ComputerTurnSearch = {
  puzzle: PuzzleDefinition;
  difficulty: ComputerDifficulty;
  turnSeconds: BattleTurnSeconds;
  profile: ComputerProfile;
  matchSeed: number;
  examined: number;
  selectedWords: string[];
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

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Easy draws only from Mercury, Medium from Venus, Hard from Earth or Mars. */
export function getComputerCampaignLevel(
  difficulty: ComputerDifficulty,
  random: () => number = Math.random,
): number {
  const [first, last] = COMPUTER_PROFILES[difficulty].campaignRange;
  return first + Math.min(last - first, Math.floor(Math.max(0, Math.min(0.999999999, random())) * (last - first + 1)));
}

export function createComputerTurnSearch(
  puzzle: PuzzleDefinition,
  difficulty: ComputerDifficulty,
  turnSeconds: BattleTurnSeconds,
  matchSeed = puzzle.seed,
): ComputerTurnSearch {
  return {
    puzzle,
    difficulty,
    turnSeconds,
    profile: COMPUTER_PROFILES[difficulty],
    matchSeed: matchSeed >>> 0,
    examined: 0,
    selectedWords: [],
    done: false,
    random: mulberry32((puzzle.seed ^ matchSeed ^ (difficulty === "easy" ? 0x13579bdf : difficulty === "medium" ? 0x2468ace0 : 0x5f3759df) ^ turnSeconds) >>> 0),
  };
}

/**
 * The opponent works only from the selected campaign puzzle's answer list.
 * It never scans a dictionary or sees the player's discoveries. Search is tiny
 * (at most six curated answers), bounded, and independent of player behaviour.
 */
export function advanceComputerTurnSearch(
  search: ComputerTurnSearch,
  _maxCandidates: number,
  elapsedMs: number,
): boolean {
  if (search.done) return true;
  search.examined = search.puzzle.requiredWords.length;
  if (elapsedMs >= turnMilliseconds(search.turnSeconds)) {
    search.selectedWords = [];
    search.done = true;
    return true;
  }

  const candidates = shuffled(search.puzzle.requiredWords, search.random);
  const accuracy = search.profile.answerAccuracy;
  const maximum = Math.max(1, Math.floor(candidates.length * accuracy));
  const noticed = candidates.filter(() => search.random() < accuracy).slice(0, maximum);
  // The computer should visibly participate, but should not solve the entire puzzle.
  search.selectedWords = noticed.length ? noticed : candidates.slice(0, 1);
  search.done = true;
  return true;
}

/** Convert the small set of noticed answers into human-paced, deadline-safe submissions. */
export function createComputerTurnPlan(search: ComputerTurnSearch, elapsedMs: number): PlannedSubmission[] {
  const plan: PlannedSubmission[] = [];
  const deadline = turnMilliseconds(search.turnSeconds);
  let clock = Math.max(0, elapsedMs) + between(search.random, search.profile.openingMs);
  for (const word of search.selectedWords) {
    if (clock >= deadline) break;
    plan.push({ word, atMs: clock });
    clock += between(search.random, search.profile.thinkMs);
  }
  return plan;
}

export function planComputerTurn(
  puzzle: PuzzleDefinition,
  difficulty: ComputerDifficulty,
  turnSeconds: BattleTurnSeconds,
  matchSeed = puzzle.seed,
): PlannedSubmission[] {
  const search = createComputerTurnSearch(puzzle, difficulty, turnSeconds, matchSeed);
  advanceComputerTurnSearch(search, puzzle.requiredWords.length, 0);
  return createComputerTurnPlan(search, 0);
}
