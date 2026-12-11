import "./mockRewardedAd.css";
import { useEffect, useState } from "react";
import { playMockRewardedAd, type MockAdReceipt } from "./mockRewardedAd";

export type MockRewardedAdProps = {
  rewardLabel: string;
  durationMs?: number;
  onResult: (receipt: MockAdReceipt) => void;
  onClose: () => void;
};

/**
 * Development-only full-screen ad simulation.
 * It is intentionally branded as a test and cannot display network ads.
 */
export function MockRewardedAd({
  rewardLabel,
  durationMs = 5_000,
  onResult,
  onClose,
}: MockRewardedAdProps) {
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void playMockRewardedAd({
      durationMs,
      signal: controller.signal,
      onTick: (remaining) => {
        if (active) setRemainingMs(remaining);
      },
    }).then((receipt) => {
      if (!active) return;
      setFinished(true);
      onResult(receipt);
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [durationMs, onResult]);

  const seconds = Math.ceil(remainingMs / 1_000);
  const progress = durationMs > 0 ? Math.min(100, 100 - (remainingMs / durationMs) * 100) : 100;

  return (
    <section className="mock-ad-overlay" role="dialog" aria-modal="true" aria-labelledby="mock-ad-title">
      <div className="mock-ad-card">
        <div className="mock-ad-topline">
          <span className="mock-ad-label">TEST AD · SIMULATION</span>
          <span className="mock-ad-provider">NO NETWORK</span>
        </div>
        <div className="mock-ad-stage" aria-label="Simulated advertisement playback">
          <div className="mock-ad-orbit orbit-a" />
          <div className="mock-ad-orbit orbit-b" />
          <div className="mock-ad-play">▶</div>
          <span className="mock-ad-watermark">MOCK</span>
        </div>
        <h2 id="mock-ad-title">Rewarded ad test</h2>
        <p>This is a simulated ad experience. No advertiser is contacted and no revenue is generated.</p>
        <div className="mock-ad-progress" role="progressbar" aria-label="Simulated ad progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
          <span style={{ width: progress + "%" }} />
        </div>
        <div className="mock-ad-status" aria-live="polite">
          {finished ? "Simulation complete" : "Reward unlocks after " + seconds + "s"}
        </div>
        <strong className="mock-ad-reward">Reward: {rewardLabel}</strong>
        <button type="button" className="mock-ad-cancel" onClick={onClose}>Cancel test ad</button>
      </div>
    </section>
  );
}
