import { describe, expect, it } from "vitest";
import { packCode, unpackCode } from "./code";
import { parseLinkMessage, parseLinkPayload } from "./protocol";

describe("match codes", () => {
  it("round-trips a payload through a pasteable code", async () => {
    const payload = JSON.stringify({ sdp: "v=0\\r\\no=- 123 2 IN IP4 127.0.0.1\\r\\n".repeat(20) });
    const code = await packCode(payload);
    expect(/^[zp][A-Za-z0-9_-]+$/.test(code)).toBe(true);
    expect(await unpackCode(code)).toBe(payload);
  });

  it("tolerates whitespace from copy and paste", async () => {
    const code = await packCode("hello friend");
    expect(await unpackCode("  " + code.slice(0, 5) + "\\n" + code.slice(5) + "  ")).toBe("hello friend");
  });

  it("rejects oversized codes and payloads before allocating unbounded data", async () => {
    expect(await unpackCode("p" + "A".repeat(64_000))).toBeNull();
    await expect(packCode("x".repeat(64_001))).rejects.toThrow("too large");
  });

  it("rejects text that is not a code", async () => {
    expect(await unpackCode("")).toBeNull();
    expect(await unpackCode("not a code!")).toBeNull();
    expect(await unpackCode("x123")).toBeNull();
  });
});

describe("link messages", () => {
  const puzzle = { id: "puzzle-7", seed: 7, friendMode: true, register: "General", difficulty: "Beginner", letters: ["C", "A", "R", "E"], requiredWords: ["CARE", "RACE"], bonusWords: [] };

  it("accepts well-formed messages", () => {
    expect(parseLinkMessage({ t: "hello", name: "Ama", turnSeconds: 15 })).toEqual({ t: "hello", name: "Ama", turnSeconds: 15 });
    expect(parseLinkMessage({ t: "hello", name: "Ama", turnSeconds: 12 })).toBeNull();
    expect(parseLinkMessage({ t: "word", word: "CARE", elapsedMs: 1200 })).toEqual({ t: "word", word: "CARE", elapsedMs: 1200 });
    expect(parseLinkMessage({ t: "word", word: "caRE", elapsedMs: 1200 })).toBeNull();
    expect(parseLinkMessage({ t: "word", word: "", elapsedMs: 1200 })).toBeNull();
    expect(parseLinkMessage({ t: "word", word: "AB", elapsedMs: 1200 })).toBeNull();
    expect(parseLinkMessage({ t: "timeout" })).toEqual({ t: "timeout" });
    expect(parseLinkMessage({ t: "match", puzzle, turnSeconds: [10, 15], names: ["A", "B"], requiredCount: 2 })).not.toBeNull();
  });

  it("bounds serialized data-channel payloads before parsing", () => {
    const valid = JSON.stringify({ t: "word", word: "CARE", elapsedMs: 1200 });
    expect(parseLinkPayload(valid)).toEqual({ t: "word", word: "CARE", elapsedMs: 1200 });
    expect(parseLinkPayload(" ".repeat(64001))).toBeNull();
    expect(parseLinkPayload(new Blob(["binary payload"]))).toBeNull();
    expect(parseLinkPayload("{")).toBeNull();
  });

  it("rejects malformed or unknown messages", () => {
    expect(parseLinkMessage(null)).toBeNull();
    expect(parseLinkMessage("word")).toBeNull();
    expect(parseLinkMessage({ t: "launch-missiles" })).toBeNull();
    expect(parseLinkMessage({ t: "word", word: 5, elapsedMs: 1 })).toBeNull();
    expect(parseLinkMessage({ t: "word", word: "CARE", elapsedMs: -1 })).toBeNull();
    expect(parseLinkMessage({ t: "word", word: "CARE", elapsedMs: Number.NaN })).toBeNull();
    expect(parseLinkMessage({ t: "word", word: "X".repeat(40), elapsedMs: 1 })).toBeNull();
    expect(parseLinkMessage({ t: "hello", name: "Y".repeat(30) })).toBeNull();
  });

  it("rejects malformed, oversized, and internally inconsistent match puzzles", () => {
    const match = { t: "match", puzzle, turnSeconds: [10, 15], names: ["A", "B"], requiredCount: 2 };
    expect(parseLinkMessage({ ...match, puzzle: { ...puzzle, letters: ["C".repeat(1000000)] } })).toBeNull();
    expect(parseLinkMessage({ ...match, puzzle: { ...puzzle, requiredWords: ["CARE", "RACE", "TRACE"] } })).toBeNull();
    expect(parseLinkMessage({ ...match, puzzle: { ...puzzle, requiredWords: ["CARE", "CARE"] } })).toBeNull();
    expect(parseLinkMessage({ ...match, puzzle: { ...puzzle, bonusWords: Array(1001).fill("CARE") } })).toBeNull();
    expect(parseLinkMessage({ ...match, puzzle: { ...puzzle, bonusWords: ["ACE", "ACE"] } })).toBeNull();
    expect(parseLinkMessage({ ...match, puzzle: { ...puzzle, bonusWords: ["CARE"] } })).toBeNull();
    expect(parseLinkMessage({ ...match, puzzle: { ...puzzle, friendMode: false } })).toBeNull();
    expect(parseLinkMessage({ ...match, puzzle: { ...puzzle, register: "Unknown" } })).toBeNull();
    expect(parseLinkMessage({ ...match, puzzle: { ...puzzle, id: "" } })).toBeNull();
    expect(parseLinkMessage({ ...match, puzzle: { ...puzzle, seed: Number.NaN } })).toBeNull();
    expect(parseLinkMessage({ ...match, requiredCount: 4 })).toBeNull();
  });

  it("rejects match messages with unsupported settings", () => {
    expect(parseLinkMessage({ t: "match", puzzle, turnSeconds: [12, 10], names: ["A", "B"], requiredCount: 4 })).toBeNull();
    expect(parseLinkMessage({ t: "match", puzzle, turnSeconds: [10, 10], names: ["A", "B"], requiredCount: 3 })).toBeNull();
    expect(parseLinkMessage({ t: "match", puzzle: { letters: "CARE" }, turnSeconds: [10, 10], names: ["A", "B"], requiredCount: 4 })).toBeNull();
  });
});
