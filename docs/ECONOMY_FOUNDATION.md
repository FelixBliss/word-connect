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
- Daily challenge: 150 coins (later assistant proposal; not user-approved); independent streak bonuses proposed at 3 / 7 / 14 / 30 days: 100 / 300 / 700 / 1,500 coins (not user-approved).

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

No UI, gameplay-engine changes, level unlocking, Game Over screen, hint execution, local-save migration, ad SDK, interstitial placements, or monetization wiring is included in this isolated foundation. Those require separately reviewed integration work after this module passes CI and the remaining economy figures are approved.


## Balance audit — working baseline, not final approval

The current working recovery and progression prices are **250 coins** and **300 coins** respectively. The following is a gross maximum-earnings stress test using the candidate rewards above; it is not a forecast of normal player earnings.

### Weekly reward ceiling

| Source | Maximum candidate earnings |
| --- | ---: |
| Daily login cycle (20+30+40+50+60+80+120) | 400 / week |
| Three daily missions (20+30+40) | 630 / week |
| Daily challenge (150 × 7) | 1,050 / week |
| Challenge streak milestones (day 3 + day 7) | 400 / week |
| Three coin rewarded ads (500 × 3) | 1,500 / week |
| **Total before gameplay and replay earnings** | **3,980 / week** |

Without rewarded ads, the same theoretical ceiling is 2,480 coins per week. The corrected first seven-day window reaches 3,980 coins before gameplay (400 login + 630 missions + 1,050 challenges + 400 day-3/day-7 streak milestones + 1,500 ads). A window containing the proposed 30-day milestone could be higher. These are theoretical maxima, not expected earnings, and the rewards are unapproved candidates. The 500-coin ad reward alone is twice the 250-coin recovery fee; this creates an inflation risk that requires simulation before any values are locked.

### Integration blockers found during repository review

1. **Existing hint currency:** the live game uses `SaveData.credits` for hints. Required-word credits are currently length-based (word length × 10), bonus credits are length-based (word length × 5), wrong-word penalties are length-based (word length × 5), and a hint costs 5 credits. The new economy's fixed 10/5 coin awards are a different model. Do not overwrite or silently convert existing credits; decide whether coins and hint credits are separate currencies or whether a lossless migration is intended.
2. **Star-rating mismatch:** the existing campaign save logic awards at least one star for a completed campaign level and uses 120% / 150% score targets for two / three stars. The new economy calculation uses 50% / 70% / 100% net required-word performance and can produce zero stars. The 300-coin zero-star progression rule cannot be wired safely until one shared rating contract defines zero-star completion and progression.
3. **Replay idempotency:** `awardReplayCoins` is a pure calculation helper but has no replay/session claim ID. The integration must ensure a completed replay cannot be credited repeatedly by duplicate callbacks or screen re-entry.
4. **Reward-ad trust boundary:** the current coin-ad claim accepts a caller-supplied `verifiedComplete` boolean. That is acceptable only for a clearly isolated development simulator. A production adapter must issue a trusted completion receipt and enforce single-use claims and the weekly cap.
5. **Game Over recovery scope:** the 250-coin path and rewarded-ad path must share the same one-recovery-per-level-session guard. The session ID must survive app pause/restart and must not be regenerated by component re-renders.
6. **Difficulty allowances:** the current 5 / 4 / 3 / 2 mistake limits are implementation candidates. The user approved difficulty-based allowances, but the exact counts still need gameplay calibration.

### Release gate

Do not connect the candidate balance to the live wallet, campaign progression, hint system, stores, or ad provider until the currency relationship, star-rating contract, and reward idempotency are resolved. Preserve offline play, preserve existing saves, and keep real ad SDKs out of the development simulator.


## Earlier economy decisions recovered — supersede conflicting assumptions above

### Currency separation

