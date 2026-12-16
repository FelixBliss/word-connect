# AdMob integration plan

## Approved ad formats

Word Connect will support Google AdMob as the primary Android ad provider, behind an SDK-independent placement policy.

- **Banner:** home, level-selection and Store surfaces only. Never on the letter wheel, answer board, timer, results overlay or any active game surface.
- **Interstitial:** only after a successfully completed game, after at least three completed rounds since the previous interstitial, and no more than once per five minutes. Never interrupt a live Friend/Link connection, an active round, a failed round or a rematch transition.
- **Rewarded:** optional and user-initiated. The current economy reward is 500 coins, capped at three completed rewarded ads per UTC week. Credit only after the native provider reports a completed reward event; skipped, failed, dismissed or unavailable ads grant nothing. The existing economy receipt/idempotency and weekly-cap checks remain authoritative within the local save.

## Integration boundary

The current application is a Vite/React web app and does not contain a Capacitor project or Android native host. Do not import a native AdMob package into the browser bundle, simulate ad callbacks, or display placeholder ad creatives. The placement policy and tests can be developed in the web repository now; the actual AdMob SDK bridge, app IDs, ad unit IDs, test-device configuration, consent flow and native lifecycle wiring require the Android host project.

Use Google's official Mobile Ads SDK through the Android host (or the supported Capacitor AdMob bridge if/when the project adopts Capacitor). Use Google's UMP consent flow where required, respect privacy choices, and use test ad units during development. Production IDs must be supplied by the app owner; never commit secrets or substitute live ads in automated tests.

## Release gates

1. Add the Android host and pin compatible Capacitor / AdMob plugin versions.
2. Implement consent and initialize AdMob only after consent state is resolved.
3. Wire banner lifecycle to the three approved non-gameplay surfaces.
4. Wire interstitial display to successful completion transitions with the policy gate above.
5. Wire rewarded completion to the existing `claimCoinAdReward` economy rule using a unique provider receipt/callback identifier; ensure callbacks cannot be replayed.
6. Verify Android back navigation, orientation changes, background/resume, offline behavior, no ad overlap with game controls, and no reward on dismissal.
7. Run automated tests and verify using AdMob test ads before entering production ad unit IDs.

No APK/AAB build or release testing is part of this work stage.
