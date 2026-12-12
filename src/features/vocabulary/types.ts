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
  /** Stable campaign source level when this puzzle comes from the 80-level set. */
  campaignLevel?: number;
  /** Marks a two-answer-capable puzzle as belonging exclusively to Play with Friend. */
  friendMode?: boolean;
  targetLength?: number;
  /** Exact physical wheel size for Campaign puzzles. */
  wheelSize?: number;
  /** Permitted lengths for both required and bonus answers. Older saves infer this from targetLength or [3, 4, 5]. */
  allowedLengths?: number[];
  register: VocabularyRegister;
  difficulty: Difficulty;
  letters: string[];
  requiredWords: string[];
  bonusWords: string[];
};

export type ShuffleAnalysis = {
  total: number;
  byLength: Record<number, number>;
  words: string[];
};