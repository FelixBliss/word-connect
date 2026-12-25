import { describe, expect, it } from "vitest";
import {
  AD_POLICY,
  canOfferRewardedAd,
  canShowInterstitial,
  isBannerPlacementAllowed,
} from "./adPolicy";

describe("ad placement policy", () => {
  const base = {
    completedRoundsSinceAd: AD_POLICY.interstitialEveryCompletedRounds,
    lastInterstitialAt: null,
    now: 600_000,
    mode: "campaign" as const,
    gameCompleted: true,
  };

  it("allows an interstitial only after a completed game and frequency threshold", () => {
    expect(canShowInterstitial(base)).toBe(true);
    expect(canShowInterstitial({ ...base, gameCompleted: false })).toBe(false);
    expect(canShowInterstitial({ ...base, completedRoundsSinceAd: 2 })).toBe(false);
  });

  it("enforces a five-minute cooldown and rejects clock rollback", () => {
    expect(canShowInterstitial({ ...base, lastInterstitialAt: 300_001 })).toBe(false);
    expect(canShowInterstitial({ ...base, lastInterstitialAt: 300_000 })).toBe(true);
    expect(canShowInterstitial({ ...base, lastInterstitialAt: 700_000 })).toBe(false);
  });

  it("never interrupts friend or link matches", () => {
    expect(canShowInterstitial({ ...base, mode: "friend" })).toBe(false);
    expect(canShowInterstitial({ ...base, mode: "link" })).toBe(false);
  });

  it("allows banners on home, store, levels and the reserved arena footer", () => {
    expect(isBannerPlacementAllowed("home")).toBe(true);
    expect(isBannerPlacementAllowed("levels")).toBe(true);
    expect(isBannerPlacementAllowed("store")).toBe(true);
    expect(isBannerPlacementAllowed("arena")).toBe(true);
  });

  it("limits optional rewarded ads to three per week", () => {
    expect(canOfferRewardedAd(0)).toBe(true);
    expect(canOfferRewardedAd(2)).toBe(true);
    expect(canOfferRewardedAd(3)).toBe(false);
    expect(canOfferRewardedAd(-1)).toBe(false);
    expect(canOfferRewardedAd(1.5)).toBe(false);
  });
});
