/**
 * Versioned, bounded persistence for an in-progress match. Callers store only
 * serialisable game state (never PeerJS objects, DOM nodes, timers or callbacks).
 */
export const INTERRUPTED_GAME_KEY = "word-connect-interrupted-game-v1";
export const INTERRUPTED_GAME_VERSION = 1;
export const INTERRUPTED_GAME_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SERIALIZED_LENGTH = 512_000;

export type InterruptedGame<T = unknown> = {
  version: 1;
  savedAt: number;
  mode: "campaign" | "daily" | "timer" | "computer" | "friend" | "link";
  level: number;
  payload: T;
};

export function createInterruptedGame<T>(
  mode: InterruptedGame["mode"],
  level: number,
  payload: T,
  now = Date.now(),
): InterruptedGame<T> {
  if (!Number.isSafeInteger(level) || level < 1) throw new Error("Invalid level.");
  return { version: 1, savedAt: now, mode, level, payload };
}

export function parseInterruptedGame<T = unknown>(
  raw: string | null,
  now = Date.now(),
  maxAgeMs = INTERRUPTED_GAME_MAX_AGE_MS,
): InterruptedGame<T> | null {
  if (!raw || raw.length > MAX_SERIALIZED_LENGTH) return null;
  try {
    const value = JSON.parse(raw) as Partial<InterruptedGame<T>>;
    if (value.version !== INTERRUPTED_GAME_VERSION
      || !Number.isSafeInteger(value.savedAt) || (value.savedAt as number) > now + 60_000
      || now - (value.savedAt as number) > maxAgeMs
      || !Number.isSafeInteger(value.level) || (value.level as number) < 1
      || !["campaign", "daily", "timer", "computer", "friend", "link"].includes(value.mode as string)
      || !Object.prototype.hasOwnProperty.call(value, "payload")) return null;
    return value as InterruptedGame<T>;
  } catch {
    return null;
  }
}

export function readInterruptedGame<T = unknown>(
  storage: Pick<Storage, "getItem" | "removeItem">,
  now = Date.now(),
): InterruptedGame<T> | null {
  try {
    const raw = storage.getItem(INTERRUPTED_GAME_KEY);
    const parsed = parseInterruptedGame<T>(raw, now);
    if (raw && !parsed) storage.removeItem(INTERRUPTED_GAME_KEY);
    return parsed;
  } catch {
    return null;
  }
}

export function writeInterruptedGame<T>(
  storage: Pick<Storage, "setItem">,
  game: InterruptedGame<T>,
): boolean {
  try {
    const raw = JSON.stringify(game);
    if (raw.length > MAX_SERIALIZED_LENGTH) return false;
    storage.setItem(INTERRUPTED_GAME_KEY, raw);
    return true;
  } catch {
    return false;
  }
}

export function clearInterruptedGame(storage: Pick<Storage, "removeItem">): void {
  try { storage.removeItem(INTERRUPTED_GAME_KEY); } catch { /* storage can be unavailable */ }
}
