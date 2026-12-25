# Android release compliance and size controls

## Native build baseline

- Application ID: `com.blissinnovation.wordconnect` (must remain unchanged after publication).
- Capacitor 9; Android minimum SDK 26; compile SDK 37 (Android 17 preview), target SDK 36 (stable Play requirement).
- Release-only R8 code shrinking and obfuscation: `minifyEnabled true`.
- Release-only resource shrinking: `shrinkResources true`.
- Android icons are generated from the uploaded 1254×1254 brand logo at `assets/icon.png`; generated density/adaptive icon resources are packaged instead of embedding the original full-resolution image in the app.
- Microphone and audio settings permissions are declared for the optional friend voice-call feature; Android's Capacitor WebView requests them only when the user starts/accepts a voice call. Vibration permission supports existing haptic feedback.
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

## Feature-specific Android tests

- Campaign, daily challenge, computer, pass-and-play and friend-link modes.
- Friend voice calls: microphone permission only on user action; deny/revoke permission and verify graceful failure; verify call teardown stops microphone tracks.
- Local persistence across force-stop/relaunch and offline launch.
- Touch drag, audio, haptics, hardware back (close overlays before leaving a game), status/navigation bars, edge-to-edge, screen rotation and app background/resume.
- Rating action: native Android opens `market://details?id=com.blissinnovation.wordconnect`, with HTTPS Play Store URL fallback; browser builds open the HTTPS URL.
- Verify that no permission unrelated to the app's features is requested.
