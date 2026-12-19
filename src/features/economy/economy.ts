/**
 * Pure economy domain rules shared by the game, Store, and local persistence.
 * No advertising SDK, UI, clock access, or browser API belongs here.
 */

export const ECONOMY_RULES = {
  version: 1,
  starterCoins: 50,
  requiredWordCoins: 10,
  bonusWordCoins: 5,
  wrongAnswerPenalty: 10,
  replayRewardPercent: 10,
  starThresholdPercent: { one: 50, two: 70, three: 100 },
  zeroStarProgressionCost: 300,
  gameOverRecoveryCost: 250,
  coinAdReward: 500,
  coinAdWeeklyLimit: 3,
  starCoinCost: 1_000,
  cosmeticCoinCost: 5_000,
  boosterCoinCost: 10_000,
  dailyLoginCoins: [20, 30, 40, 50, 60, 80, 120],
  dailyMissionCoins: { easy: 20, medium: 30, hard: 40 },
  dailyMissionMaxPerDay: 3,
  dailyChallengeCoins: 100,
  challengeStreakCoins: { 3: 50, 7: 150, 14: 350, 30: 750 },
} as const;

export type BoosterId = string;
export type MissionDifficulty = keyof typeof ECONOMY_RULES.dailyMissionCoins;
export type StarRating = 0 | 1 | 2 | 3;

export type EconomyState = {
  version: 1;
  coins: number;
  spendableStars: number;
  /** One-time first-use freebies; persisted across levels, restarts and app sessions. */
  freeHintUsed: boolean;
  freeShuffleUsed: boolean;
  /** Best historical campaign rating per level. Never reduced by spending stars. */
  levelBestStars: Record<string, StarRating>;
  lifetimeLevelStarsEarned: number;
  lifetimeChallengeStarsEarned: number;
  lifetimePurchasedStars: number;
  lifetimeCoinsEarned: number;
  lifetimeCoinsSpent: number;
  boosterInventory: Record<BoosterId, number>;
  ownedCosmetics: string[];
  equippedCosmetic: string;
  firstLaunchGrantClaimed: boolean;
  claimedRewardIds: string[];
  loginLastClaimDate: string;
  loginClaimedDates: string[];
  loginCycleDay: number;
  dailyChallengeLastDate: string;
  dailyChallengeStreak: number;
  coinAdWeekKey: string;
  coinAdsThisWeek: number;
  currentSessionId: string;
  boosterPurchasesThisSession: BoosterId[];
};

export type EconomyResult = {
  ok: boolean;
  state: EconomyState;
  reason?: "invalid-amount" | "insufficient-coins" | "insufficient-stars" | "already-claimed" | "limit-reached" | "already-owned" | "not-inventory" | "already-purchased-this-session" | "not-verified";
};

export type PerformanceResult = {
  targetCoins: number;
  requiredCoinsEarned: number;
  wrongAnswerPenalty: number;
  netPerformanceCoins: number;
  performancePercent: number;
  stars: StarRating;
};

const integer = (value: number): number =>
  Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;

export function createInitialEconomyState(): EconomyState {
  return {
    version: 1,
    coins: 0,
    spendableStars: 0,
    freeHintUsed: false,
    freeShuffleUsed: false,
    levelBestStars: {},
    lifetimeLevelStarsEarned: 0,
    lifetimeChallengeStarsEarned: 0,
    lifetimePurchasedStars: 0,
    lifetimeCoinsEarned: 0,
    lifetimeCoinsSpent: 0,
    boosterInventory: {},
    ownedCosmetics: [],
    equippedCosmetic: "nebula",
    firstLaunchGrantClaimed: false,
    claimedRewardIds: [],
    loginLastClaimDate: "",
    loginClaimedDates: [],
    loginCycleDay: 0,
    dailyChallengeLastDate: "",
    dailyChallengeStreak: 0,
    coinAdWeekKey: "",
    coinAdsThisWeek: 0,
    currentSessionId: "",
    boosterPurchasesThisSession: [],
  };
}

function addCoins(state: EconomyState, amount: number): EconomyState {
  const coins = integer(amount);
  if (coins === 0) return state;
  return {
    ...state,
    coins: state.coins + coins,
    lifetimeCoinsEarned: state.lifetimeCoinsEarned + coins,
  };
}

