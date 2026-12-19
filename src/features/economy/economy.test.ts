import { describe, expect, it } from "vitest";
import {
  ECONOMY_RULES,
  activateBooster,
  awardReplayCoins,
  awardWordCoins,
  awardWordCoinsOnce,
  beginEconomySession,
  buyBooster,
  buyCosmetic,
  buyStars,
  calculateRequiredPerformance,
  consumeHint,
  consumeShuffle,
  claimChallengeReward,
  claimCoinAdReward,
  claimDailyChallenge,
  claimDailyLogin,
  claimDailyMission,
  createInitialEconomyState,
  equipCosmetic,
  parseEconomyState,
  grantChallengeBooster,
  grantFirstLaunchCoins,
  payGameOverRecovery,
  payZeroStarProgression,
  recordLevelStars,
  replayCoinReward,
  spendStars,
  wordCoinValue,
} from "./economy";

describe("isolated economy rules", () => {
  it("grants the 50-coin starter balance once only", () => {
    const first = grantFirstLaunchCoins(createInitialEconomyState());
    expect(first.coins).toBe(50);
    expect(grantFirstLaunchCoins(first)).toBe(first);
  });

  it("uses fixed required and bonus word coin values", () => {
    expect(wordCoinValue("required")).toBe(10);
    expect(wordCoinValue("bonus")).toBe(5);
  });

  it("loads a first-run wallet with 50 coins and safely migrates malformed economy data", () => {
    expect(parseEconomyState(null).coins).toBe(50);
    expect(parseEconomyState(null).firstLaunchGrantClaimed).toBe(true);
    const restored = parseEconomyState(JSON.stringify({ coins: 125, firstLaunchGrantClaimed: true, boosterInventory: { "automatic-required-answer": 2 }, ownedCosmetics: ["solar"], equippedCosmetic: "solar" }));
    expect(restored).toMatchObject({ coins: 125, boosterInventory: { "automatic-required-answer": 2 }, equippedCosmetic: "solar" });
    expect(parseEconomyState("{broken").coins).toBe(50);
  });

  it("credits accepted words and pays replay earnings only after successful completion", () => {
    let state = awardWordCoins(createInitialEconomyState(), "required");
    state = awardWordCoins(state, "bonus");
    expect(state.coins).toBe(15);
    expect(replayCoinReward(100, false)).toBe(0);
    expect(replayCoinReward(100, true)).toBe(10);
    expect(awardReplayCoins(state, 100, false).coins).toBe(15);
    expect(awardReplayCoins(state, 100, true).coins).toBe(25);
  });

  it("credits a puzzle word reward only once, including after a reset or reload", () => {
    const first = awardWordCoinsOnce(grantFirstLaunchCoins(createInitialEconomyState()), "campaign:campaign-1:CARE", "required");
    expect(first.coins).toBe(60);
    const repeated = awardWordCoinsOnce(first, "campaign:campaign-1:CARE", "required");
    expect(repeated).toBe(first);
    const restored = parseEconomyState(JSON.stringify(first));
    expect(awardWordCoinsOnce(restored, "campaign:campaign-1:CARE", "required")).toBe(restored);
    expect(awardWordCoinsOnce(restored, "campaign:campaign-1:RATE", "required").coins).toBe(70);
  });

  it("rates only required-word performance and applies wrong-answer penalties", () => {
    expect(calculateRequiredPerformance(3, 3, 0).stars).toBe(3);
    expect(calculateRequiredPerformance(5, 5, 1).stars).toBe(2);
    expect(calculateRequiredPerformance(3, 2, 0).stars).toBe(1);
    expect(calculateRequiredPerformance(3, 1, 0).stars).toBe(0);
    expect(calculateRequiredPerformance(3, 3, 2).stars).toBe(0);
  });

  it("grants one lifetime free hint and charges one star for each later hint", () => {
    let state = consumeHint(createInitialEconomyState()).state;
    expect(state.freeHintUsed).toBe(true);
    expect(consumeHint(state).reason).toBe("insufficient-stars");
    state = recordLevelStars(state, "1", 1);
    const paid = consumeHint(state);
    expect(paid.ok).toBe(true);
    expect(paid.state.spendableStars).toBe(0);
    expect(parseEconomyState(JSON.stringify(paid.state)).freeHintUsed).toBe(true);
  });

  it("grants one lifetime free shuffle and charges one star for each later shuffle", () => {
    let state = consumeShuffle(createInitialEconomyState()).state;
    expect(state.freeShuffleUsed).toBe(true);
    expect(consumeShuffle(state).reason).toBe("insufficient-stars");
    state = buyStars({ ...state, coins: 1_000 }, 1).state;
    const paid = consumeShuffle(state);
    expect(paid.ok).toBe(true);
    expect(paid.state.spendableStars).toBe(0);
    expect(parseEconomyState(JSON.stringify(paid.state)).freeShuffleUsed).toBe(true);
  });

  it("retains historical level ratings and credits only rating improvements", () => {
    let state = recordLevelStars(createInitialEconomyState(), "1", 1);
    expect(state.spendableStars).toBe(1);
    state = spendStars(state, 1).state;
    state = recordLevelStars(state, "1", 1);
    expect(state.spendableStars).toBe(0);
    state = recordLevelStars(state, "1", 3);
    expect(state.spendableStars).toBe(2);
    expect(state.levelBestStars["1"]).toBe(3);
  });

  it("does not allow star purchases to create negative coins", () => {
    const state = { ...createInitialEconomyState(), coins: 2_000 };
    const result = buyStars(state, 3);
    expect(result.ok).toBe(false);
    expect(result.state.coins).toBe(2_000);
    const bought = buyStars(state, 2);
    expect(bought.ok).toBe(true);
    expect(bought.state.spendableStars).toBe(2);
    expect(bought.state.lifetimePurchasedStars).toBe(2);
  });

  it("prices cosmetics and prevents duplicate ownership", () => {
    const state = { ...createInitialEconomyState(), coins: 10_000 };
    const first = buyCosmetic(state, "nebula");
    expect(first.ok).toBe(true);
    expect(first.state.coins).toBe(5_000);
    expect(buyCosmetic(first.state, "nebula").reason).toBe("already-owned");
    expect(equipCosmetic(first.state, "nebula").equippedCosmetic).toBe("nebula");
    expect(equipCosmetic(first.state, "unknown")).toBe(first.state);
  });

  it("keeps unused boosters through session changes and consumes only on activation", () => {
    let state = beginEconomySession({ ...createInitialEconomyState(), coins: 10_000 }, "session-1");
    const bought = buyBooster(state, "automatic-required-answer");
    expect(bought.ok).toBe(true);
    state = beginEconomySession(bought.state, "session-2");
    expect(state.boosterInventory["automatic-required-answer"]).toBe(1);
    const activated = activateBooster(state, "automatic-required-answer");
    expect(activated.ok).toBe(true);
    expect(activated.state.boosterInventory["automatic-required-answer"]).toBeUndefined();
  });

  it("limits purchase of the same booster to once per session", () => {
    let state = beginEconomySession({ ...createInitialEconomyState(), coins: 30_000 }, "session-1");
    state = buyBooster(state, "automatic-required-answer").state;
    expect(buyBooster(state, "automatic-required-answer").reason).toBe("already-purchased-this-session");
    state = beginEconomySession(state, "session-2");
    expect(buyBooster(state, "automatic-required-answer").ok).toBe(true);
  });

  it("uses separate prices for zero-star progression and Game Over recovery", () => {
    const state = { ...createInitialEconomyState(), coins: 1_000 };
    expect(payZeroStarProgression(state).state.coins).toBe(700);
    expect(payGameOverRecovery(state).state.coins).toBe(750);
  });

  it("advances login rewards consecutively and resets after a missed day", () => {
    let state = createInitialEconomyState();
    state = claimDailyLogin(state, "2026-12-01").state;
    expect(state.coins).toBe(20);
    state = claimDailyLogin(state, "2026-12-02").state;
    expect(state.coins).toBe(50);
    state = claimDailyLogin(state, "2026-12-04").state;
    expect(state.loginCycleDay).toBe(1);
    expect(state.coins).toBe(70);
    expect(claimDailyLogin(state, "2026-12-04").reason).toBe("already-claimed");
    expect(claimDailyLogin(state, "2026-12-02").reason).toBe("already-claimed");
  });

  it("awards daily missions once per mission and date", () => {
    const state = createInitialEconomyState();
    const first = claimDailyMission(state, "2026-12-01", "find-five", "easy");
    expect(first.state.coins).toBe(20);
    expect(claimDailyMission(first.state, "2026-12-01", "find-five", "easy").reason).toBe("already-claimed");
    expect(claimDailyMission(first.state, "2026-12-01", "complete-two", "medium").state.coins).toBe(50);
    expect(ECONOMY_RULES.dailyMissionCoins.hard).toBe(40);
    let capped = first.state;
    capped = claimDailyMission(capped, "2026-12-01", "complete-two", "medium").state;
    capped = claimDailyMission(capped, "2026-12-01", "mistake-free", "hard").state;
    expect(claimDailyMission(capped, "2026-12-01", "extra", "easy").reason).toBe("limit-reached");
  });

  it("awards daily challenge coins and independent streak milestones once", () => {
    let state = createInitialEconomyState();
    for (let day = 1; day <= 3; day++) {
      state = claimDailyChallenge(state, `2026-12-0${day}`).state;
    }
    expect(state.coins).toBe(3 * 100 + 50);
    expect(claimDailyChallenge(state, "2026-12-03").reason).toBe("already-claimed");
    state = claimDailyChallenge(state, "2026-12-05").state;
    expect(state.dailyChallengeStreak).toBe(1);
  });

  it("credits coin ads only after verified completion and enforces a weekly cap", () => {
    let state = createInitialEconomyState();
    expect(claimCoinAdReward(state, "receipt-1", "2026-W49", false).reason).toBe("not-verified");
    state = claimCoinAdReward(state, "receipt-1", "2026-W49", true).state;
    state = claimCoinAdReward(state, "receipt-2", "2026-W49", true).state;
    state = claimCoinAdReward(state, "receipt-3", "2026-W49", true).state;
    expect(state.coins).toBe(1_500);
    expect(claimCoinAdReward(state, "receipt-4", "2026-W49", true).reason).toBe("limit-reached");
  });

  it("charges exactly 250 coins for a Game Over recovery", () => {
    const funded = grantFirstLaunchCoins({ ...createInitialEconomyState(), coins: 300, firstLaunchGrantClaimed: true });
    const recovered = payGameOverRecovery(funded);
    expect(recovered.ok).toBe(true);
    expect(recovered.state.coins).toBe(50);
    expect(recovered.state.lifetimeCoinsSpent).toBe(250);
    expect(payGameOverRecovery(createInitialEconomyState()).reason).toBe("insufficient-coins");
  });

  it("makes challenge rewards idempotent and supports coins, stars and boosters", () => {
    const first = claimChallengeReward(createInitialEconomyState(), "gold-01", {
      coins: 2_500, stars: 1, boosterId: "automatic-required-answer",
    });
    expect(first.state.coins).toBe(2_500);
    expect(first.state.spendableStars).toBe(1);
    expect(first.state.boosterInventory["automatic-required-answer"]).toBe(1);
    expect(claimChallengeReward(first.state, "gold-01", { coins: 2_500 }).reason).toBe("already-claimed");
  });

  it("grants challenge boosters without expiring unused inventory", () => {
    const state = grantChallengeBooster(createInitialEconomyState(), "automatic-required-answer");
    expect(state.boosterInventory["automatic-required-answer"]).toBe(1);
  });
});
