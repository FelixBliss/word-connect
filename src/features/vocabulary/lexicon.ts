import lexiconSource from "./lexicon.txt?raw";
import { vocabulary } from "./catalog";
import { normalizeWord } from "./normalize";
import type { PuzzleDefinition, ShuffleAnalysis } from "./types";

const sourceWords = lexiconSource
  .split(/\r?\n/)
  .map((word) => word.trim().toUpperCase())
  .filter((word) => /^[A-Z]{3,12}$/.test(word));
const curatedWords = vocabulary.map((entry) => normalizeWord(entry.spelling));

export const dictionaryWords: readonly string[] = [...new Set([...sourceWords, ...curatedWords])].sort();
const dictionary = new Set(dictionaryWords);
const wordsByLength = new Map<number, string[]>();
for (const word of dictionaryWords) {
  const bucket = wordsByLength.get(word.length) ?? [];
  bucket.push(word);
  wordsByLength.set(word.length, bucket);
}

/** Read-only dictionary bucket used by bounded, incremental opponent searches. */
export function getDictionaryWordsByLength(length: number): readonly string[] {
  return wordsByLength.get(length) ?? [];
}

const analysisCache = new Map<string, ShuffleAnalysis>();
const MAX_ANALYSIS_CACHE = 256;

export function isDictionaryWord(value: string): boolean {
  return dictionary.has(normalizeWord(value));
}

/** Required-answer length and bonus-answer length are separate concepts. */
export function getAllowedPuzzleLengths(puzzle: PuzzleDefinition): number[] {
  const configured = puzzle.allowedLengths === undefined ? [3, 4, 5] : puzzle.allowedLengths;
  return [...new Set(configured.filter((length) => Number.isInteger(length) && length >= 3 && length <= 12))].sort((a, b) => a - b);
}

function canBuildFromTiles(word: string, letters: string[]): boolean {
  const counts = new Map<string, number>();
  for (const letter of letters) counts.set(letter, (counts.get(letter) ?? 0) + 1);
  for (const letter of word) {
    const remaining = counts.get(letter) ?? 0;
    if (remaining === 0) return false;
    counts.set(letter, remaining - 1);
  }
  return true;
}

/** Exhaustively returns every dictionary word formable from this exact wheel and permitted lengths. */
export function analyzeShuffle(letters: string[], allowedLengths: number[] = [3, 4, 5]): ShuffleAnalysis {
  const lengths = [...new Set(allowedLengths)].filter((length) => Number.isInteger(length) && length >= 3 && length <= 12).sort((a, b) => a - b);
  const key = [...letters].sort().join("") + "|" + lengths.join(",");
  const cached = analysisCache.get(key);
  if (cached) return cached;

  const formable: string[] = [];
  const byLength: Record<number, number> = {};
  for (const length of lengths) {
    const candidates = wordsByLength.get(length) ?? [];
    const matches = candidates.filter((word) => canBuildFromTiles(word, letters));
    byLength[length] = matches.length;
    formable.push(...matches);
  }
  const result = { total: formable.length, byLength, words: formable };
  if (analysisCache.size >= MAX_ANALYSIS_CACHE) analysisCache.clear();
  analysisCache.set(key, result);
  return result;
}

export function analyzePuzzleShuffle(puzzle: PuzzleDefinition): ShuffleAnalysis {
  return analyzeShuffle(puzzle.letters, getAllowedPuzzleLengths(puzzle));
}

export function getDictionaryWordCount(): number {
  return dictionary.size;
}
