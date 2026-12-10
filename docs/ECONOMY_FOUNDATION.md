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
