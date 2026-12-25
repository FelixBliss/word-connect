import type { PuzzleDefinition } from "../vocabulary/types";
import { classifyWord } from "../../game/engine";
import { commonWords, isCommonWord } from "../vocabulary/common-words";
import { turnMilliseconds, type BattleTurnSeconds } from "./battle";
export type ComputerDifficulty = "easy" | "medium" | "hard";
export type ComputerProfile = {
  label: string; searchBudgetMs: number; searchPauseMs: number;
  candidateOrder: "short-first" | "balanced" | "long-first";
  openingMs: readonly [number, number]; thinkMs: readonly [number, number];
};
export const COMPUTER_PROFILES: Record<ComputerDifficulty, ComputerProfile> = {
  easy: { label: "Easy", searchBudgetMs: 1800, searchPauseMs: 420, candidateOrder: "short-first", openingMs: [2200, 3200], thinkMs: [2300, 3400] },
  medium: { label: "Medium", searchBudgetMs: 3400, searchPauseMs: 300, candidateOrder: "balanced", openingMs: [1800, 2700], thinkMs: [1900, 2900] },
  hard: { label: "Hard", searchBudgetMs: 7000, searchPauseMs: 210, candidateOrder: "long-first", openingMs: [1400, 2200], thinkMs: [1500, 2400] },
};
export type PlannedSubmission = { word: string; atMs: number };
export type ComputerTurnSearch = {
  puzzle: PuzzleDefinition; difficulty: ComputerDifficulty; turnSeconds: BattleTurnSeconds; profile: ComputerProfile;
  matchSeed: number; candidates: string[]; cursor: number; examined: number; searchCostMs: number;
  selectedWords: string[]; done: boolean; random: () => number;
};
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function between(random: () => number, [min, max]: readonly [number, number]): number { return Math.round(min + random() * (max - min)); }
/** Computer difficulty selects the matching campaign chapter, using the same approved Solo levels. */
export function getComputerCampaignLevel(difficulty: ComputerDifficulty, random: () => number = Math.random): number {
  const [first, last] = difficulty === "easy" ? [1, 20]
    : difficulty === "medium" ? [21, 40]
    : [41, 80];
  const roll = Math.max(0, Math.min(0.999999999, random()));
  return first + Math.floor(roll * (last - first + 1));
}
function eligibleCandidates(puzzle: PuzzleDefinition, claimedWords: readonly string[] = []): string[] {
  // Campaign bonusWords omits familiar commonWords because those words are
  // normally selected as required answers. Re-add that shared curated set so
  // the opponent searches the same eligible dictionary as the player.
  const pool = new Set([...puzzle.bonusWords, ...commonWords]);
  const claimed = new Set(claimedWords.map((word) => word.trim().toUpperCase()));
  return [...pool].filter((word) => {
    if (claimed.has(word.toUpperCase())) return false;
    const result = classifyWord(puzzle, word, { required: [], bonus: [] });
    return result.status === "required" || result.status === "bonus";
  });
}
function candidateCost(word: string): number {
  const uncommon = [...word].filter((letter) => "JQXZVK".includes(letter)).length;
  return 250 + word.length * 160 + uncommon * 120;
}
function rankCandidates(words: readonly string[], profile: ComputerProfile, random: () => number): string[] {
  const ranked = [...new Set(words)].map((word) => ({ word, tie: random() }));
  ranked.sort((a, b) => {
    if (profile.candidateOrder === "short-first" && a.word.length !== b.word.length) return a.word.length - b.word.length;
    if (profile.candidateOrder === "long-first" && a.word.length !== b.word.length) return b.word.length - a.word.length;
    if (profile.candidateOrder === "balanced" && a.word.length !== b.word.length) return Math.abs(a.word.length - 4) - Math.abs(b.word.length - 4) || b.word.length - a.word.length;
    return a.tie - b.tie || a.word.localeCompare(b.word);
  });
  return ranked.map(({ word }) => word);
}
export function createComputerTurnSearch(
  puzzle: PuzzleDefinition,
  difficulty: ComputerDifficulty,
  turnSeconds: BattleTurnSeconds,
  matchSeed = puzzle.seed,
  claimedWords: readonly string[] = [],
): ComputerTurnSearch {
  const random = mulberry32((puzzle.seed ^ matchSeed ^ (difficulty === "easy" ? 0x13579bdf : difficulty === "medium" ? 0x2468ace0 : 0x5f3759df) ^ turnSeconds) >>> 0);
  const profile = COMPUTER_PROFILES[difficulty];
  return { puzzle, difficulty, turnSeconds, profile, matchSeed: matchSeed >>> 0, candidates: rankCandidates(eligibleCandidates(puzzle, claimedWords), profile, random), cursor: 0, examined: 0, searchCostMs: 0, selectedWords: [], done: false, random };
}
/** Incremental, deterministic, deadline-bounded search; no player discoveries or private state. */
export function advanceComputerTurnSearch(search: ComputerTurnSearch, maxCandidates: number, elapsedMs: number): boolean {
  if (search.done) return true;
  if (elapsedMs >= turnMilliseconds(search.turnSeconds)) { search.selectedWords = []; search.done = true; return true; }
  const sliceSize = Math.max(1, Math.floor(maxCandidates)); let processed = 0;
  while (search.cursor < search.candidates.length && processed < sliceSize) {
    const word = search.candidates[search.cursor], cost = candidateCost(word);
    if (search.searchCostMs + cost > search.profile.searchBudgetMs) { search.done = true; break; }
    search.cursor++; search.examined++; search.searchCostMs += cost; search.selectedWords.push(word); processed++;
  }
  if (search.cursor >= search.candidates.length) search.done = true;
  return search.done;
}
/** Convert searched answers into human-paced, deadline-safe submissions. */
export function createComputerTurnPlan(search: ComputerTurnSearch, elapsedMs: number): PlannedSubmission[] {
  const plan: PlannedSubmission[] = []; const deadline = turnMilliseconds(search.turnSeconds);
  let clock = Math.max(0, elapsedMs) + between(search.random, search.profile.openingMs);
  for (const word of search.selectedWords) { if (clock >= deadline) break; plan.push({ word, atMs: clock }); clock += between(search.random, search.profile.thinkMs); }
  return plan;
}
export function planComputerTurn(puzzle: PuzzleDefinition, difficulty: ComputerDifficulty, turnSeconds: BattleTurnSeconds, matchSeed = puzzle.seed): PlannedSubmission[] {
  const search = createComputerTurnSearch(puzzle, difficulty, turnSeconds, matchSeed);
  while (!advanceComputerTurnSearch(search, puzzle.requiredWords.length || 1, 0)) { /* bounded pure search for tests */ }
  return createComputerTurnPlan(search, 0);
}