function spendCoins(state: EconomyState, amount: number): EconomyResult {
  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount <= 0) {
    return { ok: false, state, reason: "invalid-amount" };
  }
  if (state.coins < amount) return { ok: false, state, reason: "insufficient-coins" };
  return {
    ok: true,
    state: {
      ...state,
      coins: state.coins - amount,
      lifetimeCoinsSpent: state.lifetimeCoinsSpent + amount,
    },
  };
}

export function grantFirstLaunchCoins(state: EconomyState): EconomyState {
  if (state.firstLaunchGrantClaimed) return state;
  const granted = addCoins(state, ECONOMY_RULES.starterCoins);
  return { ...granted, firstLaunchGrantClaimed: true };
}

/** Parse persisted economy data defensively; older economy saves gain safe defaults. */
export function parseEconomyState(raw: string | null): EconomyState {
  if (!raw) return grantFirstLaunchCoins(createInitialEconomyState());
  try {
    const value = JSON.parse(raw) as Partial<EconomyState>;
    const base = createInitialEconomyState();
    const safeCount = (input: unknown) => Number.isFinite(Number(input)) ? Math.max(0, Math.floor(Number(input))) : 0;
    const safeStrings = (input: unknown) => Array.isArray(input) ? [...new Set(input.filter((item): item is string => typeof item === "string" && item.length <= 160))] : [];
    const levelBestStars: Record<string, StarRating> = {};
    if (value.levelBestStars && typeof value.levelBestStars === "object" && !Array.isArray(value.levelBestStars)) {
      for (const [key, rating] of Object.entries(value.levelBestStars)) {
        if (/^[1-9]\d{0,4}$/.test(key)) levelBestStars[key] = Math.min(3, safeCount(rating)) as StarRating;
      }
    }
    const inventory: Record<string, number> = {};
    if (value.boosterInventory && typeof value.boosterInventory === "object" && !Array.isArray(value.boosterInventory)) {
      for (const [key, quantity] of Object.entries(value.boosterInventory)) {
        const count = safeCount(quantity);
        if (/^[a-z0-9-]{1,80}$/.test(key) && count > 0) inventory[key] = count;
      }
    }
    const parsed: EconomyState = {
      ...base,
      coins: safeCount(value.coins),
      spendableStars: safeCount(value.spendableStars),
      freeHintUsed: value.freeHintUsed === true,
      freeShuffleUsed: value.freeShuffleUsed === true,
      levelBestStars,
      lifetimeLevelStarsEarned: safeCount(value.lifetimeLevelStarsEarned),
      lifetimeChallengeStarsEarned: safeCount(value.lifetimeChallengeStarsEarned),
      lifetimePurchasedStars: safeCount(value.lifetimePurchasedStars),
      lifetimeCoinsEarned: safeCount(value.lifetimeCoinsEarned),
      lifetimeCoinsSpent: safeCount(value.lifetimeCoinsSpent),
      boosterInventory: inventory,
      ownedCosmetics: safeStrings(value.ownedCosmetics).filter((id) => /^[a-z0-9-]{1,80}$/.test(id)),
      equippedCosmetic: typeof value.equippedCosmetic === "string" && /^[a-z0-9-]{1,80}$/.test(value.equippedCosmetic) ? value.equippedCosmetic : "nebula",
      firstLaunchGrantClaimed: value.firstLaunchGrantClaimed === true,
      claimedRewardIds: safeStrings(value.claimedRewardIds),
      loginLastClaimDate: typeof value.loginLastClaimDate === "string" ? value.loginLastClaimDate : "",
      loginClaimedDates: safeStrings(value.loginClaimedDates),
      loginCycleDay: Math.min(7, safeCount(value.loginCycleDay)),
      dailyChallengeLastDate: typeof value.dailyChallengeLastDate === "string" ? value.dailyChallengeLastDate : "",
      dailyChallengeStreak: safeCount(value.dailyChallengeStreak),
      coinAdWeekKey: typeof value.coinAdWeekKey === "string" ? value.coinAdWeekKey : "",
      coinAdsThisWeek: safeCount(value.coinAdsThisWeek),
      currentSessionId: typeof value.currentSessionId === "string" ? value.currentSessionId : "",
      boosterPurchasesThisSession: safeStrings(value.boosterPurchasesThisSession),
    };
    return parsed.firstLaunchGrantClaimed ? parsed : grantFirstLaunchCoins(parsed);
  } catch {
    return grantFirstLaunchCoins(createInitialEconomyState());
  }
}

