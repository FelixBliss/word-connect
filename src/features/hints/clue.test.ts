import { describe, expect, it } from "vitest";
import { hintClue } from "./clue";

describe("hint clues", () => {
  it("gives the definition with the answer blanked out, plus length and first letter", () => {
    const text = hintClue("MODE", { spelling: "Mode", definition: "A way or manner in which something happens." });
    expect(text).toBe("A way or manner in which something happens. · 4 letters, starts with M.");
    const masked = hintClue("CAT", { spelling: "cat", definition: "A small animal. The cat sat." });
    expect(masked).toBe("A small animal. The ____ sat. · 3 letters, starts with C.");
  });

  it("falls back to the letter and length when no definition is known", () => {
    expect(hintClue("TEA")).toBe("A required answer begins with T and contains 3 letters.");
  });
});
