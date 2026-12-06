export type VocabularyRegister = "General" | "Medical" | "School" | "Market";
export type Difficulty = "Beginner" | "Intermediate" | "Advanced" | "Expert";

export type VocabularyEntry = {
  id: string;
  spelling: string;
  normalized: string;
  length: number;
  registers: VocabularyRegister[];
  difficulty: Difficulty;
  definition: string;
  example: string;
  acceptedVariants: string[];
  editorialNote: string;
};

export type VocabularyFilter = {
  length?: number;
  register?: VocabularyRegister;
  difficulty?: Difficulty;
};

export type PuzzleDefinition = {
  id: string;
  seed: number;
  targetLength?: number;
  register: VocabularyRegister;
  difficulty: Difficulty;
  letters: string[];
  requiredWords: string[];
  bonusWords: string[];
};