- **Coins, gems, and stars are separate balances.** Do not merge the existing hint-credit wallet into coins, convert existing credits, or silently replace any existing save data.
- The existing credits system was explicitly frozen. Keep its current code and save data untouched.
- A prior design decision specified a **30-gem hint cost** and separate gem/star balances; do not overwrite that design with the coin economy.
- Important repository mismatch: current `src/features/credits/credits.ts` and `src/App.tsx` implement the live Hint button using the separate `credits` wallet at 5 credits per hint. There is no gem wallet or 30-gem hint implementation in the current codebase. The credits system was frozen; do not change it or silently claim it is the gem implementation.
- The economy module currently persists coins and spendable stars under its own key. It does not own or migrate the existing credits or any gem balance. It also records first-free-use entitlement history for Hint, Meaning, and Reshuffle without executing an assistance action or charging any currency.

### Stage 1 — daily rewards

User-confirmed structure:
- Progressive daily login rewards.
- Login progression requires consecutive calendar days; a missed day resets the login cycle to Day 1.
- The coin wallet carries forward when the login cycle resets.
- The seven-day login cycle restarts after Day 7.
- A fixed daily challenge, plus coin streak rewards.
- A scaled coin-to-star exchange is the accepted direction, but the exact conversion schedule/rate is unresolved.

Later assistant-proposed values (not user-approved):
- Login: 20 / 30 / 40 / 50 / 60 / 80 / 120 coins.
- Daily challenge: 150 coins.
- Challenge streak milestones: 3 / 7 / 14 / 30 consecutive days = 100 / 300 / 700 / 1,500 coins, each milestone once per streak.
- Daily missions: 20 / 30 / 40 coins for easy / medium / hard, maximum three missions per day.
- Coin rewarded ads: 500 coins, maximum three per week.

The domain constants may model these proposals for isolated tests, but they must remain explicitly provisional until the user approves the complete balance.

### Stage 2 — stars and assistance

User-confirmed direction:
- Spendable stars are used for Destiny gameplay and assistance features.
- Stars can be exchanged when the player chooses; the exact coin-to-star conversion schedule is not finalized.
- Hint, Meaning, and Reshuffle each have a first-ever free use per account; that history persists across levels, sessions, and app restarts.
- Cosmetics are purchased with coins, not stars.

Assistant-proposed, not final:
- Subsequent assistance use could cost 1 star on the second use, 2 on the third, 3 on the fourth, and 4 on the fifth.
- The exact Destiny price/progression rule is not finalized.
- A flat 1,000-coin price per star in this foundation is only a placeholder proposal and does not implement the accepted scaled conversion.

The prior 30-gem hint design, current 5-credit Hint implementation, and first-ever-free/star-cost assistance rule have not been safely reconciled. The isolated economy model now records each assistance type’s first-free-use entitlement independently; it does not execute Hint/Meaning/Reshuffle, debit a wallet, or define subsequent-use prices. This history is stored in this browser/device profile; the current app has no account sync. Do not charge a player both gems and stars (or credits) for the same action, and do not change the existing hint path until the rule is reconciled.

### Stage 3 — game economy

User-confirmed:
- One-time first-opening grant: 50 coins. Reopening must retain the balance and must not grant another 50.
- Difficulty-based mistake allowance.
- One Game Over recovery opportunity.
- Normal offline play remains available.
- At Game Over, the player can recover through the paid path or a completed rewarded ad; no free restart or borrowing.
- The later 250-coin Game Over recovery and 300-coin zero-star progression values are the current working balance baseline.

Assistant-proposed / not fully approved:
- Required word +10 coins; bonus word +5; wrong submission −10 performance coins.
- Coin ad reward 500, maximum three per week (later proposal).
- Replay reward 10% of eligible earnings.
- Exact mistake counts (5 / 4 / 3 / 2), reward values, and coin-to-star pricing remain subject to calibration.
- Cosmetics are coin-priced; store package pricing is not finalized.

### Campaign rating compatibility blocker

The current campaign save path guarantees at least one star for a completed level. Its existing two- and three-star thresholds are based on 120% and 150% of base score. The isolated economy helper instead permits zero stars using a 50% / 70% / 100% scale. The zero-star 300-coin progression fee therefore cannot yet be connected to campaign progression without changing the established scoring contract. Do not silently replace the existing campaign star rules.

### Corrected implementation gate

Keep coins, gems, and stars separate; leave credits untouched; preserve existing save keys and balances; do not charge both gems and stars for one assistance action; do not wire the zero-star progression fee until the campaign rating contract is resolved; and do not publish provisional daily reward or conversion values as approved economy rules.
