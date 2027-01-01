import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { hideUnityBanner, isUnityAdsAvailable, showUnityBanner, showUnityRewarded } from "../ads/unityAds";
import "./temporary-ads.css";

// Keep the native banner alive while the user moves between screens. Each screen
// owns a short-lived slot, but the native WebView must not be detached/re-attached
// for every route transition (that is what produces the visible black flash).
let bannerUsers = 0;
let bannerShowTimer: number | null = null;
let bannerHideTimer: number | null = null;
let bannerVisible = false;

/** Native Unity banner. It waits 2.5 seconds, then survives quick screen changes. */
export function HouseBanner({ placement }: { placement: "home" | "levels" | "store" }) {
  useEffect(() => {
    if (!isUnityAdsAvailable()) return;
    bannerUsers += 1;
    if (bannerHideTimer !== null) {
      window.clearTimeout(bannerHideTimer);
      bannerHideTimer = null;
    }
    if (!bannerVisible && bannerShowTimer === null) {
      bannerShowTimer = window.setTimeout(() => {
        bannerShowTimer = null;
        if (bannerUsers > 0 && document.visibilityState === "visible") {
          void showUnityBanner().then(() => { bannerVisible = true; }).catch(() => { bannerVisible = false; });
        }
      }, 2500);
    }
    return () => {
      bannerUsers = Math.max(0, bannerUsers - 1);
      if (bannerUsers === 0) {
        if (bannerShowTimer !== null) {
          window.clearTimeout(bannerShowTimer);
          bannerShowTimer = null;
        }
        // A new screen cancels this timer, so quick navigation never hides/reloads
        // the native banner. Hide only after the app has left ad-supported screens.
        bannerHideTimer = window.setTimeout(() => {
          bannerHideTimer = null;
          if (bannerUsers === 0) {
            void hideUnityBanner().finally(() => { bannerVisible = false; });
          }
        }, 3000);
      }
    };
  }, []);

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
        {loading ? "LOADING…" : "WATCH"}
      </button>
    </article>
  );
}

/** Full-screen opt-in rewarded flow used for recovery and one-use gameplay actions. */
export function HouseRecoveryAd({ onComplete, onCancel }: { onComplete: () => void; onCancel: () => void }) {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  const watch = async () => {
    if (loading) return;
    setLoading(true);
    setNotice("");
    try {
      const completed = await showUnityRewarded();
      // Android Back can dismiss this component while Unity is still resolving.
      // A late callback must not grant a reward after the player has cancelled.
      if (!mounted.current) return;
      if (completed) onComplete();
      else setNotice("The ad was not completed. No reward was granted.");
    } catch {
      if (mounted.current) setNotice("Ad unavailable right now. Please try again later.");
    } finally {
      if (mounted.current) setLoading(false);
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
