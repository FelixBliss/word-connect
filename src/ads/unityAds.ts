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

export async function initializeUnityAds(): Promise<boolean> {
  if (!isUnityAdsAvailable()) return false;
  await UnityAdsBridge.initialize();
  return true;
}

export async function showUnityInterstitial(): Promise<boolean> {
  if (!isUnityAdsAvailable()) return false;
  await initializeUnityAds();
  const result = await UnityAdsBridge.showInterstitial();
  return result.shown === true;
}

export async function showUnityRewarded(): Promise<boolean> {
  if (!isUnityAdsAvailable()) return false;
  await initializeUnityAds();
  const result = await UnityAdsBridge.showRewarded();
  return result.completed === true;
}

export async function showUnityBanner(): Promise<void> {
  if (!isUnityAdsAvailable()) return;
  await initializeUnityAds();
  await UnityAdsBridge.showBanner();
}

export async function hideUnityBanner(): Promise<void> {
  if (!isUnityAdsAvailable()) return;
  await UnityAdsBridge.hideBanner();
}
