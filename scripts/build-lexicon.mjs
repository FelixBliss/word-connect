import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourceRevision = "fb126c0b3666c73ee6e2e76a0302c3725cca0ac7";
const sourceFiles = ["en_US.txt", "en_GB-ise.txt"];
const sourceBase = "https://raw.githubusercontent.com/en-wl/wordlist-diff/" + sourceRevision;
const exclusionPath = resolve(root, "scripts/word-exclusions.txt");
const outputPath = resolve(root, "src/features/vocabulary/lexicon.txt");
const force = process.argv.includes("--force");

const exclusionText = await readFile(exclusionPath, "utf8");
const exclusionHash = createHash("sha256").update(exclusionText).digest("hex");
const generatedHeader =
  "# ESDB source revision: " + sourceRevision + "\n" +
  "# Exclusion list SHA-256: " + exclusionHash + "\n";

if (!force) {
  try {
    const existing = await readFile(outputPath, "utf8");
    if (existing.startsWith(generatedHeader) && existing.split(/\r?\n/).length > 10000) {
      console.log("Reusing generated offline lexicon for pinned ESDB revision and current exclusions.");
      process.exit(0);
    }
  } catch {
    // The generated file is absent on a clean checkout; build it below.
  }
}

const exclusions = new Set(
  exclusionText
    .split(/\r?\n/)
    .map((line) => line.trim().toLowerCase())
    .filter((line) => line && !line.startsWith("#")),
);

const words = new Set();
for (const file of sourceFiles) {
  const response = await fetch(sourceBase + "/" + file);
  if (!response.ok) throw new Error("Could not download SCOWL source " + file + ": HTTP " + response.status);
  const source = await response.text();
  for (const raw of source.split(/\r?\n/)) {
    const word = raw.trim().toLowerCase();
    if (!/^[a-z]{3,12}$/.test(word) || exclusions.has(word)) continue;
    words.add(word);
  }
}

const sorted = [...words].sort();
if (sorted.length < 10000) {
  throw new Error("SCOWL lexicon unexpectedly contains only " + sorted.length + " eligible words; refusing to generate an undersized dictionary.");
}

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, generatedHeader + sorted.join("\n") + "\n", "utf8");
const counts = Object.fromEntries(
  Array.from({ length: 10 }, (_, index) => index + 3)
    .map((length) => [length, sorted.filter((word) => word.length === length).length]),
);
console.log("Generated " + sorted.length.toLocaleString("en-US") + " unique SCOWL words (length 3–12) from revision " + sourceRevision + ".");
console.log("Length counts: " + JSON.stringify(counts));
