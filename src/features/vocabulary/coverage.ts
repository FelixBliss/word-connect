import { vocabulary } from "./catalog";
import { createPuzzle } from "../puzzle/generator";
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
        let readyForDefaultPuzzle = false;
        if (count >= 3) {
          try {
            createPuzzle({ targetLength: length, register, difficulty, seed: 1 });
            readyForDefaultPuzzle = true;
          } catch {
            readyForDefaultPuzzle = false;
          }
        }
        return { register, difficulty, length, count, readyForDefaultPuzzle };
      })
    )
  );
}

export function getVocabularyCoverageGaps(): VocabularyCoverageRow[] {
  return getVocabularyCoverage().filter((row) => !row.readyForDefaultPuzzle);
}


export type SixLetterCoverageRow = {
  register: VocabularyRegister;
  difficulty: Difficulty;
  count: number;
};

/** Audits the curated six-letter foundation without claiming generator support. */
export function getSixLetterVocabularyCoverage(): SixLetterCoverageRow[] {
  return vocabularyRegisters.flatMap((register) =>
    vocabularyDifficulties.map((difficulty) => ({
      register,
      difficulty,
      count: vocabulary.filter((entry) =>
        entry.length === 6 &&
        entry.difficulty === difficulty &&
        entry.registers.includes(register)
      ).length,
    }))
  );
}

export function getSixLetterVocabularyCoverageGaps(): SixLetterCoverageRow[] {
  return getSixLetterVocabularyCoverage().filter((row) => row.count < 3);
}