/**
 * Chooses the computer's next word from the words still unclaimed right now, so it never replays an
 * answer the player has already claimed and never gets stuck with a stale plan.
 *
 * It behaves like a person rather than a solver: it prefers words it would notice first (short and
 * common words on easy, required answers on every level), varies from game to game, sometimes misses
 * a turn, and returns null when nothing is left for the turn.
 */
const MISS_CHANCE: Record<ComputerDifficulty, number> = { easy: 0.25, medium: 0.12, hard: 0.05 };

export function chooseComputerWord(
  puzzle: PuzzleDefinition,
  difficulty: ComputerDifficulty,
  claimedWords: readonly string[],
  random: () => number,
): string | null {
  const claimed = new Set(claimedWords.map((word) => word.trim().toUpperCase()));
  const required = new Set(puzzle.requiredWords.map((word) => word.toUpperCase()));
  const pool = [...new Set([...puzzle.requiredWords, ...puzzle.bonusWords].map((word) => word.toUpperCase()))]
    .filter((word) => !claimed.has(word));
  if (pool.length === 0) return null;
  if (random() < MISS_CHANCE[difficulty]) return null;

  const weights = pool.map((word) => {
    let weight = required.has(word) ? 3 : 1;
    if (isCommonWord(word)) weight *= 2;
    if (difficulty === "easy") weight *= word.length <= 4 ? 3 : 1;
    if (difficulty === "hard") weight *= 1 + 0.15 * (word.length - 4);
    return Math.max(0.05, weight);
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = random() * total;
  for (let index = 0; index < pool.length; index++) {
    roll -= weights[index];
    if (roll <= 0) return pool[index];
  }
  return pool[pool.length - 1];
}
