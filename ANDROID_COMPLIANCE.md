# Android release compliance and size controls

## Native build baseline

- Application ID: `com.blissinnovation.wordconnect` (must remain unchanged after publication).
- Capacitor 9; Android minimum SDK 26; compile SDK 37 (Android 17 preview), target SDK 36 (stable Play requirement).
- Release-only R8 code optimisation, obfuscation and code shrinking: `minifyEnabled true`, using `proguard-android-optimize.txt` (R8 full mode is the AGP 8+ default; the build script removes any inherited full-mode opt-out).
- Release-only resource shrinking: `shrinkResources true`, with `android.r8.optimizedResourceShrinking=true` for the generated AGP 8.12/8.13 project (AGP 9+ enables the integrated pipeline automatically).
- Eligible application classes are repackaged with `-repackageclasses`; narrow keep rules preserve Capacitor plugin discovery, JavaScript bridge methods and native entry points without disabling shrinking across whole SDK packages.
- Android icons are generated from the uploaded 1254×1254 brand logo at `assets/icon.png`; generated density/adaptive icon resources are packaged instead of embedding the original full-resolution image in the app.
- Microphone and audio settings permissions are declared for the optional friend voice-call feature; microphone hardware is marked optional so devices without a microphone can still install the puzzle game. Android's Capacitor WebView requests microphone access only when the user starts/accepts a voice call. Vibration permission supports existing haptic feedback.
- Mixed content remains disabled.

## Build validation

CI builds both the debug APK and an unsigned optimized release APK. The debug APK is the first installable test artifact. The optimized release build is used to validate R8/resource shrinking only; no release signing or AAB is produced at this stage.

## Google Play submission checklist

These items require Play Console or a published privacy-policy endpoint and cannot be conclusively verified from source code alone:

1. The repository now includes `public/privacy.html` and an in-app Settings link. After Cloudflare Pages deploys the change, verify the public HTTPS page and add the same URL to the Play listing.
2. Complete Data safety, Ads, target-audience, content-rating, app-access and other App content declarations accurately.
3. Confirm the declared target audience and age rating match the actual game and ad content.
4. Provide accurate store listing screenshots, icon, title, developer identity and support contact.
5. Upload a signed AAB with Play App Signing configured; retain the signing key securely.
6. Complete Play pre-launch report and test on physical devices, including Android 16 edge-to-edge and predictive-back behavior.


## Play policy gates requiring a product decision

- **Friend Link and voice interaction:** the app supports one-to-one online matches and optional live voice calls. Google Play's UGC policy requires Terms of Use before users contribute UGC and in-app blocking for one-to-one interaction when the feature is treated as UGC; reporting/moderation requirements depend on the content and audience. The app now includes device-local block/report controls for Friend Link. They do not submit reports to a moderation service or enforce blocks across devices because PeerJS IDs are temporary. If Google Play treats these interactions as UGC, confirm the policy classification and implement any required server-side moderation, durable identity, Terms of Use and enforcement before submission. Official policy: https://support.google.com/googleplay/android-developer/answer/9876937
- **Target audience:** choose the intended age groups accurately in Play Console. If children are included, Families requirements apply to microphone data, third-party SDKs, and ads; the ad SDK and ad content must be appropriate and compliant. Official policy: https://support.google.com/googleplay/android-developer/answer/9893335
- **Data safety:** declare local game data, microphone/voice-call behavior, PeerJS connection metadata, and Unity Ads collection accurately. Unity's current Play Data Safety guide says its SDK collects and shares approximate location, personal identifiers, purchase history, ad-experience taps/page views, app usage times, diagnostics, and device/other identifiers; Unity says this data is encrypted in transit. Review the full SDK disclosure before submitting: https://docs.unity.com/en-us/grow/ads/privacy/google-data-safety
- **Advertising:** direct Unity Ads Android SDK 4.22.0 is integrated without LevelPlay/AdMob mediation. Debug builds run in Unity test mode; release builds use live ads. The real rewarded flow grants no reward unless Unity returns COMPLETED. Interstitials appear only after completed rounds, never mid-round or during Friend/Link matches. Banners are limited to home, level selection and Store screens; they are not displayed in the active puzzle arena.
- **Consent and audience:** Unity provides consent/data APIs and default consent handling for applicable regions. Confirm the Play Console target audience before release. If children are included, the Families policy and child-directed ad requirements need a dedicated review; do not assume the current general-audience ad setup is suitable. Official Unity privacy guidance: https://docs.unity.com/en-us/grow/ads/privacy

## Feature-specific Android tests

- Campaign, daily challenge, computer, pass-and-play and friend-link modes.
- Friend voice calls: microphone permission only on user action; deny/revoke permission and verify graceful failure; verify call teardown stops microphone tracks.
- Local persistence across force-stop/relaunch and offline launch.
- Touch drag, audio, haptics, hardware back (close overlays before leaving a game), status/navigation bars, edge-to-edge, screen rotation and app background/resume.
- Rating action: native Android opens `market://details?id=com.blissinnovation.wordconnect`, with HTTPS Play Store URL fallback; browser builds open the HTTPS URL.
- Verify that no permission unrelated to the app's features is requested.
