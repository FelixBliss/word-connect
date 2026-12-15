import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { functionWordGlossary } from "./function-word-glossary.mjs";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourceUrl = "https://en-word.net/static/english-wordnet-2025.xml.gz";
const sourceRevision = "Open English WordNet 2025";
const lexiconPath = resolve(root, "src/features/vocabulary/lexicon.txt");
const outputPath = resolve(root, "src/features/vocabulary/definitions.json");
const metadataPath = resolve(root, "src/features/vocabulary/definitions.meta.json");
const rejectionsPath = resolve(root, "src/features/vocabulary/lexicon-rejections.txt");
const force = process.argv.includes("--force");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function decodeXml(value) {
  return value.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
}
function attribute(source, name) {
  const match = source.match(new RegExp("\\b" + name + '="([^"]*)"'));
  return match ? decodeXml(match[1]) : "";
}

const lexicon = await readFile(lexiconPath, "utf8");
const acceptedWords = new Set(lexicon.split(/\r?\n/).map((word) => word.trim().toLowerCase()).filter((word) => /^[a-z]{3,12}$/.test(word)));
if (acceptedWords.size < 10000) throw new Error("Build the 10,000+ word lexicon before generating definitions.");
const lexiconHash = sha256(lexicon);
const SCHEMA_VERSION = 2;
const glossaryHash = sha256(JSON.stringify(functionWordGlossary));

if (!force) {
  try {
    const [existingJson, existingMetadataText, existingRejections] = await Promise.all([
      readFile(outputPath, "utf8"),
      readFile(metadataPath, "utf8"),
      readFile(rejectionsPath, "utf8"),
    ]);
    const metadata = JSON.parse(existingMetadataText);
    if (
      metadata.schemaVersion === SCHEMA_VERSION &&
      metadata.glossarySha256 === glossaryHash &&
      metadata.rejectionsSha256 === sha256(existingRejections) &&
      metadata.source === sourceRevision &&
      metadata.lexiconSha256 === lexiconHash &&
      metadata.outputSha256 === sha256(existingJson.trimEnd())
    ) {
      const existing = JSON.parse(existingJson);
      const valid = existing && typeof existing === "object" && !Array.isArray(existing) &&
        Object.values(existing).every((senses) => Array.isArray(senses) && senses.every((sense) => typeof sense === "string" && sense.length > 0));
      if (valid && Object.keys(existing).length >= 10000) {
        console.log("Reusing verified offline WordNet definitions for the current lexicon.");
        process.exit(0);
      }
    }
  } catch {
    // Missing, stale, or invalid generated data is rebuilt from the pinned source.
  }
}

