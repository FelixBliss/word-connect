import { describe, expect, it } from "vitest";
import {
  clearInterruptedGame, createInterruptedGame, INTERRUPTED_GAME_KEY,
  parseInterruptedGame, readInterruptedGame, writeInterruptedGame,
} from "./interruptedGame";

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: (key) => { values.delete(key); },
    clear: () => values.clear(),
    key: (index) => [...values.keys()][index] ?? null,
    get length() { return values.size; },
  } as Storage;
}

describe("interrupted game persistence", () => {
  it("round-trips a versioned serialisable game snapshot", () => {
    const state = createInterruptedGame("campaign", 12, { score: 40, found: ["CAT"] }, 10_000);
    expect(parseInterruptedGame(JSON.stringify(state), 11_000)).toEqual(state);
  });
  it("rejects expired, future-dated, malformed and unsupported snapshots", () => {
    const valid = createInterruptedGame("timer", 3, {}, 10_000);
    expect(parseInterruptedGame(JSON.stringify(valid), 10_000 + 7 * 86400_000 + 1)).toBeNull();
    expect(parseInterruptedGame(JSON.stringify({ ...valid, savedAt: 100_000 }), 10_000)).toBeNull();
    expect(parseInterruptedGame("{broken", 10_000)).toBeNull();
    expect(parseInterruptedGame(JSON.stringify({ ...valid, version: 99 }), 10_000)).toBeNull();
  });
  it("removes corrupt persisted snapshots and supports explicit clearing", () => {
    const storage = memoryStorage();
    storage.setItem(INTERRUPTED_GAME_KEY, "bad");
    expect(readInterruptedGame(storage, 1)).toBeNull();
    expect(storage.getItem(INTERRUPTED_GAME_KEY)).toBeNull();
    const state = createInterruptedGame("daily", 1, { score: 2 }, 10);
    expect(writeInterruptedGame(storage, state)).toBe(true);
    expect(readInterruptedGame(storage, 10)).toEqual(state);
    clearInterruptedGame(storage);
    expect(storage.getItem(INTERRUPTED_GAME_KEY)).toBeNull();
  });
  it("does not throw when storage is unavailable", () => {
    const broken = { getItem: () => { throw Error("blocked"); }, removeItem: () => { throw Error("blocked"); }, setItem: () => { throw Error("blocked"); } };
    expect(readInterruptedGame(broken, 10)).toBeNull();
    expect(writeInterruptedGame(broken, createInterruptedGame("friend", 1, {}, 10))).toBe(false);
  });
});
