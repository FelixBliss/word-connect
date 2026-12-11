/**
 * Development-only rewarded-ad simulator. No network calls or ad SDKs.
 * Production adapters must be separate and explicitly selected by configuration.
 */
export type MockAdOutcome = "complete" | "fail" | "cancel";
export type MockAdReceipt = {
  id: string;
  provider: "mock";
  outcome: MockAdOutcome;
  completed: boolean;
  completedAt: number | null;
};
export type MockAdOptions = {
  outcome?: Exclude<MockAdOutcome, "cancel">;
  durationMs?: number;
  signal?: AbortSignal;
  onTick?: (remainingMs: number) => void;
};
let receiptSequence = 0;

export function playMockRewardedAd(options: MockAdOptions = {}): Promise<MockAdReceipt> {
  const durationMs = Math.max(0, Math.min(60_000, Math.floor(options.durationMs ?? 5_000)));
  const outcome = options.outcome ?? "complete";
  return new Promise((resolve) => {
    let timer: ReturnType<typeof globalThis.setTimeout> | undefined;
    let settled = false;
    const finish = (finalOutcome: MockAdOutcome) => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) globalThis.clearTimeout(timer);
      options.signal?.removeEventListener("abort", abort);
      const completed = finalOutcome === "complete";
      resolve({
        id: "mock-reward-" + (++receiptSequence),
        provider: "mock",
        outcome: finalOutcome,
        completed,
        completedAt: completed ? Date.now() : null,
      });
    };
    const abort = () => finish("cancel");
    const startedAt = Date.now();
    if (options.signal?.aborted) {
      finish("cancel");
      return;
    }
    options.signal?.addEventListener("abort", abort, { once: true });
    const tick = () => {
      if (settled) return;
      const remainingMs = Math.max(0, durationMs - (Date.now() - startedAt));
      options.onTick?.(remainingMs);
      if (remainingMs === 0) {
        finish(outcome);
        return;
      }
      timer = globalThis.setTimeout(tick, Math.min(100, remainingMs));
    };
    tick();
  });
}

export function createMockAdReceipt(outcome: MockAdOutcome, id = "mock-test-receipt"): MockAdReceipt {
  return {
    id,
    provider: "mock",
    outcome,
    completed: outcome === "complete",
    completedAt: outcome === "complete" ? 1 : null,
  };
}
