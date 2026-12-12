import { vocabulary } from "../vocabulary/catalog";
import { buildVocabularyIndex, isEligible, normalizeWord } from "../vocabulary/normalize";
import { analyzeShuffle, dictionaryWords, getAllowedPuzzleLengths, isDictionaryWord } from "../vocabulary/lexicon";
import { commonWords, isCommonWord } from "../vocabulary/common-words";
import type { Difficulty, PuzzleDefinition, VocabularyEntry, VocabularyFilter, VocabularyRegister } from "../vocabulary/types";
import { buildCrosswordLayout, hasConnectedWordNetwork } from "../board/crossword";
import { levelSpec } from "../modes/levels";

const vocabularyIndex = buildVocabularyIndex(vocabulary);

// Campaign level seeds often revisit the same wheel-derived answer sets.
// Cache crossword feasibility so the 80-level selector does not repeatedly
// run the same backtracking layout search for each level.
const campaignLayoutCache = new Map<string, boolean>();

function hasValidCrosswordLayout(words: string[]): boolean {
  const key = [...words].sort().join("|");
  const cached = campaignLayoutCache.get(key);
  if (cached !== undefined) return cached;
  const valid = buildCrosswordLayout(words) !== null;
  campaignLayoutCache.set(key, valid);
  return valid;
}

type CampaignWheelCandidate = { wheel: string[]; requiredWords: string[]; supportedCounts?: number[] };
const campaignWheelCandidatesCache = new Map<string, CampaignWheelCandidate[]>();
const campaignRequiredWordsCache = new Map<string, string[] | null>();
let campaignPlanCache: Map<number, CampaignWheelCandidate> | undefined;


function selectCampaignRequiredWords(
  wheel: string[],
  candidates: string[],
  count: number,
  previouslyUsed: ReadonlySet<string> = new Set(),
): string[] | undefined {
  const target = Math.max(2, Math.min(count, 7));
  const cacheKey = wheel.join("") + ":" + target;
  const useCache = previouslyUsed.size === 0;
  if (useCache && campaignRequiredWordsCache.has(cacheKey)) {
    const cached = campaignRequiredWordsCache.get(cacheKey);
    return cached ? [...cached] : undefined;
  }
  if (candidates.length < target) {
    if (useCache) campaignRequiredWordsCache.set(cacheKey, null);
    return undefined;
  }
  const wheelCounts = new Map<string, number>();
  for (const letter of wheel) wheelCounts.set(letter, (wheelCounts.get(letter) ?? 0) + 1);
  const freshFirst = [...candidates].sort((a, b) =>
    Number(previouslyUsed.has(a)) - Number(previouslyUsed.has(b))
    || b.length - a.length
    || a.localeCompare(b));
  const selected: string[] = [];
  let visited = 0;
  const search = (orderedCandidates: string[]): string[] | undefined => {
    const visit = (start: number): string[] | undefined => {
      if (++visited > 30000) return undefined;
      if (selected.length === target) {
        const coversEveryTile = [...wheelCounts].every(([letter, needed]) =>
          selected.some((word) => [...word].filter((value) => value === letter).length >= needed));
        if (!coversEveryTile || !hasConnectedWordNetwork(selected) || !hasValidCrosswordLayout(selected)) return undefined;
        return [...selected];
      }
      const remaining = target - selected.length;
      for (let index = start; index <= orderedCandidates.length - remaining; index++) {
        selected.push(orderedCandidates[index]);
        const found = visit(index + 1);
        if (found) return found;
        selected.pop();
      }
      return undefined;
    };
    return visit(0);
  };

  let result = search(freshFirst);
  // If the fresh-word-first search cannot form a valid board within its budget,
  // retry the original lexical order so a valid level is never lost to the heuristic.
  if (!result && previouslyUsed.size > 0) {
    selected.length = 0;
    visited = 0;
    result = search([...candidates].sort());
  }
  if (useCache) campaignRequiredWordsCache.set(cacheKey, result ? [...result] : null);
  return result;
}

