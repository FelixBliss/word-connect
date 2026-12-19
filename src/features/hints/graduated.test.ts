import { describe, expect, it } from "vitest";
import { graduatedHint } from "./graduated";

describe("graduated required-word hints", () => {
  it("starts with a definition-based clue", () => {
    const clue = graduatedHint("CAT", 1, { spelling: "CAT", definition: "A small domesticated animal." });
    expect(clue).toContain("small");
    expect(clue).toContain("animal");
    expect(clue).not.toContain("domesticated");
  });

  it("reveals one positioned letter at the second tier", () => {
    expect(graduatedHint("PLANET", 2)).toBe("Letter 3 is A. The answer has 6 letters.");
  });

  it("reveals the complete answer at the final tier", () => {
    expect(graduatedHint("MARS", 3)).toBe("The answer is MARS.");
  });
});
