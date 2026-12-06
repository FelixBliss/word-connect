import type { VocabularyEntry, VocabularyFilter } from "./types";

export function normalizeWord(value: string): string {
  return value.normalize("NFKC").trim().toLocaleUpperCase("en-US").replace(/[’']/g, "'");
}

export function isEligible(entry: VocabularyEntry, filter: VocabularyFilter): boolean {
  if (filter.length !== undefined && entry.length !== filter.length) return false;
  if (filter.register !== undefined && !entry.registers.includes(filter.register)) return false;
  if (filter.difficulty !== undefined && entry.difficulty !== filter.difficulty) return false;
  return true;
}

export function buildVocabularyIndex(entries: VocabularyEntry[]): Map<string, VocabularyEntry> {
  const index = new Map<string, VocabularyEntry>();
  for (const entry of entries) {
    const canonical = normalizeWord(entry.spelling);
    if (!canonical || canonical !== entry.normalized || canonical.length !== entry.length) {
      throw new Error(`Invalid vocabulary record: ${entry.id}`);
    }
    if (index.has(canonical)) throw new Error(`Duplicate vocabulary spelling: ${canonical}`);
    index.set(canonical, entry);
    for (const variant of entry.acceptedVariants) {
      const key = normalizeWord(variant);
      if (index.has(key)) throw new Error(`Duplicate vocabulary variant: ${key}`);
      index.set(key, entry);
    }
  }
  return index;
}

export function findEligibleWord(value: string, index: Map<string, VocabularyEntry>, filter: VocabularyFilter): VocabularyEntry | undefined {
  const entry = index.get(normalizeWord(value));
  return entry && isEligible(entry, filter) ? entry : undefined;
}
