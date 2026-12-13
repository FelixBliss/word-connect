import type { PuzzleDefinition } from "../../vocabulary/types";
import type { FriendRequiredCount, FriendTurnSettings } from "../friendMatch";

/**
 * Messages exchanged over the Friend Link data channel. Each side validates what it receives,
 * so a malformed message is ignored rather than applied to the match.
 */
export type LinkMessage =
  | { t: "hello"; name: string; turnSeconds: 10 | 15 }
  | { t: "match"; puzzle: PuzzleDefinition; turnSeconds: FriendTurnSettings; names: [string, string]; requiredCount: FriendRequiredCount }
  | { t: "word"; word: string; elapsedMs: number }
  | { t: "timeout" }
  | { t: "ping" };

const MAX_NAME = 12;
const MAX_WORD = 12;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPuzzleShape(value: unknown): value is PuzzleDefinition {
  if (!isRecord(value)) return false;
  const strings = (list: unknown) => Array.isArray(list) && list.every((item) => typeof item === "string");
  return strings(value.letters) && strings(value.requiredWords) && strings(value.bonusWords)
    && Array.isArray(value.letters) && typeof value.seed === "number";
}

export function parseLinkMessage(raw: unknown): LinkMessage | null {
  if (!isRecord(raw) || typeof raw.t !== "string") return null;
  switch (raw.t) {
    case "hello":
      return typeof raw.name === "string" && raw.name.length <= MAX_NAME && (raw.turnSeconds === 10 || raw.turnSeconds === 15) ? { t: "hello", name: raw.name, turnSeconds: raw.turnSeconds } : null;
    case "match": {
      const turns = raw.turnSeconds;
      const names = raw.names;
      if (!isPuzzleShape(raw.puzzle)) return null;
      if (!Array.isArray(turns) || turns.length !== 2 || !turns.every((seconds) => seconds === 10 || seconds === 15)) return null;
      if (!Array.isArray(names) || names.length !== 2 || !names.every((name) => typeof name === "string" && name.length <= MAX_NAME)) return null;
      if (![2, 4, 6].includes(raw.requiredCount as number)) return null;
      return {
        t: "match",
        puzzle: raw.puzzle,
        turnSeconds: [turns[0], turns[1]],
        names: [names[0], names[1]],
        requiredCount: raw.requiredCount as FriendRequiredCount,
      };
    }
    case "word":
      if (typeof raw.word !== "string" || raw.word.length > MAX_WORD) return null;
      if (typeof raw.elapsedMs !== "number" || !Number.isFinite(raw.elapsedMs) || raw.elapsedMs < 0) return null;
      return { t: "word", word: raw.word, elapsedMs: raw.elapsedMs };
    case "timeout":
      return { t: "timeout" };
    case "ping":
      return { t: "ping" };
    default:
      return null;
  }
}
