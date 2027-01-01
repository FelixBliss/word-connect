import { useEffect, useState } from "react";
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
export function HouseBanner({ placement }: { placement: "home" | "levels" | "store" | "arena" }) {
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
