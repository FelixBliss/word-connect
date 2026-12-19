import { hintClue, type ClueSource } from "./clue";

export type HintTier = 1 | 2 | 3;

/** Three-stage hint progression for one undiscovered required answer. */
export function graduatedHint(answer: string, tier: HintTier, entry?: ClueSource): string {
  if (tier === 1) return hintClue(answer, entry);
  if (tier === 2) {
    const position = Math.floor((answer.length - 1) / 2);
    return "Letter " + (position + 1) + " is " + answer[position] + ". The answer has " + answer.length + " letters.";
  }
  return "The answer is " + answer + ".";
}
