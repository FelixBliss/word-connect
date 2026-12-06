import { vocabulary } from "./catalog";
import type { Difficulty, VocabularyRegister } from "./types";

export const vocabularyRegisters: VocabularyRegister[] = ["General", "Medical", "School", "Market"];
export const vocabularyDifficulties: Difficulty[] = ["Beginner", "Intermediate", "Advanced", "Expert"];
export const targetLengths = [3, 4, 5] as const;

export type VocabularyCoverageRow = {
  register: VocabularyRegister;
  difficulty: Difficulty;
  length: 3 | 4 | 5;
  count: number;
  readyForDefaultPuzzle: boolean;
};

/** Audits every supported setup combination without silently relaxing filters. */
export function getVocabularyCoverage(): VocabularyCoverageRow[] {
  return vocabularyRegisters.flatMap((register) =>
    vocabularyDifficulties.flatMap((difficulty) =>
      targetLengths.map((length) => {
        const count = vocabulary.filter((entry) =>
          entry.length === length &&
          entry.difficulty === difficulty &&
          entry.registers.includes(register)
        ).length;
        return { register, difficulty, length, count, readyForDefaultPuzzle: count >= 3 };
      })
    )
  );
}

export function getVocabularyCoverageGaps(): VocabularyCoverageRow[] {
  return getVocabularyCoverage().filter((row) => !row.readyForDefaultPuzzle);
}
