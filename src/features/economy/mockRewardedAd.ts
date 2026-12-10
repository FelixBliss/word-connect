/**
 * Development-only rewarded-ad simulator.
 *
 * This adapter never contacts an ad network, loads remote media, or represents
 * revenue. Production adapters must be separate and explicitly selected by
 * application configuration; this mock must never be used to grant live rewards.
 */
export type MockAdOutcome = "complete" | "fail" | "cancel";

export type MockAdReceipt = {
  id: string;
  provider: "mock";
  completed: boolean;
  completedAt: number | null;
};

export type MockAdOptions = {
  outcome?: MockAdOutcome;
  durationMs?: number;
  onTick?: (remainingMs: number) => void;
};

let receiptSequence = 0;

export function playMockRewardedAd(options: MockAdOptions = {}): Promise<MockAdReceipt> {
  const durationMs = Math.max(0, Math.min(60_000, Math.floor(options.durationMs ?? 5_000)));
  const outcome = options.outcome ?? "complete";

  return new Promise((resolve) => {
    const startedAt = Date.now();
    const tick = () => {
      const remainingMs = Math.max(0, durationMs - (Date.now() - startedAt));
      options.onTick?.(remainingMs);
      if (remainingMs > 0) {
        globalThis.setTimeout(tick, Math.min(100, remainingMs));
        return;
      }
      const completed = outcome === "complete";
      resolve({
        id: "mock-reward-" + (++receiptSequence),
        provider: "mock",
        completed,
        completedAt: completed ? Date.now() : null,
      });
    };
    tick();
  });
}

/** Test-only deterministic result factory; no playback or reward side effect. */
export function createMockAdReceipt(outcome: MockAdOutcome, id = "mock-test-receipt"): MockAdReceipt {
  return {
    id,
    provider: "mock",
    completed: outcome === "complete",
    completedAt: outcome === "complete" ? 1 : null,
  };
}
