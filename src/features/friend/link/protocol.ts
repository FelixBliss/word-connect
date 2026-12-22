import type { PuzzleDefinition } from "../../vocabulary/types";
import type { FriendMatch, FriendRequiredCount, FriendTurnSettings } from "../friendMatch";

/**
 * Messages exchanged over the Friend Link data channel. Each side validates what it receives,
 * so a malformed message is ignored rather than applied to the match.
 */
export type LinkMessage =
  | { t: "hello"; name: string }
  | { t: "match"; puzzle: PuzzleDefinition; turnSeconds: FriendTurnSettings; names: [string, string]; requiredCount: FriendRequiredCount; state?: FriendMatch }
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
      const matchPuzzle = raw.puzzle;
      if (!Array.isArray(turns) || turns.length !== 2 || !turns.every((seconds) => seconds === 10 || seconds === 15)) return null;
      if (!Array.isArray(names) || names.length !== 2 || !names.every((name) => typeof name === "string" && name.length <= MAX_NAME)) return null;
      if (![2, 4, 6].includes(raw.requiredCount as number)) return null;
      if (raw.requiredCount !== matchPuzzle.requiredWords.length) return null;
      let state: FriendMatch | undefined;
      if (raw.state !== undefined) {
        const candidate = raw.state as Record<string, unknown>;
        if (!isRecord(candidate) || !isPuzzleShape(candidate.puzzle) || candidate.puzzle.id !== matchPuzzle.id
          || !Array.isArray(candidate.turnSeconds) || candidate.turnSeconds.length !== 2
          || !candidate.turnSeconds.every((seconds) => seconds === 10 || seconds === 15)
          || !["handoff", "turn", "finished"].includes(candidate.phase as string)
          || (candidate.active !== 0 && candidate.active !== 1)
          || !Array.isArray(candidate.players) || candidate.players.length !== 2) return null;
        const players = candidate.players as unknown[];
        const validPlayer = (player: unknown) => isRecord(player)
          && typeof player.name === "string" && player.name.length <= MAX_NAME
          && typeof player.score === "number" && Number.isFinite(player.score) && player.score >= 0
          && isWordList(player.foundRequired, 6) && isWordList(player.foundBonus, MAX_BONUS_WORDS)
          && player.foundRequired.every((word) => matchPuzzle.requiredWords.includes(word))
          && player.foundBonus.every((word) => matchPuzzle.bonusWords.includes(word));
        if (!players.every(validPlayer)) return null;
        const allWords = players.flatMap((player) => {
          const value = player as { foundRequired: string[]; foundBonus: string[] };
          return [...value.foundRequired, ...value.foundBonus];
        });
        if (new Set(allWords).size !== allWords.length) return null;
        if (candidate.outcome !== undefined && candidate.outcome !== 0 && candidate.outcome !== 1 && candidate.outcome !== "draw") return null;
        state = candidate as unknown as FriendMatch;
      }
      return {
        t: "match",
        puzzle: matchPuzzle,
        turnSeconds: [turns[0], turns[1]],
        names: [names[0], names[1]],
        requiredCount: raw.requiredCount as FriendRequiredCount,
        ...(state ? { state } : {}),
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
