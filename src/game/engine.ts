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
    tiles: puzzle.letters.map((letter, index) => ({ id: `tile-${index}`, letter })),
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

function canBuildFromPuzzle(word: string, letters: string[]): boolean {\n  const counts = new Map<string, number>();\n  for (const letter of letters) counts.set(letter, (counts.get(letter) ?? 0) + 1);\n  for (const letter of word) {\n    const remaining = counts.get(letter) ?? 0;\n    if (remaining === 0) return false;\n    counts.set(letter, remaining - 1);\n  }\n  return true;\n}\n\nexport function submitTilePath(state: GameState, tileIds: string[]): { state: GameState; result: SubmissionResult } {
  const word = tileIds.map((id) => state.tiles.find((tile) => tile.id === id)?.letter ?? "").join("");
  const uniqueIds = new Set(tileIds);
  const allExist = tileIds.every((id) => state.tiles.some((tile) => tile.id === id));
  if (tileIds.length < 3 || uniqueIds.size !== tileIds.length || !allExist) {
    return { state, result: { status: "invalid-path", word } };
  }

  const normalized = normalizeWord(word);
  if (state.foundRequired.includes(normalized) || state.foundBonus.includes(normalized)) {
    return { state, result: { status: "duplicate", word: normalized } };
  }

  if (state.puzzle.requiredWords.includes(normalized)) {
    const foundRequired = [...state.foundRequired, normalized];
    const completed = state.puzzle.requiredWords.every((answer) => foundRequired.includes(answer));
    const nextState = { ...state, foundRequired, score: state.score + normalized.length * 10, completed };
    return { state: nextState, result: { status: "required", word: normalized, score: normalized.length * 10, completed } };
  }

  const allowedLengths = getAllowedPuzzleLengths(state.puzzle);
  const isEligibleBonus = allowedLengths.includes(normalized.length) &&
    isDictionaryWord(normalized) &&
    canBuildFromPuzzle(normalized, state.puzzle.letters);

  if (isEligibleBonus) {
    const nextState = { ...state, foundBonus: [...state.foundBonus, normalized], score: state.score + normalized.length * 5 };
    return { state: nextState, result: { status: "bonus", word: normalized, score: normalized.length * 5, completed: false } };
  }

  return { state, result: { status: "not-found", word: normalized } };
}