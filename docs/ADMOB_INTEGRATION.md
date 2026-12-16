# Temporary first-party ad system

## Purpose

This is a temporary, fully in-app promotion system for Word Connect. It is not connected to AdMob, another ad network, an advertiser, or an external ad server. The creatives promote Word Connect features only. It provides working placement and reward UX while the Android monetization provider is still undecided.

## Formats

- **Banner:** first-party Word Connect promotions on Home and Store. Never render over the letter wheel, answer board, timer, results, game controls, or live Friend/Link play.
- **Interstitial:** a dismissible first-party promotion at a natural break after three successfully completed solo/daily rounds, with a five-minute minimum cooldown. It never interrupts an active round, failed round, rematch, or live Friend/Link connection.
- **Rewarded:** optional and user-initiated. The temporary spotlight runs for ten seconds and grants 500 coins only when the full experience completes. Closing early grants nothing. The existing economy enforces a maximum of three claims per UTC week and deduplicates receipt IDs.

## Temporary limitations

These house promotions do not generate advertising revenue and do not represent paid advertiser impressions. The timed rewarded spotlight is a temporary UX stand-in, not a verified third-party video-ad completion. Its receipt identifier and completion flag are generated locally, so this implementation is not fraud-resistant against a modified client.

## Future provider migration

When the Android host is ready, replace the creative renderer/provider adapter with the selected ad network while keeping the placement policy and economy contract. The production provider must report a genuine rewarded completion before claimCoinAdReward is called. Add consent/privacy handling, test ad units, lifecycle handling, offline fallback, and production IDs supplied by the app owner. Never claim a local timer as provider verification.

## Release gates

1. Verify banner placements on Home and Store and confirm there are no gameplay overlays.
2. Verify interstitial frequency, cooldown, dismissal and live-match suppression.
3. Verify rewarded early-close, completed reward, duplicate receipt and weekly cap behavior.
4. Run automated tests and a mobile browser layout check.
5. Integrate a revenue-generating provider only after an Android host and consent flow exist.

No APK/AAB build or release testing is part of this work stage.
