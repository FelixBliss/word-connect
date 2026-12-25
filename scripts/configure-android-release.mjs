import { readFile, writeFile } from "node:fs/promises";

const appGradlePath = "android/app/build.gradle";
const rootGradlePath = "android/build.gradle";
const propertiesPath = "android/gradle.properties";
const manifestPath = "android/app/src/main/AndroidManifest.xml";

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
await writeFile(appGradlePath, appGradle);

let rootGradle = await readFile(rootGradlePath, "utf8");
for (const [key, value] of [["minSdkVersion", 26], ["compileSdkVersion", 36], ["targetSdkVersion", 36]]) {
  const pattern = new RegExp("(\\b" + key + "\\s*=\\s*)\\d+");
  if (pattern.test(rootGradle)) rootGradle = rootGradle.replace(pattern, "$1" + value);
}
const target = rootGradle.match(/\btargetSdkVersion\s*=\s*(\d+)/);
if (!target || Number(target[1]) < 36) {
  throw new Error("Android targetSdkVersion must be explicitly set to API 36 or higher.");
}
await writeFile(rootGradlePath, rootGradle);

let properties = await readFile(propertiesPath, "utf8");
if (!/^android\.r8\.optimizedResourceShrinking=/m.test(properties)) {
  properties += "\n# Let R8 shrink resources and code together in release builds.\nandroid.r8.optimizedResourceShrinking=true\n";
}
await writeFile(propertiesPath, properties);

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
await writeFile(manifestPath, manifest);

console.log("Configured Android API 36, microphone/haptics permissions, and R8 code/resource shrinking.");
