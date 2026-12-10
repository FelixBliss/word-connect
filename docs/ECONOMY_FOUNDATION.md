# Word Connect Economy — isolated foundation

## Integration boundary

This is a pure domain module and is deliberately not connected to the puzzle engine, React screens, campaign progression, AI opponent, save adapter, or advertising SDK. It must not change existing gameplay until a separately reviewed integration PR is approved.

## Candidate balance values

These are the latest proposed simulation values, not final product approval:

- Starter grant: 50 coins, once.
- Required word: 10 coins; bonus word: 5 coins.
- Wrong submission: 10-coin performance deduction.
- Star thresholds: 50% / 70% / 100% for 1 / 2 / 3 stars.
- Replay: 10% of eligible earnings, credited only after successful completion.
- Zero-star next-level unlock: 300 coins.
- Game Over recovery: 250 coins.
- Coin rewarded ad: 500 coins, maximum 3 coin-reward ads per week.
- Star: 1,000 coins each; no bulk discount.
- Cosmetic: 5,000 coins.
- Booster: 10,000 coins.
- Daily login cycle: 20, 30, 40, 50, 60, 80, 120 coins.
- Daily missions: 20 / 30 / 40 coins for easy / medium / hard.
- Daily challenge: 100 coins; independent challenge streak bonuses at 3 / 7 / 14 / 30 days: 50 / 150 / 350 / 750 coins.

## Important invariants

- Historical best stars for a level are distinct from spendable stars.
- Buying stars increases spendable stars but never changes historical level ratings.
- Bonus-word coins do not enter the required-word performance calculation.
- Game Over is a separate mistake-limit decision; a completed level can still receive zero stars for low performance.
- Coin balances cannot become negative.
- A reward ID can be claimed only once.
- Coin-ad coins are granted only after a verified completion signal and within the weekly cap.
- A booster purchase adds one stored use; purchase does not activate it.
- Unused boosters persist across sessions. Activating a booster consumes exactly one use.
- A given booster type can be purchased once per game session; earned boosters are not removed by session changes.
- Daily login streak and daily challenge streak are independent.
- Daily mission and challenge claims are idempotent.

## Explicitly out of scope

No UI, gameplay-engine changes, level unlocking, Game Over screen, hint integration, local-save migration, ad SDK, interstitial placements, or monetization wiring is included in this isolated foundation. Those require separately reviewed integration work after this module passes CI and the remaining economy figures are approved.


## Balance audit — working baseline, not final approval

The current working recovery and progression prices are **250 coins** and **300 coins** respectively. The following is a gross maximum-earnings stress test using the candidate rewards above; it is not a forecast of normal player earnings.

### Weekly reward ceiling

| Source | Maximum candidate earnings |
| --- | ---: |
| Daily login cycle (20+30+40+50+60+80+120) | 400 / week |
| Three daily missions (20+30+40) | 630 / week |
| Daily challenge (100 × 7) | 700 / week |
| Challenge streak milestones (day 3 + day 7) | 200 / week |
| Three coin rewarded ads (500 × 3) | 1,500 / week |
| **Total before gameplay and replay earnings** | **3,430 / week** |

Without rewarded ads, the same theoretical ceiling is 1,930 coins per week. At the full ceiling, a player could pay for approximately 11 zero-star progression fees or 13 Game Over recoveries in a week. This is a potential inflation risk: the 500-coin ad reward alone is greater than either fee, and daily sources make the two fees relatively easy to recover. These figures need play-session and retention simulation before they are locked.

### Integration blockers found during repository review

1. **Existing hint currency:** the live game uses `SaveData.credits` for hints. Required-word credits are currently length-based (word length × 10), bonus credits are length-based (word length × 5), wrong-word penalties are length-based (word length × 5), and a hint costs 5 credits. The new economy's fixed 10/5 coin awards are a different model. Do not overwrite or silently convert existing credits; decide whether coins and hint credits are separate currencies or whether a lossless migration is intended.
2. **Star-rating mismatch:** the existing campaign save logic awards at least one star for a completed campaign level and uses 120% / 150% score targets for two / three stars. The new economy calculation uses 50% / 70% / 100% net required-word performance and can produce zero stars. The 300-coin zero-star progression rule cannot be wired safely until one shared rating contract defines zero-star completion and progression.
3. **Replay idempotency:** `awardReplayCoins` is a pure calculation helper but has no replay/session claim ID. The integration must ensure a completed replay cannot be credited repeatedly by duplicate callbacks or screen re-entry.
4. **Reward-ad trust boundary:** the current coin-ad claim accepts a caller-supplied `verifiedComplete` boolean. That is acceptable only for a clearly isolated development simulator. A production adapter must issue a trusted completion receipt and enforce single-use claims and the weekly cap.
5. **Game Over recovery scope:** the 250-coin path and rewarded-ad path must share the same one-recovery-per-level-session guard. The session ID must survive app pause/restart and must not be regenerated by component re-renders.
6. **Difficulty allowances:** the current 5 / 4 / 3 / 2 mistake limits are implementation candidates. The user approved difficulty-based allowances, but the exact counts still need gameplay calibration.

### Release gate

Do not connect the candidate balance to the live wallet, campaign progression, hint system, stores, or ad provider until the currency relationship, star-rating contract, and reward idempotency are resolved. Preserve offline play, preserve existing saves, and keep real ad SDKs out of the development simulator.
