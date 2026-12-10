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
  /** Test harness control. The UI should use the AbortSignal to cancel playback. */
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
    const receiptId = () => "mock-reward-" + (++receiptSequence);
    const finish = (completed: boolean): void => {
      if (timer !== undefined) globalThis.clearTimeout(timer);
      options.signal?.removeEventListener("abort", abort);
      resolve({
        id: receiptId(),
        provider: "mock",
        completed,
        completedAt: completed ? Date.now() : null,
      });
    };
    const abort = () => finish(false);
    let timer: ReturnType<typeof globalThis.setTimeout> | undefined;
    const startedAt = Date.now();

    if (options.signal?.aborted) {
      finish(false);
      return;
    }
    options.signal?.addEventListener("abort", abort, { once: true });

    const tick = () => {
      const remainingMs = Math.max(0, durationMs - (Date.now() - startedAt));
      options.onTick?.(remainingMs);
      if (remainingMs === 0) {
        finish(outcome === "complete");
        return;
      }
      timer = globalThis.setTimeout(tick, Math.min(100, remainingMs));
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