export function wordCoinValue(kind: "required" | "bonus"): number {
  return kind === "required" ? ECONOMY_RULES.requiredWordCoins : ECONOMY_RULES.bonusWordCoins;
}

/** Credits one accepted word; duplicate detection remains the puzzle engine's responsibility. */
export function awardWordCoins(state: EconomyState, kind: "required" | "bonus"): EconomyState {
  return addCoins(state, wordCoinValue(kind));
}

/** Credits a word reward once for a stable puzzle/mode/word identifier. */
export function awardWordCoinsOnce(
  state: EconomyState,
  rewardId: string,
  kind: "required" | "bonus",
): EconomyState {
  const id = rewardId.trim();
  if (!id || id.length > 160) return state;
  const claimId = `word:${id}`;
  if (state.claimedRewardIds.includes(claimId)) return state;
  const awarded = awardWordCoins(state, kind);
  return { ...awarded, claimedRewardIds: [...awarded.claimedRewardIds, claimId] };
}

/** Replay earnings are credited only after a successful replay completion. */
export function replayCoinReward(eligibleCoins: number, replayCompleted: boolean): number {
  if (!replayCompleted) return 0;
  return Math.floor((integer(eligibleCoins) * ECONOMY_RULES.replayRewardPercent) / 100);
}

/** Replay rewards enter the wallet only after the caller confirms successful completion. */
export function awardReplayCoins(state: EconomyState, eligibleCoins: number, replayCompleted: boolean): EconomyState {
  return addCoins(state, replayCoinReward(eligibleCoins, replayCompleted));
}

/**
 * Required-word performance only. Bonus words are deliberately not accepted here.
 * Game Over is a separate mistake-limit decision made by the caller.
 */
export function calculateRequiredPerformance(
  requiredWordCount: number,
  requiredWordsFound: number,
  wrongSubmissions: number,
): PerformanceResult {
  const count = integer(requiredWordCount);
  const found = Math.min(count, integer(requiredWordsFound));
  const mistakes = integer(wrongSubmissions);
  const targetCoins = count * ECONOMY_RULES.requiredWordCoins;
  const requiredCoinsEarned = found * ECONOMY_RULES.requiredWordCoins;
  const wrongAnswerPenalty = mistakes * ECONOMY_RULES.wrongAnswerPenalty;
  const netPerformanceCoins = requiredCoinsEarned - wrongAnswerPenalty;
  const performancePercent = targetCoins > 0
    ? Math.max(0, (netPerformanceCoins / targetCoins) * 100)
    : 0;
  const thresholds = ECONOMY_RULES.starThresholdPercent;
  const stars: StarRating = performancePercent >= thresholds.three
    ? 3
    : performancePercent >= thresholds.two
      ? 2
      : performancePercent >= thresholds.one
        ? 1
        : 0;
  return {
    targetCoins,
    requiredCoinsEarned,
    wrongAnswerPenalty,
    netPerformanceCoins,
    performancePercent,
    stars,
  };
}

/** Record the best rating and credit only a genuine improvement in spendable stars. */
export function recordLevelStars(
  state: EconomyState,
  levelId: string,
  rating: StarRating,
): EconomyState {
  if (!levelId.trim()) return state;
  const key = levelId.trim();
  const previous = state.levelBestStars[key] ?? 0;
  const nextBest = Math.max(previous, rating) as StarRating;
  const additional = nextBest - previous;
  if (additional === 0) return state;
  return {
    ...state,
    levelBestStars: { ...state.levelBestStars, [key]: nextBest },
    spendableStars: state.spendableStars + additional,
    lifetimeLevelStarsEarned: state.lifetimeLevelStarsEarned + additional,
  };
}

export function beginEconomySession(state: EconomyState, sessionId: string): EconomyState {
  if (!sessionId.trim() || state.currentSessionId === sessionId) return state;
  return { ...state, currentSessionId: sessionId, boosterPurchasesThisSession: [] };
}

export function buyStars(state: EconomyState, count: number): EconomyResult {
  if (!Number.isInteger(count) || count < 1) return { ok: false, state, reason: "invalid-amount" };
  const cost = count * ECONOMY_RULES.starCoinCost;
  const payment = spendCoins(state, cost);
  if (!payment.ok) return payment;
  return {
    ok: true,
    state: {
      ...payment.state,
      spendableStars: payment.state.spendableStars + count,
      lifetimePurchasedStars: payment.state.lifetimePurchasedStars + count,
    },
  };
}

