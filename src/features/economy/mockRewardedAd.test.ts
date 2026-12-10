import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockAdReceipt, playMockRewardedAd } from "./mockRewardedAd";

afterEach(() => vi.useRealTimers());

describe("mock rewarded ad adapter", () => {
  it("returns a completed mock receipt only after the simulated duration", async () => {
    vi.useFakeTimers();
    const pending = playMockRewardedAd({ durationMs: 1_000 });
    await vi.advanceTimersByTimeAsync(1_000);
    const receipt = await pending;
    expect(receipt.provider).toBe("mock");
    expect(receipt.completed).toBe(true);
    expect(receipt.outcome).toBe("complete");
    expect(receipt.completedAt).not.toBeNull();
  });

  it("does not report a reward for a failed mock ad", async () => {
    vi.useFakeTimers();
    const pending = playMockRewardedAd({ durationMs: 500, outcome: "fail" });
    await vi.advanceTimersByTimeAsync(500);
    const receipt = await pending;
    expect(receipt.completed).toBe(false);
    expect(receipt.outcome).toBe("fail");
    expect(receipt.completedAt).toBeNull();
  });

  it("cancels immediately and does not award a reward", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const pending = playMockRewardedAd({ durationMs: 5_000, signal: controller.signal });
    controller.abort();
    const receipt = await pending;
    expect(receipt.completed).toBe(false);
    expect(receipt.outcome).toBe("cancel");
    expect(receipt.completedAt).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("handles an already-aborted signal", async () => {
    const controller = new AbortController();
    controller.abort();
    const receipt = await playMockRewardedAd({ signal: controller.signal });
    expect(receipt.completed).toBe(false);
    expect(receipt.outcome).toBe("cancel");
  });

  it("provides deterministic test receipts without playback", () => {
    expect(createMockAdReceipt("complete", "receipt-1")).toMatchObject({
      id: "receipt-1", provider: "mock", outcome: "complete", completed: true,
    });
    expect(createMockAdReceipt("fail", "receipt-2")).toMatchObject({
      id: "receipt-2", provider: "mock", outcome: "fail", completed: false, completedAt: null,
    });
  });
});
