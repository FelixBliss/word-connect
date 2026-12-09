import type { PuzzleDefinition } from "../features/vocabulary/types";
import { isDictionaryWord, getAllowedPuzzleLengths } from "../features/vocabulary/lexicon";
import { normalizeWord } from "../features/vocabulary/normalize";

export type Tile = { id: string; letter: string };
export type SubmissionResult =
  | { status: "required"; word: string; score: number; completed: boolean }
  | { status: "bonus"; word: string; score: number; completed: false }
  | { status: "duplicate"; word: string }
  | { status: "invalid-path"; word: string }
  | { status: "not-found"; word: string };

export type GameState = {
  puzzle: PuzzleDefinition;
  tiles: Tile[];
  foundRequired: string[];
  foundBonus: string[];
  score: number;
  completed: boolean;
};

export function createGame(puzzle: PuzzleDefinition): GameState {
  return {
    puzzle,
    tiles: puzzle.letters.map((letter, index) => ({ id: "tile-" + index, letter })),
    foundRequired: [],
    foundBonus: [],
    score: 0,
    completed: false,
  };
}

export function updateTilePath(path: string[], tileId: string): string[] {
  const existingIndex = path.indexOf(tileId);
  if (existingIndex === path.length - 1) return path;
  if (existingIndex >= 0) return path.slice(0, existingIndex + 1);
  return [...path, tileId];
}

function canBuildFromPuzzle(word: string, letters: string[]): boolean {
  const counts = new Map<string, number>();
  for (const letter of letters) counts.set(letter, (counts.get(letter) ?? 0) + 1);
  for (const letter of word) {
    const remaining = counts.get(letter) ?? 0;
    if (remaining === 0) return false;
    counts.set(letter, remaining - 1);
  }
  return true;
}

export type WordClassification =
  | { status: "required"; word: string; score: number; completed: boolean }
  | { status: "bonus"; word: string; score: number; completed: false }
  | { status: "duplicate"; word: string }
  | { status: "not-found"; word: string };

/**
 * Shared word rules for the player and the computer opponent.
 * `word` must already be normalized. Pure: does not mutate anything.
 */
export function classifyWord(
  puzzle: PuzzleDefinition,
  word: string,
  found: { required: readonly string[]; bonus: readonly string[] },
): WordClassification {
  if (found.required.includes(word) || found.bonus.includes(word)) {
    return { status: "duplicate", word };
  }

  if (puzzle.requiredWords.includes(word)) {
    const completed = puzzle.requiredWords.every((answer) => answer === word || found.required.includes(answer));
    return { status: "required", word, score: word.length * 10, completed };
  }

  const allowedLengths = getAllowedPuzzleLengths(puzzle);
  const isEligibleBonus = allowedLengths.includes(word.length) &&
    isDictionaryWord(word) &&
    canBuildFromPuzzle(word, puzzle.letters);

  if (isEligibleBonus) {
    return { status: "bonus", word, score: word.length * 5, completed: false };
  }

  return { status: "not-found", word };
}

export function submitTilePath(state: GameState, tileIds: string[]): { state: GameState; result: SubmissionResult } {
  const word = tileIds.map((id) => state.tiles.find((tile) => tile.id === id)?.letter ?? "").join("");
  const uniqueIds = new Set(tileIds);
  const allExist = tileIds.every((id) => state.tiles.some((tile) => tile.id === id));
  if (tileIds.length < 3 || uniqueIds.size !== tileIds.length || !allExist) {
    return { state, result: { status: "invalid-path", word } };
  }

  const normalized = normalizeWord(word);
  const classification = classifyWord(state.puzzle, normalized, { required: state.foundRequired, bonus: state.foundBonus });

  switch (classification.status) {
    case "duplicate":
      return { state, result: classification };
    case "required": {
      const foundRequired = [...state.foundRequired, normalized];
      const nextState = { ...state, foundRequired, score: state.score + classification.score, completed: classification.completed };
      return { state: nextState, result: classification };
    }
    case "bonus": {
      const nextState = { ...state, foundBonus: [...state.foundBonus, normalized], score: state.score + classification.score };
      return { state: nextState, result: classification };
    }
    case "not-found":
      return { state, result: classification };
  }
}
