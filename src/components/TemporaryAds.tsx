import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import "./temporary-ads.css";

type HouseCampaign = {
  eyebrow: string;
  title: string;
  description: string;
  action: string;
  mark: string;
};

const CAMPAIGNS: HouseCampaign[] = [
  {
    eyebrow: "WORD CONNECT · DAILY",
    title: "A fresh word challenge awaits.",
    description: "Keep your streak alive with a new puzzle every day.",
    action: "DISCOVER",
    mark: "✦",
  },
  {
    eyebrow: "WORD CONNECT · STORE",
    title: "Make your cosmic style yours.",
    description: "Explore themes, boosters and rewards in the Store.",
    action: "EXPLORE",
    mark: "★",
  },
];

export function HouseBanner({ placement, onAction }: { placement: "home" | "store"; onAction: () => void }) {
  const campaign = CAMPAIGNS[placement === "home" ? 0 : 1];
  return (
    <aside className={"house-banner house-banner-" + placement} aria-label="Word Connect promotion">
      <span className="house-ad-label">WORD CONNECT SPOTLIGHT</span>
      <span className="house-banner-mark" aria-hidden="true">{campaign.mark}</span>
      <div className="house-banner-copy">
        <strong>{campaign.title}</strong>
        <small>{campaign.description}</small>
      </div>
      <button type="button" onClick={onAction}>{campaign.action}<span aria-hidden="true"> →</span></button>
    </aside>
  );
}

export function HouseInterstitial({ onClose, onAction }: { onClose: () => void; onAction: () => void }) {
  return (
    <div className="house-ad-backdrop" role="presentation">
      <section className="house-interstitial" role="dialog" aria-modal="true" aria-labelledby="house-interstitial-title">
        <span className="house-ad-label">WORD CONNECT SPOTLIGHT · PROMOTION</span>
        <button type="button" className="house-ad-close" aria-label="Close promotion" onClick={onClose}>×</button>
        <div className="house-interstitial-art" aria-hidden="true"><span>W</span><i>✦</i><b>✧</b></div>
        <p className="house-ad-eyebrow">TAKE A QUICK BREAK</p>
        <h2 id="house-interstitial-title">Your next word adventure is ready.</h2>
        <p>Try the Daily Challenge for a fresh puzzle and another chance to build your streak.</p>
        <button type="button" className="house-ad-primary" onClick={onAction}>OPEN DAILY CHALLENGE</button>
        <button type="button" className="house-ad-skip" onClick={onClose}>Continue to the game</button>
      </section>
    </div>
  );
}

export function HouseRewardedAd({ available, onComplete }: { available: boolean; onComplete: () => void }) {
  const [open, setOpen] = useState(false);
  const [seconds, setSeconds] = useState(10);
  const [completed, setCompleted] = useState(false);

  // A rewarded spotlight is a true full-screen modal: the app behind it is inert
  // and cannot scroll or receive pointer/keyboard interaction while it runs.
  useEffect(() => {
    if (!open) return;
    const appRoot = document.getElementById("root");
    const previousOverflow = document.body.style.overflow;
    const previousInert = appRoot?.inert ?? false;
    document.body.style.overflow = "hidden";
    if (appRoot) appRoot.inert = true;
    return () => {
      document.body.style.overflow = previousOverflow;
      if (appRoot) appRoot.inert = previousInert;
    };
  }, [open]);

  useEffect(() => {
    if (!open || seconds <= 0 || completed) return;
    const timer = window.setTimeout(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [open, completed, seconds]);

  useEffect(() => {
    if (!open || seconds !== 0 || completed) return;
    setCompleted(true);
    onComplete();
    // The spotlight ends with its timer. It does not leave a success panel or
    // Store controls exposed beneath it; the Store returns only after dismissal.
    setOpen(false);
  }, [open, seconds, completed, onComplete]);

  if (!open) {
    return (
      <article className="house-reward-card">
        <div className="house-reward-icon" aria-hidden="true">◉</div>
        <div className="house-reward-copy">
          <span className="house-ad-label">OPTIONAL REWARD</span>
          <strong>Earn 500 bonus coins</strong>
          <small>{available ? "View a short Word Connect spotlight to collect coins." : "You've reached this week's spotlight reward limit."}</small>
        </div>
        <button type="button" disabled={!available} onClick={() => { setSeconds(10); setCompleted(false); setOpen(true); }}>VIEW</button>
      </article>
    );
  }

  return createPortal(
    <div className="house-ad-backdrop house-ad-fullscreen" role="presentation">
      <section className="house-reward-modal" role="dialog" aria-modal="true" aria-labelledby="house-reward-title">
        <span className="house-ad-label">WORD CONNECT SPOTLIGHT</span>
        <div className="house-reward-art" aria-hidden="true"><span>CONNECT</span><i>✦</i></div>
        <p className="house-ad-eyebrow">A LITTLE MORE COSMOS</p>
        <h2 id="house-reward-title">Keep your word streak shining.</h2>
        <p>Explore a new puzzle every day, discover words and collect rewards as you play.</p>
        <div className="house-reward-progress" role="status" aria-live="off">
          <span style={{ width: ((10 - seconds) * 10) + "%" }} />
          <small>Spotlight ends in {seconds}s</small>
        </div>
      </section>
    </div>,
    document.body,
  );
}

/** Temporary local rewarded-ad preview used by the Game Over recovery flow. */
export function HouseRecoveryAd({ onComplete, onCancel }: { onComplete: () => void; onCancel: () => void }) {
  const [seconds, setSeconds] = useState(10);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (seconds <= 0 || completed) return;
    const timer = window.setTimeout(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds, completed]);

  useEffect(() => {
    if (seconds !== 0 || completed) return;
    setCompleted(true);
    onComplete();
  }, [seconds, completed, onComplete]);

  return (
    <div className="house-ad-backdrop" role="presentation">
      <section className="house-reward-modal" role="dialog" aria-modal="true" aria-labelledby="house-recovery-title">
        <span className="house-ad-label">WORD CONNECT · TEST REWARDED AD</span>
        <button type="button" className="house-ad-close" aria-label="Close promotion" onClick={onCancel}>×</button>
        <div className="house-reward-art" aria-hidden="true"><span>CONNECT</span><i>✦</i></div>
        <p className="house-ad-eyebrow">OPTIONAL RECOVERY</p>
        <h2 id="house-recovery-title">Keep your progress.</h2>
        <p>Complete this short test spotlight to recover without spending coins.</p>
        <div className="house-reward-progress" role="status">
          <span style={{ width: ((10 - seconds) * 10) + "%" }} />
          <small>{seconds > 0 ? "Recovery unlocks in " + seconds + "s" : "Completing…"}</small>
        </div>
        <button type="button" className="house-ad-skip" onClick={onCancel}>CLOSE · NO RECOVERY</button>
      </section>
    </div>
  );
}
