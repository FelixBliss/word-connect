import { Capacitor, registerPlugin } from "@capacitor/core";

type AdResult = { shown?: boolean; completed?: boolean; reason?: string };
interface UnityAdsBridgePlugin {
  initialize(): Promise<void>;
  showInterstitial(): Promise<AdResult>;
  showRewarded(): Promise<AdResult>;
  showBanner(): Promise<void>;
  hideBanner(): Promise<void>;
}

const UnityAdsBridge = registerPlugin<UnityAdsBridgePlugin>("UnityAdsBridge");

export const isUnityAdsAvailable = () => Capacitor.getPlatform() === "android";

function withTimeout<T>(operation: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(label)), timeoutMs);
    operation.then(
      (value) => { window.clearTimeout(timer); resolve(value); },
      (error: unknown) => { window.clearTimeout(timer); reject(error); },
    );
  });
}

// Serialize banner operations so a delayed initialization cannot show a banner
// after a screen has already requested that it be hidden.
let bannerQueue: Promise<void> = Promise.resolve();
function queueBannerOperation(operation: () => Promise<void>): Promise<void> {
  const result = bannerQueue.then(operation, operation);
  bannerQueue = result.catch(() => undefined);
  return result;
}

export async function initializeUnityAds(): Promise<boolean> {
  if (!isUnityAdsAvailable()) return false;
  await withTimeout(UnityAdsBridge.initialize(), 12_000, "Unity Ads initialization timed out.");
  return true;
}

export async function showUnityInterstitial(): Promise<boolean> {
  if (!isUnityAdsAvailable()) return false;
  return withTimeout((async () => {
    await initializeUnityAds();
    const result = await UnityAdsBridge.showInterstitial();
    return result.shown === true;
  })(), 35_000, "Unity interstitial timed out.");
}

export async function showUnityRewarded(): Promise<boolean> {
  if (!isUnityAdsAvailable()) return false;
  return withTimeout((async () => {
    await initializeUnityAds();
    const result = await UnityAdsBridge.showRewarded();
    return result.completed === true;
  })(), 65_000, "Unity rewarded ad timed out.");
}

export function showUnityBanner(): Promise<void> {
  if (!isUnityAdsAvailable()) return Promise.resolve();
  return queueBannerOperation(async () => {
    await initializeUnityAds();
    await UnityAdsBridge.showBanner();
  });
}

export function hideUnityBanner(): Promise<void> {
  if (!isUnityAdsAvailable()) return Promise.resolve();
  return queueBannerOperation(async () => {
    await withTimeout(UnityAdsBridge.hideBanner(), 12_000, "Unity banner hide timed out.");
  });
}
