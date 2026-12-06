/**
 * Builds the text for a hint about one unfound required word.
 * It gives the word's definition with the word itself blanked out, its length and its first letter.
 * Falls back to letter and length when the word has no definition in the vocabulary.
 */
export type ClueSource = { spelling: string; definition: string };

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function hintClue(answer: string, entry?: ClueSource): string {
  const length = answer.length;
  const first = answer[0];
  if (!entry?.definition) {
    return `A required answer begins with ${first} and contains ${length} letters.`;
  }
  const masked = entry.definition.replace(new RegExp(escapeRegExp(entry.spelling), "gi"), "____");
  return `${masked} · ${length} letters, starts with ${first}.`;
}
