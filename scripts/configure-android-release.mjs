import { mkdir, readFile, writeFile } from "node:fs/promises";

const appGradlePath = "android/app/build.gradle";
const variablesGradlePath = "android/variables.gradle";
const manifestPath = "android/app/src/main/AndroidManifest.xml";
const mavenCentralMirror = "https://maven-central.storage-download.googleapis.com/maven2";

function matchingBrace(source, openIndex) {
  let depth = 0;
  let quote = null;
  let lineComment = false;
  let blockComment = false;
  for (let i = openIndex; i < source.length; i++) {
    const ch = source[i];
    const next = source[i + 1];
    if (lineComment) { if (ch === "\n") lineComment = false; continue; }
    if (blockComment) { if (ch === "*" && next === "/") { blockComment = false; i++; } continue; }
    if (quote) {
      if (ch === "\\") { i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "/" && next === "/") { lineComment = true; i++; continue; }
    if (ch === "/" && next === "*") { blockComment = true; i++; continue; }
    if (ch === "'" || ch === '"' || ch === String.fromCharCode(96)) { quote = ch; continue; }
    if (ch === "{") depth++;
    if (ch === "}" && --depth === 0) return i;
  }
  throw new Error("Could not find the end of the Android release build block.");
}

let appGradle = await readFile(appGradlePath, "utf8");
const buildTypesIndex = appGradle.indexOf("buildTypes");
const releaseIndex = appGradle.indexOf("release {", buildTypesIndex);
const releaseOpen = releaseIndex < 0 ? -1 : appGradle.indexOf("{", releaseIndex);
if (buildTypesIndex < 0 || releaseIndex < 0 || releaseOpen < 0) {
  throw new Error("Capacitor Android template has no buildTypes.release block.");
}
const releaseClose = matchingBrace(appGradle, releaseOpen);
let releaseBody = appGradle.slice(releaseOpen + 1, releaseClose);
releaseBody = releaseBody
  .replace(/^\s*(?:is)?minifyEnabled\s*(?:=\s*)?\w+\s*;?\s*$/gm, "")
  .replace(/^\s*(?:is)?shrinkResources\s*(?:=\s*)?\w+\s*;?\s*$/gm, "")
  .replace(/^\s*proguardFiles\s+.*$/gm, "");
const optimizedDirectives = "\n            minifyEnabled true\n            shrinkResources true\n            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'\n";
appGradle = appGradle.slice(0, releaseOpen + 1) + optimizedDirectives + releaseBody + appGradle.slice(releaseClose);

if (!appGradle.includes("com.unity3d.ads:unity-ads:4.22.0")) {
  const dependenciesIndex = appGradle.indexOf("dependencies");
  const dependenciesOpen = dependenciesIndex < 0 ? -1 : appGradle.indexOf("{", dependenciesIndex);
  if (dependenciesOpen < 0) throw new Error("Capacitor Android app Gradle file has no dependencies block.");
  const dependenciesClose = matchingBrace(appGradle, dependenciesOpen);
  appGradle = appGradle.slice(0, dependenciesClose) +
    "\n    implementation 'com.unity3d.ads:unity-ads:4.22.0'\n" +
    appGradle.slice(dependenciesClose);
}
await writeFile(appGradlePath, appGradle);

// R8 full mode is the AGP 8+ default. Explicitly remove any opt-out inherited
// from a generated/local template and enable the integrated resource shrinker
// for AGP 8.12/8.13 (AGP 9+ enables it automatically with shrinkResources).
const gradlePropertiesPath = "android/gradle.properties";
let gradleProperties = await readFile(gradlePropertiesPath, "utf8");
gradleProperties = gradleProperties.replace(/^android\\.enableR8\\.fullMode\\s*=\\s*false\\s*\\r?\\n?/gm, "");
if (!/^android\\.r8\\.optimizedResourceShrinking\\s*=\\s*true\\s*$/m.test(gradleProperties)) {
  gradleProperties = gradleProperties.replace(/^android\\.r8\\.optimizedResourceShrinking\\s*=.*\\r?\\n?/gm, "");
  gradleProperties = gradleProperties.trimEnd() + "\\nandroid.r8.optimizedResourceShrinking=true\\n";
}
await writeFile(gradlePropertiesPath, gradleProperties);

// Maven Central can rate-limit parallel GitHub-hosted builds. Add Google's
// Maven Central mirror ahead of Maven Central in every generated repository
// block, including pluginManagement in settings.gradle.
for (const gradlePath of ["android/settings.gradle", "android/build.gradle", appGradlePath]) {
  let gradleSource = await readFile(gradlePath, "utf8");
  if (!gradleSource.includes(mavenCentralMirror)) {
    gradleSource = gradleSource.replace(
      /mavenCentral\(\)/g,
      "maven { url \"" + mavenCentralMirror + "\" }" + String.fromCharCode(10) + "        mavenCentral()",
    );
    await writeFile(gradlePath, gradleSource);
  }
}

const javaPackagePath = "android/app/src/main/java/com/blissinnovation/wordconnect";
await mkdir(javaPackagePath, { recursive: true });
await writeFile(
  javaPackagePath + "/UnityAdsBridgePlugin.java",
  await readFile("scripts/android/UnityAdsBridgePlugin.java", "utf8"),
);
await writeFile(
  javaPackagePath + "/MainActivity.java",
  await readFile("scripts/android/MainActivity.java", "utf8"),
);
await writeFile(
  "android/app/proguard-rules.pro",
  await readFile("scripts/android/proguard-rules.pro", "utf8"),
);

let variablesGradle = await readFile(variablesGradlePath, "utf8");
for (const [key, value] of [["minSdkVersion", 26], ["compileSdkVersion", 37], ["targetSdkVersion", 36]]) {
  const pattern = new RegExp("(\\b" + key + "\\s*=\\s*)\\d+");
  if (pattern.test(variablesGradle)) variablesGradle = variablesGradle.replace(pattern, "$1" + value);
}
const target = variablesGradle.match(/\btargetSdkVersion\s*=\s*(\d+)/);
if (!target || Number(target[1]) < 36) {
  throw new Error("Capacitor 9 Android targetSdkVersion must be explicitly set to API 36 or higher.");
}
await writeFile(variablesGradlePath, variablesGradle);

let manifest = await readFile(manifestPath, "utf8");
const requiredPermissions = [
  "android.permission.RECORD_AUDIO",
  "android.permission.MODIFY_AUDIO_SETTINGS",
  "android.permission.VIBRATE",
];
for (const permission of requiredPermissions) {
  if (!manifest.includes('android:name="' + permission + '"')) {
    manifest = manifest.replace(/(<manifest\b[^>]*>)/, '$1\n    <uses-permission android:name="' + permission + '" />');
  }
}
const microphoneFeature = '<uses-feature android:name="android.hardware.microphone" android:required="false" />';
if (!manifest.includes('android:name="android.hardware.microphone"')) {
  manifest = manifest.replace(/(<application\b)/, microphoneFeature + "\n    $1");
}
// Register the explicit custom scheme used by Android Friend Link invitations.
const friendLinkIntent = `
        <intent-filter>
            <action android:name="android.intent.action.VIEW" />
            <category android:name="android.intent.category.DEFAULT" />
            <category android:name="android.intent.category.BROWSABLE" />
            <data android:scheme="wordconnect" android:host="friend" />
        </intent-filter>`;
if (!manifest.includes('android:scheme="wordconnect"')) {
  const activityClose = manifest.indexOf("</activity>");
  if (activityClose < 0) throw new Error("Generated Android manifest has no MainActivity declaration.");
  manifest = manifest.slice(0, activityClose) + friendLinkIntent + "\n        " + manifest.slice(activityClose);
}
// Register the public Cloudflare Pages HTTPS join URL as a second Android
// VIEW target. Keep it separate from the custom-scheme filter so URI matching
// remains explicit and deterministic.
if (!manifest.includes('android:host="word-connect-c7j.pages.dev"')) {
  const httpsIntent = `
        <intent-filter>
            <action android:name="android.intent.action.VIEW" />
            <category android:name="android.intent.category.DEFAULT" />
            <category android:name="android.intent.category.BROWSABLE" />
            <data android:scheme="https" android:host="word-connect-c7j.pages.dev" />
        </intent-filter>`;
  const activityClose = manifest.indexOf("</activity>");
  if (activityClose < 0) throw new Error("Generated Android manifest has no MainActivity declaration.");
  manifest = manifest.slice(0, activityClose) + httpsIntent + "\n        " + manifest.slice(activityClose);
}
await writeFile(manifestPath, manifest);

console.log("Configured compileSdk 37, targetSdk 36, R8 shrinking, and direct Unity Ads Android SDK 4.22.0 bridge.");
