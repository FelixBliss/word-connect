import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { hideUnityBanner, isUnityAdsAvailable, showUnityBanner, showUnityRewarded } from "../ads/unityAds";
import "./temporary-ads.css";

/** Native Unity banner. The Android bridge reserves its 50dp footer so it never covers game controls. */
export function HouseBanner({ placement }: { placement: "home" | "arena" }) {
  useEffect(() => {
    if (!isUnityAdsAvailable()) return;

    // Never initialize the native Unity SDK during the splash-to-home startup.
    // Wait until the player has interacted with the app, then allow the screen
    // to settle before requesting the optional banner.
    let cancelled = false;
    let timer: number | undefined;
    const requestBanner = () => {
      window.removeEventListener("pointerdown", requestBanner);
      window.removeEventListener("keydown", requestBanner);
      timer = window.setTimeout(() => {
        if (!cancelled) void showUnityBanner().catch(() => undefined);
      }, 2500);
    };

    window.addEventListener("pointerdown", requestBanner, { once: true });
    window.addEventListener("keydown", requestBanner, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("pointerdown", requestBanner);
      window.removeEventListener("keydown", requestBanner);
      if (timer !== undefined) window.clearTimeout(timer);
      void hideUnityBanner().catch(() => undefined);
    };
  }, [placement]);

  if (!isUnityAdsAvailable()) return null;
  return <div className={"unity-banner-slot unity-banner-" + placement} aria-label="Advertisement" />;
}

/** Store offer: the coin reward is granted only after Unity confirms a completed rewarded video. */
export function HouseRewardedAd({ available, onComplete }: { available: boolean; onComplete: () => void }) {
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  if (!isUnityAdsAvailable()) return null;

  const watch = async () => {
    if (loading || !available) return;
    setLoading(true);
    setNotice("");
    try {
      const completed = await showUnityRewarded();
      if (completed) onComplete();
      else setNotice("No completed ad. You have not received a reward.");
    } catch {
      setNotice("Ad unavailable right now. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <article className="house-reward-card">
      <div className="house-reward-icon" aria-hidden="true">◉</div>
      <div className="house-reward-copy">
        <span className="house-ad-label">OPTIONAL REWARDED AD</span>
        <strong>Earn 500 bonus coins</strong>
        <small>{available ? "Watch a video to completion and collect coins." : "You have reached this week's reward limit."}</small>
        {notice && <small role="status">{notice}</small>}
      </div>
      <button type="button" disabled={!available || loading} onClick={() => void watch()}>
        {loading ? "LOADING AD…" : "WATCH ADS FOR 500 COINS"}
      </button>
    </article>
  );
}

/** Full-screen opt-in rewarded flow used for recovery and one-use gameplay actions. */
export function HouseRecoveryAd({ onComplete, onCancel }: { onComplete: () => void; onCancel: () => void }) {
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  const watch = async () => {
    if (loading) return;
    setLoading(true);
    setNotice("");
    try {
      const completed = await showUnityRewarded();
      if (completed) onComplete();
      else setNotice("The ad was not completed. No reward was granted.");
    } catch {
      setNotice("Ad unavailable right now. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="house-ad-backdrop house-ad-fullscreen" role="presentation">
      <section className="house-reward-modal" role="dialog" aria-modal="true" aria-labelledby="unity-reward-title">
        <span className="house-ad-label">OPTIONAL UNITY REWARDED AD</span>
        <div className="house-reward-art" aria-hidden="true"><span>CONNECT</span><i>✦</i></div>
        <p className="house-ad-eyebrow">YOUR CHOICE</p>
        <h2 id="unity-reward-title">Watch an ad to continue?</h2>
        <p>Your reward is granted only after Unity confirms that the video was completed.</p>
        {!isUnityAdsAvailable() && <p role="status">Rewarded ads are available in the Android app.</p>}
        {notice && <p role="status">{notice}</p>}
        <button type="button" className="house-ad-primary" disabled={loading || !isUnityAdsAvailable()} onClick={() => void watch()}>
          {!isUnityAdsAvailable() ? "ANDROID APP ONLY" : loading ? "LOADING AD…" : "WATCH REWARDED AD"}
        </button>
        <button type="button" className="house-ad-skip" disabled={loading} onClick={onCancel}>CANCEL</button>
      </section>
    </div>,
    document.body,
  );
}
