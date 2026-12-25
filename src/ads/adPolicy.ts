/**
 * Product-level ad placement rules. This module is deliberately SDK-agnostic:
 * placement rules are shared by temporary first-party house promotions and any future provider.
 */

export type AdMode = "campaign" | "daily" | "timer" | "computer" | "friend" | "link";
export type BannerPlacement = "home" | "levels" | "store" | "arena";
export type InterstitialContext = {
  completedRoundsSinceAd: number;
  lastInterstitialAt: number | null;
  now: number;
  mode: AdMode;
  gameCompleted: boolean;
};

export const AD_POLICY = {
  interstitialEveryCompletedRounds: 3,
  interstitialCooldownMs: 5 * 60 * 1_000,
  rewardedCoinAmount: 500,
  rewardedCoinsWeeklyLimit: 3,
} as const;

/** Never interrupt active play, a failed round, or a live friend connection. */
export function canShowInterstitial(context: InterstitialContext): boolean {
  if (!context.gameCompleted) return false;
  if (context.mode === "friend" || context.mode === "link") return false;
  if (context.completedRoundsSinceAd < AD_POLICY.interstitialEveryCompletedRounds) return false;
  if (context.lastInterstitialAt !== null) {
    if (context.now < context.lastInterstitialAt) return false;
    if (context.now - context.lastInterstitialAt < AD_POLICY.interstitialCooldownMs) return false;
  }
  return true;
}

/** Arena banners are native bottom-footer ads; Android reserves space so controls remain unobstructed. */
export function isBannerPlacementAllowed(placement: BannerPlacement): boolean {
  return placement === "home" || placement === "levels" || placement === "store" || placement === "arena";
}

/** Rewarded ads are optional and always require an explicit user action. */
export function canOfferRewardedAd(adsWatchedThisWeek: number): boolean {
  return Number.isInteger(adsWatchedThisWeek)
    && adsWatchedThisWeek >= 0
    && adsWatchedThisWeek < AD_POLICY.rewardedCoinsWeeklyLimit;
}