function getCampaignWheelCandidates(wheelSize: number, allowedLengths: number[], requiredCounts: number[]): CampaignWheelCandidate[] {
  const cacheKey = wheelSize + ":" + allowedLengths.join(",") + ":" + requiredCounts.join(",");
  const cached = campaignWheelCandidatesCache.get(cacheKey);
  if (cached) return cached;

  const candidates = [...commonWords].filter((word) => allowedLengths.includes(word.length) && isDictionaryWord(word));
  const wheelKeys = [...new Set(dictionaryWords.filter((word) => word.length === wheelSize && new Set(word).size === wheelSize)
    .map((word) => [...word].sort().join("")))].sort();
  const requiredCountSet = [...new Set(requiredCounts)].sort((a, b) => a - b);
  const qualified = wheelKeys.map((key) => {
    const wheel = [...key];
    const requiredWords = candidates.filter((word) => canBuild(word, wheel)).sort();
    const supportedCounts = requiredCountSet.filter((count) =>
      Boolean(selectCampaignRequiredWords(wheel, requiredWords, count)));
    return { wheel, requiredWords, supportedCounts };
  }).filter((candidate) => candidate.supportedCounts.length > 0)
    .sort((a, b) => a.supportedCounts.length - b.supportedCounts.length
      || a.supportedCounts[0] - b.supportedCounts[0]
      || b.requiredWords.length - a.requiredWords.length
      || a.wheel.join("").localeCompare(b.wheel.join("")));

  const valid: CampaignWheelCandidate[] = qualified.map(({ wheel, requiredWords, supportedCounts }) => ({
    wheel,
    requiredWords,
    supportedCounts,
  }));
  campaignWheelCandidatesCache.set(cacheKey, valid);
  return valid;
}

function getCampaignPlan(): Map<number, CampaignWheelCandidate> {
  if (campaignPlanCache) return campaignPlanCache;
  const plan = new Map<number, CampaignWheelCandidate>();
  const usedWords = new Set<string>();
  const wordUsage = new Map<string, number>();

  // A chapter can contain a wheel-size transition (Mercury levels 15–20).
  // Plan each contiguous wheel configuration independently, while preserving
  // word-diversity tracking across the whole chapter.
  for (let chapterStart = 1; chapterStart <= 80; chapterStart += 20) {
    const chapterEnd = chapterStart + 19;
    let segmentStart = chapterStart;
    while (segmentStart <= chapterEnd) {
      const first = levelSpec(segmentStart);
      let segmentEnd = segmentStart;
      while (segmentEnd < chapterEnd) {
        const next = levelSpec(segmentEnd + 1);
        if (next.wheelSize !== first.wheelSize
          || next.allowedLengths.join(",") !== first.allowedLengths.join(",")) break;
        segmentEnd++;
      }

      const counts = Array.from(
        { length: segmentEnd - segmentStart + 1 },
        (_, index) => levelSpec(segmentStart + index).requiredCount,
      );
      const remaining = [...getCampaignWheelCandidates(first.wheelSize, first.allowedLengths, counts)];
      const positions = counts.map((count, index) => ({ count, index }))
        .sort((a, b) => b.count - a.count || a.index - b.index);
      for (const position of positions) {
        const level = segmentStart + position.index;
        const count = position.count;
        const eligible = remaining.filter((candidate) => candidate.supportedCounts?.includes(count))
          .sort((a, b) => {
            const capabilityA = a.supportedCounts?.length ?? 0;
            const capabilityB = b.supportedCounts?.length ?? 0;
            const freshA = a.requiredWords.filter((word) => !usedWords.has(word)).length;
            const freshB = b.requiredWords.filter((word) => !usedWords.has(word)).length;
            const overlapA = a.requiredWords.filter((word) => usedWords.has(word)).length;
            const overlapB = b.requiredWords.filter((word) => usedWords.has(word)).length;
            return capabilityA - capabilityB || freshB - freshA || overlapA - overlapB
              || a.requiredWords.length - b.requiredWords.length
              || a.wheel.join("").localeCompare(b.wheel.join(""));
          });
        let chosen: CampaignWheelCandidate | undefined;
        let requiredWords: string[] | undefined;
        for (const candidate of eligible) {
          // Preserve the campaign's maximum three uses per required word.
          // Filter before both fresh-first and fallback searches so fallback
          // cannot silently violate the global diversity limit.
          const availableWords = candidate.requiredWords.filter((word) => (wordUsage.get(word) ?? 0) < 3);
          const selected = selectCampaignRequiredWords(candidate.wheel, availableWords, count, usedWords);
          if (selected) {
            chosen = candidate;
            requiredWords = selected;
            break;
          }
        }
        if (!chosen || !requiredWords) {
          throw new Error(`No valid diverse wheel and answer set found for campaign level ${level}.`);
        }
        for (const word of requiredWords) {
          usedWords.add(word);
          wordUsage.set(word, (wordUsage.get(word) ?? 0) + 1);
        }
        plan.set(level, { wheel: chosen.wheel, requiredWords });
        const indexToRemove = remaining.indexOf(chosen);
        if (indexToRemove >= 0) remaining.splice(indexToRemove, 1);
      }
      segmentStart = segmentEnd + 1;
    }
  }
  campaignPlanCache = plan;
  return plan;
}

