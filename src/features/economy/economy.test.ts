import { describe, expect, it } from "vitest";
import {
  ECONOMY_RULES,
  activateBooster,
  awardReplayCoins,
  awardWordCoins,
  beginEconomySession,
  buyBooster,
  buyCosmetic,
  buyStars,
  calculateRequiredPerformance,
  claimChallengeReward,
  claimCoinAdReward,
  claimGameOverAdRecovery,
  claimFirstFreeAssistanceUse,
  claimDailyChallenge,
  claimReplayCoins,
  claimDailyLogin,
  claimDailyMission,
  createInitialEconomyState,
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

  it("credits accepted words and pays replay earnings only after successful completion", () => {
    let state = awardWordCoins(createInitialEconomyState(), "required");
    state = awardWordCoins(state, "bonus");
    expect(state.coins).toBe(15);
    expect(replayCoinReward(100, false)).toBe(0);
    expect(replayCoinReward(100, true)).toBe(10);
    expect(awardReplayCoins(state, 100, false).coins).toBe(15);
    expect(awardReplayCoins(state, 100, true).coins).toBe(25);
    const replay = claimReplayCoins(state, "level-1-run-2", 100, true);
    expect(replay.ok).toBe(true);
    expect(replay.state.coins).toBe(25);
    expect(claimReplayCoins(replay.state, "level-1-run-2", 100, true).reason).toBe("already-claimed");
  });

  it("rates only required-word performance and applies wrong-answer penalties", () => {
    expect(calculateRequiredPerformance(3, 3, 0).stars).toBe(3);
    expect(calculateRequiredPerformance(5, 5, 1).stars).toBe(2);
    expect(calculateRequiredPerformance(3, 2, 0).stars).toBe(1);
    expect(calculateRequiredPerformance(3, 1, 0).stars).toBe(0);
    expect(calculateRequiredPerformance(3, 3, 2).stars).toBe(0);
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
  });

  it("preserves unused purchased boosters across sessions and consumes only on activation", () => {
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


  it("grants one persistent first-use entitlement per assistance type without spending currency", () => {
    const initial = { ...createInitialEconomyState(), coins: 90, spendableStars: 4 };
    const firstHint = claimFirstFreeAssistanceUse(initial, "hint");
    expect(firstHint.ok).toBe(true);
    expect(firstHint.state.firstFreeAssistanceUseClaimed.hint).toBe(true);
    expect(firstHint.state.coins).toBe(90);
    expect(firstHint.state.spendableStars).toBe(4);
    expect(claimFirstFreeAssistanceUse(firstHint.state, "hint").reason).toBe("already-claimed");
    const meaning = claimFirstFreeAssistanceUse(firstHint.state, "meaning");
    expect(meaning.ok).toBe(true);
    expect(meaning.state.firstFreeAssistanceUseClaimed.meaning).toBe(true);
    expect(meaning.state.firstFreeAssistanceUseClaimed.reshuffle).toBe(false);
  });

  it("allows one Game Over recovery from a completed rewarded ad", () => {
    const state = beginEconomySession(createInitialEconomyState(), "ad-recovery-session");
    const failed = claimGameOverAdRecovery(state, { id: "failed-1", provider: "mock", outcome: "fail", completed: false });
    expect(failed.reason).toBe("not-verified");
    const success = claimGameOverAdRecovery(state, { id: "success-1", provider: "mock", outcome: "complete", completed: true });
    expect(success.ok).toBe(true);
    expect(success.state.gameOverRecoveryUsed).toBe(true);
    expect(claimGameOverAdRecovery(success.state, { id: "success-2", provider: "mock", outcome: "complete", completed: true }).reason).toBe("already-used-recovery");
  });

  it("uses a 250-coin Game Over recovery once per session", () => {
    let state = beginEconomySession({ ...createInitialEconomyState(), coins: 1_000 }, "game-1");
    expect(payZeroStarProgression(state).state.coins).toBe(700);
    const recovery = payGameOverRecovery(state);
    expect(recovery.ok).toBe(true);
    expect(recovery.state.coins).toBe(750);
    expect(recovery.state.gameOverRecoveryUsed).toBe(true);
    expect(payGameOverRecovery(recovery.state).reason).toBe("already-used-recovery");
    state = beginEconomySession(recovery.state, "game-2");
    expect(payGameOverRecovery(state).ok).toBe(true);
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
    expect(ECONOMY_RULES.dailyChallengeCoins).toBe(150);
    expect(ECONOMY_RULES.challengeStreakCoins).toEqual({ 3: 100, 7: 300, 14: 700, 30: 1_500 });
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
    expect(state.coins).toBe(3 * 150 + 100);
    expect(claimDailyChallenge(state, "2026-12-03").reason).toBe("already-claimed");
    state = claimDailyChallenge(state, "2026-12-05").state;
    expect(state.dailyChallengeStreak).toBe(1);
  });

  it("awards each daily challenge streak milestone once and resets after a missed day", () => {
    let state = createInitialEconomyState();
    for (let day = 1; day <= 30; day++) {
      const date = new Date(Date.UTC(2026, 0, day)).toISOString().slice(0, 10);
      state = claimDailyChallenge(state, date).state;
    }
    expect(state.dailyChallengeStreak).toBe(30);
    expect(state.coins).toBe(30 * 150 + 100 + 300 + 700 + 1_500);
    state = claimDailyChallenge(state, "2026-02-01").state;
    expect(state.dailyChallengeStreak).toBe(1);
    state = claimDailyChallenge(state, "2026-02-02").state;
    state = claimDailyChallenge(state, "2026-02-03").state;
    expect(state.coins).toBe(30 * 150 + 100 + 300 + 700 + 1_500 + 3 * 150 + 100);
  });

  it("restarts the seven-day login cycle after Day 7 without resetting the wallet", () => {
    let state = createInitialEconomyState();
    for (let day = 1; day <= 8; day++) {
      const date = new Date(Date.UTC(2026, 0, day)).toISOString().slice(0, 10);
      state = claimDailyLogin(state, date).state;
    }
    expect(state.loginCycleDay).toBe(1);
    expect(state.coins).toBe(20 + 30 + 40 + 50 + 60 + 80 + 120 + 20);
  });

  it("credits coin ads only from completed receipts and enforces a weekly cap", () => {
    let state = createInitialEconomyState();
    const receipt = (id: string, outcome: "complete" | "fail" | "cancel" = "complete") => ({
      id, provider: "mock", outcome, completed: outcome === "complete",
    } as const);
    expect(claimCoinAdReward(state, receipt("failed", "fail"), "2026-W49").reason).toBe("not-verified");
    state = claimCoinAdReward(state, receipt("receipt-1"), "2026-W49").state;
    expect(claimCoinAdReward(state, receipt("receipt-1"), "2026-W49").reason).toBe("already-claimed");
    state = claimCoinAdReward(state, receipt("receipt-2"), "2026-W49").state;
    state = claimCoinAdReward(state, receipt("receipt-3"), "2026-W49").state;
    expect(state.coins).toBe(1_500);
    expect(claimCoinAdReward(state, receipt("receipt-4"), "2026-W49").reason).toBe("limit-reached");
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
