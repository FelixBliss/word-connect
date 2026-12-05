export type Puzzle = {
  id: string;
  letters: string[];
  requiredWords: string[];
  bonusWords: string[];
  register: "General" | "Medical" | "School" | "Market";
  difficulty: "Beginner" | "Intermediate" | "Advanced" | "Expert";
};

export const starterPuzzle: Puzzle = {
  id: "general-starter-001",
  letters: ["C", "A", "R", "E", "T"],
  requiredWords: ["CARE", "RATE", "TEAR", "RACE"],
  bonusWords: ["CATER", "CART", "RAT", "ART", "EAR", "ATE"],
  register: "General",
  difficulty: "Beginner",
};