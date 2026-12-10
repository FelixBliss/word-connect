import {
  createInitialEconomyState,
  grantFirstLaunchCoins,
  type EconomyState,
} from "./economy";

export const ECONOMY_SAVE_KEY = "word-connect-economy-v1";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function validNonNegativeInteger(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : 0;
}

/** Normalize saves written before newer economy fields were introduced. */
export function normalizeEconomyState(value: unknown): EconomyState {
  const initial = createInitialEconomyState();
  if (!value || typeof value !== "object") return initial;
  const raw = value as Partial<EconomyState>;
  return {
    ...initial,
    ...raw,
    version: 1,
    coins: validNonNegativeInteger(raw.coins),
    spendableStars: validNonNegativeInteger(raw.spendableStars),
    lifetimeLevelStarsEarned: validNonNegativeInteger(raw.lifetimeLevelStarsEarned),
    lifetimeChallengeStarsEarned: validNonNegativeInteger(raw.lifetimeChallengeStarsEarned),
    lifetimePurchasedStars: validNonNegativeInteger(raw.lifetimePurchasedStars),
    lifetimeCoinsEarned: validNonNegativeInteger(raw.lifetimeCoinsEarned),
    lifetimeCoinsSpent: validNonNegativeInteger(raw.lifetimeCoinsSpent),
    levelBestStars: raw.levelBestStars && typeof raw.levelBestStars === "object" ? raw.levelBestStars : {},
    boosterInventory: raw.boosterInventory && typeof raw.boosterInventory === "object" ? raw.boosterInventory : {},
    ownedCosmetics: Array.isArray(raw.ownedCosmetics) ? raw.ownedCosmetics.filter((id): id is string => typeof id === "string") : [],
    firstLaunchGrantClaimed: raw.firstLaunchGrantClaimed === true,
    claimedRewardIds: Array.isArray(raw.claimedRewardIds) ? raw.claimedRewardIds.filter((id): id is string => typeof id === "string") : [],
    loginLastClaimDate: typeof raw.loginLastClaimDate === "string" ? raw.loginLastClaimDate : "",
    loginClaimedDates: Array.isArray(raw.loginClaimedDates) ? raw.loginClaimedDates.filter((date): date is string => typeof date === "string") : [],
    loginCycleDay: validNonNegativeInteger(raw.loginCycleDay),
    dailyChallengeLastDate: typeof raw.dailyChallengeLastDate === "string" ? raw.dailyChallengeLastDate : "",
    dailyChallengeStreak: validNonNegativeInteger(raw.dailyChallengeStreak),
    coinAdWeekKey: typeof raw.coinAdWeekKey === "string" ? raw.coinAdWeekKey : "",
    coinAdsThisWeek: validNonNegativeInteger(raw.coinAdsThisWeek),
    currentSessionId: typeof raw.currentSessionId === "string" ? raw.currentSessionId : "",
    boosterPurchasesThisSession: Array.isArray(raw.boosterPurchasesThisSession) ? raw.boosterPurchasesThisSession.filter((id): id is string => typeof id === "string") : [],
    gameOverRecoveryUsed: raw.gameOverRecoveryUsed === true,
    firstFreeAssistanceUseClaimed: {
      hint: raw.firstFreeAssistanceUseClaimed?.hint === true,
      meaning: raw.firstFreeAssistanceUseClaimed?.meaning === true,
      reshuffle: raw.firstFreeAssistanceUseClaimed?.reshuffle === true,
    },
  };
}

/** Loads and migrates locally; a new install receives the starter grant exactly once. */
export function loadEconomy(storage: StorageLike): EconomyState {
  let state = createInitialEconomyState();
  try {
    const raw = storage.getItem(ECONOMY_SAVE_KEY);
    if (raw) state = normalizeEconomyState(JSON.parse(raw));
  } catch {
    state = createInitialEconomyState();
  }
  state = grantFirstLaunchCoins(state);
  persistEconomy(storage, state);
  return state;
}

export function persistEconomy(storage: StorageLike, state: EconomyState): void {
  try {
    storage.setItem(ECONOMY_SAVE_KEY, JSON.stringify(state));
  } catch {
    // Keep the current session playable when browser storage is unavailable.
  }
}
