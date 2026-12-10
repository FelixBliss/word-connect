import { describe, expect, it } from "vitest";
import { ECONOMY_SAVE_KEY, loadEconomy, normalizeEconomyState, persistEconomy } from "./economyStorage";
import { createInitialEconomyState } from "./economy";

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    values,
  };
}

describe("economy persistence", () => {
  it("grants starter coins once on a fresh install", () => {
    const storage = memoryStorage();
    expect(loadEconomy(storage).coins).toBe(50);
    expect(loadEconomy(storage).coins).toBe(50);
  });

  it("preserves existing economy values and fills newer fields", () => {
    const legacy = { ...createInitialEconomyState(), coins: 120 };
    delete (legacy as Partial<typeof legacy>).gameOverRecoveryUsed;
    const normalized = normalizeEconomyState(legacy);
    expect(normalized.coins).toBe(120);
    expect(normalized.gameOverRecoveryUsed).toBe(false);
  });


  it("persists first-use assistance history across reloads", () => {
    const storage = memoryStorage();
    const state = loadEconomy(storage);
    persistEconomy(storage, {
      ...state,
      firstFreeAssistanceUseClaimed: { hint: true, meaning: false, reshuffle: true },
    });
    const reloaded = loadEconomy(storage);
    expect(reloaded.firstFreeAssistanceUseClaimed).toEqual({
      hint: true, meaning: false, reshuffle: true,
    });
  });

  it("persists a complete versioned state", () => {
    const storage = memoryStorage();
    const state = loadEconomy(storage);
    persistEconomy(storage, { ...state, coins: 75 });
    expect(JSON.parse(storage.values.get(ECONOMY_SAVE_KEY) ?? "{}").coins).toBe(75);
  });

  it("recovers from malformed local data without throwing", () => {
    const storage = memoryStorage({ [ECONOMY_SAVE_KEY]: "not-json" });
    expect(loadEconomy(storage).coins).toBe(50);
  });
});
