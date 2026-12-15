# Word Connect Economy — integration status

## Integration status

The economy domain has now been connected to the local game save and a first Store screen in a separate integration branch. Coins are stored independently from the existing credits and historical star progression. The existing credits/hint system is deliberately left unchanged. Store data is saved locally; no login, server, or advertising SDK is required for normal play.

## Agreed balance values

- Starter grant: 50 coins, once.
- Required word: 10 coins; bonus word: 5 coins.
- Wrong submission: 10-coin performance deduction for the level's star-performance calculation; it does not debit the separate coin wallet.
- Star thresholds: 50% / 70% / 100% for 1 / 2 / 3 spendable-star awards.
- Replay: 10% of eligible earnings, credited only after successful completion.
- Zero-star next-level unlock: 300 coins.
- Game Over recovery: 250 coins (domain rule ready; Game Over UI/flow remains a later integration).
- Coin rewarded ad: 500 coins, maximum 3 coin-reward ads per week (domain rule ready; no ad SDK or mock ad button is wired).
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
- A booster purchase adds one stored use; purchase does not activate it. The Store's automatic required-word reveal consumes one inventory use when activated during Solo play.
- The Store includes Solar Flare and Aurora Drift cosmetics at 5,000 coins each; the original Nebula look remains free and can always be restored.
- Daily login rewards can be claimed once per UTC date from the Store. Daily Challenge rewards and mission rewards are granted through their existing completion flow.
- Unused boosters persist across sessions. Activating a booster consumes exactly one use.
- A given booster type can be purchased once per game session; earned boosters are not removed by session changes.
- Daily login streak and daily challenge streak are independent.
- Daily mission and challenge claims are idempotent.

## Remaining integration work

- Add the dedicated Game Over decision and one-time 250-coin recovery flow, respecting the approved mistake limits.
- Add the 300-coin zero-star progression payment at the correct level-unlock decision.
- Integrate a real rewarded-ad provider only after verification callbacks are available; never simulate a successful ad receipt in production.
- Add device testing for persistence, purchases, inventory consumption and equipped cosmetics.
- Keep interstitials out of active gameplay and enforce the approved per-session cap if/when a real provider is added.
- Continue to keep coins separate from the existing credits, gems and historical stars. The existing credits/hint behavior is not modified by this integration.
