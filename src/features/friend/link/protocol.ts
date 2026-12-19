import type { PuzzleDefinition } from "../../vocabulary/types";
import type { FriendRequiredCount, FriendTurnSettings } from "../friendMatch";

/**
 * Messages exchanged over the Friend Link data channel. Each side validates what it receives,
 * so a malformed message is ignored rather than applied to the match.
 */
export type LinkMessage =
  | { t: "hello"; name: string }
  | { t: "match"; puzzle: PuzzleDefinition; turnSeconds: FriendTurnSettings; names: [string, string]; requiredCount: FriendRequiredCount }
  | { t: "word"; word: string; elapsedMs: number }
  | { t: "timeout" }
  | { t: "rematch-request" }
  | { t: "rematch"; puzzle: PuzzleDefinition }
  | { t: "end" }
  | { t: "ping" };

const MAX_NAME = 12;
const MAX_WORD = 12;
const MAX_WHEEL_LETTERS = 6;
const MAX_BONUS_WORDS = 1000;
const WORD_PATTERN = /^[A-Z]+$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWordList(value: unknown, maximum: number): value is string[] {
  return Array.isArray(value)
    && value.length <= maximum
    && value.every((word) => typeof word === "string"
      && word.length >= 3
      && word.length <= MAX_WORD
      && WORD_PATTERN.test(word));
}

function canBuildWord(word: string, letters: string[]): boolean {
  const available = new Map<string, number>();
  for (const letter of letters) available.set(letter, (available.get(letter) ?? 0) + 1);
  for (const letter of word) {
    const count = available.get(letter) ?? 0;
    if (count === 0) return false;
    available.set(letter, count - 1);
  }
  return true;
}

function isPuzzleShape(value: unknown): value is PuzzleDefinition {
  if (!isRecord(value)) return false;
  const letters = value.letters;
  const requiredWords = value.requiredWords;
  const bonusWords = value.bonusWords;
  return typeof value.id === "string"
    && /^[a-z0-9_-]{1,64}$/i.test(value.id)
    && ["General", "Medical", "School", "Market"].includes(value.register as string)
    && ["Beginner", "Intermediate", "Advanced", "Expert"].includes(value.difficulty as string)
    && value.friendMode === true
    && Array.isArray(letters)
    && letters.length >= 3
    && letters.length <= MAX_WHEEL_LETTERS
    && letters.every((letter) => typeof letter === "string" && /^[A-Z]$/.test(letter))
    && new Set(letters).size === letters.length
    && isWordList(requiredWords, 6)
    && requiredWords.length > 0
    && new Set(requiredWords).size === requiredWords.length
    && isWordList(bonusWords, MAX_BONUS_WORDS)
    && new Set(bonusWords).size === bonusWords.length
    && bonusWords.every((word) => !requiredWords.includes(word))
    && requiredWords.every((word) => canBuildWord(word, letters))
    && bonusWords.every((word) => canBuildWord(word, letters))
    && Number.isSafeInteger(value.seed);
}

export function parseLinkMessage(raw: unknown): LinkMessage | null {
  if (!isRecord(raw) || typeof raw.t !== "string") return null;
  switch (raw.t) {
    case "hello":
      return typeof raw.name === "string" && raw.name.length <= MAX_NAME ? { t: "hello", name: raw.name } : null;
    case "match": {
      const turns = raw.turnSeconds;
      const names = raw.names;
      if (!isPuzzleShape(raw.puzzle)) return null;
      if (!Array.isArray(turns) || turns.length !== 2 || !turns.every((seconds) => seconds === 10 || seconds === 15)) return null;
      if (!Array.isArray(names) || names.length !== 2 || !names.every((name) => typeof name === "string" && name.length <= MAX_NAME)) return null;
      if (![2, 4, 6].includes(raw.requiredCount as number)) return null;
      if (raw.requiredCount !== raw.puzzle.requiredWords.length) return null;
      return {
        t: "match",
        puzzle: raw.puzzle,
        turnSeconds: [turns[0], turns[1]],
        names: [names[0], names[1]],
        requiredCount: raw.requiredCount as FriendRequiredCount,
      };
    }
    case "word":
      if (typeof raw.word !== "string" || raw.word.length < 3 || raw.word.length > MAX_WORD || !WORD_PATTERN.test(raw.word)) return null;
      if (typeof raw.elapsedMs !== "number" || !Number.isFinite(raw.elapsedMs) || raw.elapsedMs < 0) return null;
      return { t: "word", word: raw.word, elapsedMs: raw.elapsedMs };
    case "timeout":
      return { t: "timeout" };
    case "rematch-request":
      return { t: "rematch-request" };
    case "rematch":
      return isPuzzleShape(raw.puzzle) && [2, 4, 6].includes(raw.puzzle.requiredWords.length) ? { t: "rematch", puzzle: raw.puzzle } : null;
    case "end":
      return { t: "end" };
    case "ping":
      return { t: "ping" };
    default:
      return null;
  }
}
const MAX_LINK_MESSAGE_CHARS = 64000;

/** Parse one bounded, untrusted data-channel payload into a validated message. */
export function parseLinkPayload(data: unknown): LinkMessage | null {
  if (typeof data !== "string" || data.length > MAX_LINK_MESSAGE_CHARS) return null;
  try {
    return parseLinkMessage(JSON.parse(data));
  } catch {
    return null;
  }
}