function randomFactory(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function seededShuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function tilePool(words: string[]): string[] {
  // A wheel is a set, never a multiset: each distinct letter appears once.
  return [...new Set(words.flatMap((word) => [...word]))].sort();
}

function canBuild(word: string, letters: string[]): boolean {
  if (new Set(letters).size !== letters.length) return false;
  const available = new Map<string, number>();
  for (const letter of letters) available.set(letter, (available.get(letter) ?? 0) + 1);
  for (const letter of word) {
    const count = available.get(letter) ?? 0;
    if (!count) return false;
    available.set(letter, count - 1);
  }
  return true;
}

export function eligibleVocabulary(filter: VocabularyFilter): VocabularyEntry[] {
  return vocabulary.filter((entry) => isEligible(entry, filter));
}

export function createPuzzle(options: {
  targetLength?: 3 | 4 | 5 | 6;
  wheelSize?: 3 | 4 | 5 | 6;
  register: VocabularyRegister;
  difficulty: Difficulty;
  seed: number;
  requiredCount?: number;
  allowedLengths?: number[];
  /** Campaign level selects a stable, non-repeating wheel within its 20-level chapter. */
  campaignLevel?: number;
  /** Explicitly opts into Friend mode's two-answer minimum. */
  friendMode?: boolean;
}): PuzzleDefinition {
  const defaultLengths = options.targetLength === 6 ? [3, 4, 5, 6] : [3, 4, 5];
  const allowedLengths = [...new Set(options.allowedLengths ?? defaultLengths)].filter((length) => Number.isInteger(length) && length >= 3 && length <= 6).sort((a, b) => a - b);
  if (allowedLengths.length === 0 || (options.targetLength !== undefined && !allowedLengths.includes(options.targetLength))) {
    throw new Error("Puzzle answer lengths must include the required target length and at least one supported length.");
  }

  // Campaign generation is wheel-first: every familiar word in the editorial
  // common-word set that fits the exact-size wheel becomes a required answer.
  // Nothing is demoted to bonus merely to satisfy an arbitrary answer-count cap.
  if (options.wheelSize !== undefined) {
    if (options.targetLength !== undefined || ![3, 4, 5, 6].includes(options.wheelSize)) {
      throw new Error("Campaign puzzles require a wheel size from three to six and no fixed target length.");
    }
    if (allowedLengths.some((length) => length > options.wheelSize!)) {
      throw new Error("Campaign answer lengths cannot exceed the wheel size.");
    }
    const requestedCount = options.requiredCount ?? 3;
    let wheelCandidates: CampaignWheelCandidate[];
    let candidate: CampaignWheelCandidate | undefined;
    if (options.campaignLevel !== undefined) {
      const campaignLevel = Math.min(80, Math.max(1, Math.floor(options.campaignLevel)));
      candidate = getCampaignPlan().get(campaignLevel);
    } else {
      wheelCandidates = getCampaignWheelCandidates(options.wheelSize, allowedLengths, [requestedCount]);
      candidate = seededShuffle(wheelCandidates, randomFactory(options.seed)).find((item) =>
        Boolean(selectCampaignRequiredWords(item.wheel, item.requiredWords, requestedCount)));
    }
    if (!candidate) {
      throw new Error(`No exact-${options.wheelSize}-tile campaign wheel can produce a connected ${options.requiredCount ?? 3}-answer board for ${options.register}/${options.difficulty}`);
    }

    const { wheel } = candidate;
    const requiredWords = options.campaignLevel !== undefined
      ? [...candidate.requiredWords]
      : selectCampaignRequiredWords(wheel, candidate.requiredWords, options.requiredCount ?? 3)!;
    const bonusWords = analyzeShuffle(wheel, allowedLengths).words
      .filter((word) => !requiredWords.includes(word) && !commonWords.has(word));
    return {
      id: options.campaignLevel === undefined ? `puzzle-${options.seed >>> 0}` : `campaign-${options.campaignLevel}`,
      seed: options.seed >>> 0,
      campaignLevel: options.campaignLevel,
      wheelSize: options.wheelSize,
      allowedLengths,
      register: options.register,
      difficulty: options.difficulty,
      letters: seededShuffle(wheel, randomFactory(options.seed ^ 0x9e3779b9)),
      requiredWords,
      bonusWords,
    };
  }

  // Timer and Daily keep their existing fixed-count generation behaviour.
  // Only Friend mode may request two required answers; other modes retain 3–7.
  const requiredCount = options.friendMode
    ? Math.max(2, Math.min(options.requiredCount ?? 4, 6))
    : Math.max(3, Math.min(options.requiredCount ?? 3, 7));
  const filter: VocabularyFilter = {
    ...(options.targetLength === undefined ? {} : { length: options.targetLength }),
    register: options.register,
    difficulty: options.difficulty,
  };
  const candidates = eligibleVocabulary(filter).filter((entry) => allowedLengths.includes(entry.length));
  if (candidates.length < requiredCount) {
    throw new Error(`Not enough curated words for ${options.register}/${options.difficulty}/${options.targetLength ?? "mixed lengths"}`);
  }

  const random = randomFactory(options.seed);
  const ordered = seededShuffle(candidates, random);
  let selected: VocabularyEntry[] | undefined;
  let letters: string[] | undefined;
  let visitedNodes = 0;
  const searchBudget = 100000;
  const maxWheelLength = options.targetLength === undefined ? 9 : options.targetLength + (options.targetLength === 5 ? 6 : 4);

  const choose = (start: number, group: VocabularyEntry[]): boolean => {
    visitedNodes += 1;
    if (visitedNodes > searchBudget) return false;
    if (group.length === requiredCount) {
      if (options.targetLength === undefined && new Set(group.map((entry) => entry.length)).size < 2) return false;
      const pool = tilePool(group.map((entry) => entry.normalized));
      const words = group.map((entry) => entry.normalized);
      if (pool.length <= maxWheelLength && words.every((word) => canBuild(word, pool)) && hasConnectedWordNetwork(words) && buildCrosswordLayout(words)) {
        selected = group;
        letters = pool;
        return true;
      }
      return false;
    }
    for (let i = start; i <= ordered.length - (requiredCount - group.length) && visitedNodes <= searchBudget; i++) {
      if (choose(i + 1, [...group, ordered[i]])) return true;
    }
    return false;
  };
  choose(0, []);

  if (!selected || !letters) {
    throw new Error(`No compatible shared-wheel puzzle found for ${options.register}/${options.difficulty}/${options.targetLength ?? "mixed lengths"}`);
  }

  const requiredWords = selected.map((entry) => entry.normalized).sort();
  const bonusWords = analyzeShuffle(letters, allowedLengths).words
    .filter((word) => !requiredWords.includes(word));

  return {
    id: `puzzle-${options.seed >>> 0}`,
    seed: options.seed >>> 0,
    ...(options.targetLength === undefined ? {} : { targetLength: options.targetLength }),
    allowedLengths,
    register: options.register,
    difficulty: options.difficulty,
    letters: seededShuffle(letters, random),
    requiredWords,
    bonusWords,
    ...(options.friendMode ? { friendMode: true } : {}),
  };
}

/** Build the exact deterministic puzzle assigned to one campaign level. */
export function createCampaignPuzzle(level: number): PuzzleDefinition {
  const spec = levelSpec(level);
  const campaignLevel = Math.min(80, Math.max(1, Math.floor(level)));
  return createPuzzle({
    register: spec.register,
    difficulty: spec.difficulty,
    wheelSize: spec.wheelSize,
    allowedLengths: spec.allowedLengths,
    requiredCount: spec.requiredCount,
    seed: (campaignLevel * 104729 + 20261206) >>> 0,
    campaignLevel,
  });
}

export function validatePuzzle(puzzle: PuzzleDefinition): string[] {
  const errors: string[] = [];
  const allowedLengths = getAllowedPuzzleLengths(puzzle);
  // Only explicitly tagged Friend puzzles may use two required answers.
  const minimumRequired = puzzle.wheelSize !== undefined || puzzle.friendMode ? 2 : 3;
  if (puzzle.requiredWords.length < minimumRequired) errors.push(puzzle.wheelSize !== undefined ? "A campaign puzzle needs at least two common required answers." : "A puzzle needs at least three required answers.");
  if (puzzle.friendMode && ![2, 4, 6].includes(puzzle.requiredWords.length)) errors.push("A Friend puzzle needs exactly 2, 4 or 6 required answers.");
  if (puzzle.wheelSize !== undefined && puzzle.letters.length !== puzzle.wheelSize) errors.push("Campaign wheel does not contain the exact chapter tile count.");
  if (new Set(puzzle.letters).size !== puzzle.letters.length) errors.push("Every wheel letter must be unique; duplicate letter tiles are not allowed.");
  if (puzzle.wheelSize !== undefined && allowedLengths.some((length) => length > puzzle.wheelSize!)) errors.push("Campaign answer length exceeds the wheel size.");
  if (new Set(puzzle.bonusWords).size !== puzzle.bonusWords.length) errors.push("Bonus answers must be unique.");
  for (const word of puzzle.requiredWords) {
    if (normalizeWord(word) !== word || !allowedLengths.includes(word.length) || (puzzle.targetLength !== undefined && word.length !== puzzle.targetLength)) errors.push(`Invalid required answer length or spelling: ${word}`);
    if (!canBuild(word, puzzle.letters)) errors.push(`Required answer cannot be built from wheel: ${word}`);
    if (puzzle.wheelSize !== undefined) {
      if (!isCommonWord(word) || !isDictionaryWord(word)) errors.push(`Campaign required answer is not in the common-word set: ${word}`);
    } else {
      const entry = vocabularyIndex.get(word);
      if (!entry || !isEligible(entry, {
        ...(puzzle.targetLength === undefined ? {} : { length: puzzle.targetLength }),
        register: puzzle.register,
        difficulty: puzzle.difficulty,
      })) errors.push(`Required answer is not eligible in the selected category: ${word}`);
    }
  }
  if (!hasValidCrosswordLayout(puzzle.requiredWords)) errors.push("Required answers cannot be arranged into one connected shared-letter board.");
  for (const word of puzzle.bonusWords) {
    if (!allowedLengths.includes(word.length)) errors.push(`Bonus answer length is not permitted: ${word}`);
    if (!canBuild(word, puzzle.letters)) errors.push(`Bonus answer cannot be built from wheel: ${word}`);
    if (!isDictionaryWord(word)) errors.push(`Bonus answer is not in the accepted dictionary: ${word}`);
    if (puzzle.wheelSize !== undefined && isCommonWord(word)) errors.push(`A common campaign answer cannot be classified as a bonus: ${word}`);
    if (puzzle.requiredWords.includes(word)) errors.push(`Required answer cannot also be a bonus answer: ${word}`);
  }
  return errors;
}

export function getPuzzleShuffleAnalysis(puzzle: PuzzleDefinition) {
  return analyzeShuffle(puzzle.letters, getAllowedPuzzleLengths(puzzle));
}

export function getPuzzleLetters(words: string[]): string[] {
  return tilePool(words);
}

export function isWordBuildable(word: string, letters: string[]): boolean {
  return canBuild(normalizeWord(word), letters);
}