export function spendStars(state: EconomyState, count: number): EconomyResult {
  if (!Number.isInteger(count) || count < 1) return { ok: false, state, reason: "invalid-amount" };
  if (state.spendableStars < count) return { ok: false, state, reason: "insufficient-stars" };
  return { ok: true, state: { ...state, spendableStars: state.spendableStars - count } };
}

/** The first hint is free once per player profile; later uses cost one star. */
export function consumeHint(state: EconomyState): EconomyResult {
  if (!state.freeHintUsed) return { ok: true, state: { ...state, freeHintUsed: true } };
  return spendStars(state, 1);
}

/** The first shuffle is free once per player profile; later uses cost one star. */
export function consumeShuffle(state: EconomyState): EconomyResult {
  if (!state.freeShuffleUsed) return { ok: true, state: { ...state, freeShuffleUsed: true } };
  return spendStars(state, 1);
}


export function buyCosmetic(state: EconomyState, cosmeticId: string): EconomyResult {
  const id = cosmeticId.trim();
  if (!id) return { ok: false, state, reason: "invalid-amount" };
  if (state.ownedCosmetics.includes(id)) return { ok: false, state, reason: "already-owned" };
  const payment = spendCoins(state, ECONOMY_RULES.cosmeticCoinCost);
  if (!payment.ok) return payment;
  return { ok: true, state: { ...payment.state, ownedCosmetics: [...payment.state.ownedCosmetics, id] } };
}

export function equipCosmetic(state: EconomyState, cosmeticId: string): EconomyState {
  const id = cosmeticId.trim();
  if (!id || (id !== "nebula" && !state.ownedCosmetics.includes(id))) return state;
  return id === state.equippedCosmetic ? state : { ...state, equippedCosmetic: id };
}

export function buyBooster(state: EconomyState, boosterId: BoosterId): EconomyResult {
  const id = boosterId.trim();
  if (!id || !state.currentSessionId) return { ok: false, state, reason: "invalid-amount" };
  if (state.boosterPurchasesThisSession.includes(id)) {
    return { ok: false, state, reason: "already-purchased-this-session" };
  }
  const payment = spendCoins(state, ECONOMY_RULES.boosterCoinCost);
  if (!payment.ok) return payment;
  return {
    ok: true,
    state: {
      ...payment.state,
      boosterInventory: {
        ...payment.state.boosterInventory,
        [id]: (payment.state.boosterInventory[id] ?? 0) + 1,
      },
      boosterPurchasesThisSession: [...payment.state.boosterPurchasesThisSession, id],
    },
  };
}

export function grantChallengeBooster(state: EconomyState, boosterId: BoosterId): EconomyState {
  const id = boosterId.trim();
  if (!id) return state;
  return {
    ...state,
    boosterInventory: { ...state.boosterInventory, [id]: (state.boosterInventory[id] ?? 0) + 1 },
  };
}

/** Activating consumes one charge; unused inventory is never session-cleared. */
export function activateBooster(state: EconomyState, boosterId: BoosterId): EconomyResult {
  const id = boosterId.trim();
  const quantity = state.boosterInventory[id] ?? 0;
  if (!id || quantity < 1) return { ok: false, state, reason: "not-inventory" };
  const boosterInventory = { ...state.boosterInventory };
  if (quantity === 1) delete boosterInventory[id];
  else boosterInventory[id] = quantity - 1;
  return { ok: true, state: { ...state, boosterInventory } };
}

export function payZeroStarProgression(state: EconomyState): EconomyResult {
  return spendCoins(state, ECONOMY_RULES.zeroStarProgressionCost);
}

export function payGameOverRecovery(state: EconomyState): EconomyResult {
  return spendCoins(state, ECONOMY_RULES.gameOverRecoveryCost);
}

export function claimDailyMission(
  state: EconomyState,
  date: string,
  missionId: string,
  difficulty: MissionDifficulty,
): EconomyResult {
  const id = `daily-mission:${date}:${missionId}`;
  if (!isValidUtcDate(date) || !missionId.trim()) {
    return { ok: false, state, reason: "invalid-amount" };
  }
  if (state.claimedRewardIds.includes(id)) return { ok: false, state, reason: "already-claimed" };
  const prefix = `daily-mission:${date}:`;
  const claimedToday = state.claimedRewardIds.filter((claim) => claim.startsWith(prefix)).length;
  if (claimedToday >= ECONOMY_RULES.dailyMissionMaxPerDay) {
    return { ok: false, state, reason: "limit-reached" };
  }
  const granted = addCoins(state, ECONOMY_RULES.dailyMissionCoins[difficulty]);
  return { ok: true, state: { ...granted, claimedRewardIds: [...granted.claimedRewardIds, id] } };
}

function isValidUtcDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

function previousUtcDate(date: string): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() - 1);
  return value.toISOString().slice(0, 10);
}

export function claimDailyLogin(state: EconomyState, date: string): EconomyResult {
  if (!isValidUtcDate(date)) return { ok: false, state, reason: "invalid-amount" };
  if (state.loginClaimedDates.includes(date)) return { ok: false, state, reason: "already-claimed" };
  const nextDay = state.loginLastClaimDate === previousUtcDate(date)
    ? (state.loginCycleDay % 7) + 1
    : 1;
  const reward = ECONOMY_RULES.dailyLoginCoins[nextDay - 1];
  const granted = addCoins(state, reward);
  return {
    ok: true,
    state: {
      ...granted,
      loginLastClaimDate: date,
      loginClaimedDates: [...granted.loginClaimedDates, date],
      loginCycleDay: nextDay,
    },
  };
}

export function claimDailyChallenge(state: EconomyState, date: string): EconomyResult {
  if (!isValidUtcDate(date)) return { ok: false, state, reason: "invalid-amount" };
  const rewardId = `daily-challenge:${date}`;
  if (state.claimedRewardIds.includes(rewardId)) return { ok: false, state, reason: "already-claimed" };
  const streak = state.dailyChallengeLastDate === previousUtcDate(date)
    ? state.dailyChallengeStreak + 1
    : 1;
  const milestone = Object.entries(ECONOMY_RULES.challengeStreakCoins).find(([day]) => Number(day) === streak)?.[1] ?? 0;
  const granted = addCoins(state, ECONOMY_RULES.dailyChallengeCoins + milestone);
  return {
    ok: true,
    state: {
      ...granted,
      dailyChallengeLastDate: date,
      dailyChallengeStreak: streak,
      claimedRewardIds: [...granted.claimedRewardIds, rewardId],
    },
  };
}

/** Coin ads are credited only when the host confirms completion; recovery ads are separate. */
export function claimCoinAdReward(
  state: EconomyState,
  adReceiptId: string,
  weekKey: string,
  verifiedComplete: boolean,
): EconomyResult {
  if (!verifiedComplete) return { ok: false, state, reason: "not-verified" };
  if (!adReceiptId.trim() || !weekKey.trim()) return { ok: false, state, reason: "invalid-amount" };
  const rewardId = `coin-ad:${adReceiptId}`;
  if (state.claimedRewardIds.includes(rewardId)) return { ok: false, state, reason: "already-claimed" };
  const used = state.coinAdWeekKey === weekKey ? state.coinAdsThisWeek : 0;
  if (used >= ECONOMY_RULES.coinAdWeeklyLimit) return { ok: false, state, reason: "limit-reached" };
  const granted = addCoins(state, ECONOMY_RULES.coinAdReward);
  return {
    ok: true,
    state: {
      ...granted,
      coinAdWeekKey: weekKey,
      coinAdsThisWeek: used + 1,
      claimedRewardIds: [...granted.claimedRewardIds, rewardId],
    },
  };
}

export function claimChallengeReward(
  state: EconomyState,
  rewardId: string,
  reward: { coins?: number; stars?: number; boosterId?: BoosterId },
): EconomyResult {
  const id = rewardId.trim();
  const coins = integer(reward.coins ?? 0);
  const stars = integer(reward.stars ?? 0);
  const boosterId = reward.boosterId?.trim();
  if (!id || (coins === 0 && stars === 0 && !boosterId)) {
    return { ok: false, state, reason: "invalid-amount" };
  }
  const claimId = `challenge:${id}`;
  if (state.claimedRewardIds.includes(claimId)) return { ok: false, state, reason: "already-claimed" };
  let next = addCoins(state, coins);
  if (stars > 0) {
    next = {
      ...next,
      spendableStars: next.spendableStars + stars,
      lifetimeChallengeStarsEarned: next.lifetimeChallengeStarsEarned + stars,
    };
  }
  if (boosterId) next = grantChallengeBooster(next, boosterId);
  return { ok: true, state: { ...next, claimedRewardIds: [...next.claimedRewardIds, claimId] } };
}
