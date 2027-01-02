# Android build and test

Word Connect is packaged for Android with Capacitor. The web app remains the source of truth; Android loads the locally bundled Vite build from `dist/` (it does not depend on the Cloudflare site being online).

## Build a debug APK locally

Requirements: Node.js 24+, Android Studio with Android SDK, and a Java 21 toolchain. Capacitor 9 requires Node.js 24+ and Android Studio 2026.1.4+.

```bash
npm install
python -m pip install Pillow
npx cap add android  # first Android build only
npm run android:debug
```

APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.

The Android launcher icon is generated from the uploaded brand logo in `assets/icon.png` using `npm run android:assets` (Pillow-based image resizing; install with `python -m pip install Pillow`). The native build compiles against Android 17 API 37 preview, targets stable API 36, and supports devices from API 26. Release builds enable R8 minification and resource shrinking; debug builds remain unminified for device testing.

Install on a connected Android device:

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

## Validation sequence

1. Confirm the app installs, opens, and returns to the home screen after relaunch.
2. Test campaign, daily challenge, computer mode, pass-and-play, friend-link flow, settings, store, bonus words, hints, shuffle, and restart.
3. Test touch letter selection, audio, app background/resume, Android back navigation, and network-offline launch.
4. Check small and large screens, portrait orientation, safe areas, and keyboard/system-bar overlap.
5. Fix and retest all issues before preparing a release build.

## Signed AAB (after APK acceptance)

Do not commit a keystore or passwords. Configure the release keystore and credentials as protected CI secrets only after the debug APK passes device testing. Then generate a signed release AAB and retain a secure backup of the keystore; future updates must use the same signing identity.

## Unity Ads (direct Android SDK, no LevelPlay mediation)

- Unity Ads Android SDK: 4.22.0 (direct integration; not the older 3.7.x AdMob mediation adapter).
- Game ID: 6257390.
- Ad units: Interstitial_Android, Rewarded_Android, Banner_android.
- The Android generation script installs the native SDK and registers the Capacitor bridge before Gradle builds.
- Debug APKs use Unity test mode based on Android's debuggable application flag; release builds use the live Unity Ads environment.
- Interstitials are shown only after completed rounds, at the existing frequency/cooldown threshold, and never during an active round or Friend/Link match.
- Rewarded ads require an explicit tap. The app grants coins, a recovery, or an action only after Unity reports COMPLETED; skipped, failed, or unavailable ads grant nothing.
- Banners appear only on non-gameplay screens (home, level selection and Store). No banner is shown during active puzzle solving, computer turns or Friend Link matches.
- Test ad delivery on a physical device. No real revenue is generated while the debug build is in Unity test mode.