async function downloadWordNet() {
  const attempts = 4;
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(sourceUrl, { signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw new Error("HTTP " + response.status);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      lastError = error;
      if (attempt < attempts) {
        const delayMs = attempt * 3000;
        console.warn("Open English WordNet download attempt " + attempt + " failed; retrying in " + delayMs / 1000 + " seconds.");
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
  throw new Error("Could not download Open English WordNet 2025 after " + attempts + " attempts.", { cause: lastError });
}

const compressed = await downloadWordNet();
if (compressed.length < 100000 || compressed[0] !== 0x1f || compressed[1] !== 0x8b) throw new Error("Invalid Open English WordNet gzip archive.");
const xml = gunzipSync(compressed).toString("utf8");
if (!xml.includes("<LexicalResource") || !xml.includes("<Lexicon")) throw new Error("WordNet download did not contain expected WN-LMF XML.");

const definitionsBySynset = new Map();
for (const match of xml.matchAll(/<Synset\b([^>]*)>([\s\S]*?)<\/Synset>/g)) {
  const id = attribute(match[1], "id");
  const senses = [];
  for (const definition of match[2].matchAll(/<Definition\b[^>]*>([\s\S]*?)<\/Definition>/g)) {
    const text = decodeXml(definition[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim();
    if (text && !senses.includes(text)) senses.push(text);
  }
  if (id && senses.length) definitionsBySynset.set(id, senses);
}

// Word status comes from the case of WordNet's written form. Abbreviations and acronyms are
// recorded in capitals ("CEO", "DNA"); ordinary words are lower case and proper nouns Capitalised.
// A form that appears ONLY in capitals is an abbreviation and is never a playable word.
const direct = new Map(); // every non-abbreviation form (any length) -> senses
const upperOnly = new Set();
const seenNormal = new Set();
for (const match of xml.matchAll(/<LexicalEntry\b[^>]*>([\s\S]*?)<\/LexicalEntry>/g)) {
  const body = match[1];
  const lemmaMatch = body.match(/<Lemma\b([^>]*)\/?\s*>/);
  if (!lemmaMatch) continue;
  const written = [attribute(lemmaMatch[1], "writtenForm").replace(/_/g, " ")];
  for (const form of body.matchAll(/<Form\b([^>]*)\/?\s*>/g)) {
    const text = attribute(form[1], "writtenForm").replace(/_/g, " ");
    if (text) written.push(text);
  }
  const senses = [];
  for (const sense of body.matchAll(/<Sense\b([^>]*)\/?\s*>/g)) {
    for (const definition of definitionsBySynset.get(attribute(sense[1], "synset")) ?? []) {
      if (!senses.includes(definition)) senses.push(definition);
    }
  }
  if (!senses.length) continue;
  for (const text of written) {
    if (!/^[A-Za-z]+$/.test(text)) continue;
    const form = text.toLowerCase();
    const abbreviation = text.length >= 2 && text === text.toUpperCase();
    if (abbreviation) { upperOnly.add(form); continue; }
    seenNormal.add(form);
    const current = direct.get(form) ?? [];
    for (const definition of senses) if (!current.includes(definition)) current.push(definition);
    direct.set(form, current);
  }
}
const abbreviations = new Set([...upperOnly].filter((form) => !seenNormal.has(form)));

// Regular inflections (plurals, -ed, -ing, -er, -ly ...) are not separate WordNet entries, so they
// borrow the meaning of their base word. A base that is only an abbreviation never counts.
function baseCandidates(word) {
  const out = [];
  const add = (base) => { if (base.length >= 2) out.push(base); };
  if (word.endsWith("ies")) add(word.slice(0, -3) + "y");
  if (word.endsWith("ied")) add(word.slice(0, -3) + "y");
  if (word.endsWith("ier")) add(word.slice(0, -3) + "y");
  if (word.endsWith("iest")) add(word.slice(0, -4) + "y");
  if (word.endsWith("ily")) add(word.slice(0, -3) + "y");
  if (word.endsWith("es")) add(word.slice(0, -2));
  if (word.endsWith("s") && !word.endsWith("ss")) add(word.slice(0, -1));
  for (const suffix of ["ing", "ed", "er", "est", "ers", "ly"]) {
    if (!word.endsWith(suffix)) continue;
    const stem = word.slice(0, -suffix.length);
    add(stem);
    add(stem + "e");
    if (stem.length > 3 && stem.at(-1) === stem.at(-2)) add(stem.slice(0, -1));
  }
  return out;
}

const collected = new Map();
const rejected = [];
for (const word of [...acceptedWords].sort()) {
  const own = direct.get(word);
  if (own?.length) { collected.set(word, own); continue; }
  const glossary = functionWordGlossary[word];
  if (glossary) { collected.set(word, [glossary]); continue; }
  if (abbreviations.has(word)) { rejected.push(word); continue; }
  const base = baseCandidates(word).find((candidate) => direct.get(candidate)?.length);
  if (base) {
    collected.set(word, direct.get(base).slice(0, 3).map((sense) => 'Form of "' + base + '": ' + sense));
    continue;
  }
  rejected.push(word);
}

const output = Object.fromEntries([...collected.entries()].sort(([a], [b]) => a.localeCompare(b)));
const json = JSON.stringify(output);
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, json + "\n", "utf8");
const rejectionsText =
  "# Lexicon words dropped from play: abbreviations/acronyms and words with no dictionary meaning.\n" +
  rejected.join("\n") + "\n";
await writeFile(rejectionsPath, rejectionsText, "utf8");
const meanings = Object.values(output).reduce((sum, senses) => sum + senses.length, 0);
const metadata = {
  schemaVersion: SCHEMA_VERSION,
  glossarySha256: glossaryHash,
  rejectionsSha256: sha256(rejectionsText),
  rejectedCount: rejected.length,
  abbreviationCount: abbreviations.size,
  source: sourceRevision,
  sourceUrl,
  lexiconSha256: lexiconHash,
  outputSha256: sha256(json),
  wordCount: Object.keys(output).length,
  meaningCount: meanings,
};
await writeFile(metadataPath, JSON.stringify(metadata, null, 2) + "\n", "utf8");
if (metadata.wordCount < 10000) throw new Error("WordNet definitions unexpectedly contain fewer than 10,000 words.");
console.log("Open English WordNet 2025: generated " + metadata.wordCount.toLocaleString("en-US") + " word entries and " + meanings.toLocaleString("en-US") + " meanings.");
console.log("Rejected " + rejected.length.toLocaleString("en-US") + " lexicon words (abbreviations or no meaning); " + abbreviations.size.toLocaleString("en-US") + " WordNet abbreviation forms found.");
console.log("Definitions JSON: " + Buffer.byteLength(json).toLocaleString("en-US") + " bytes before compression.");
