import { describe, expect, it } from "vitest";
import { packCode, unpackCode } from "./code";
import { parseLinkMessage } from "./protocol";
import { normalizeIceServers } from "./friendLink";

describe("match codes", () => {
  it("round-trips a payload through a pasteable code", async () => {
    const payload = JSON.stringify({ sdp: "v=0\r\no=- 123 2 IN IP4 127.0.0.1\r\n".repeat(20) });
    const code = await packCode(payload);
    expect(/^[zp][A-Za-z0-9_-]+$/.test(code)).toBe(true);
    expect(await unpackCode(code)).toBe(payload);
  });

  it("tolerates whitespace from copy and paste", async () => {
    const code = await packCode("hello friend");
    expect(await unpackCode("  " + code.slice(0, 5) + "\n" + code.slice(5) + "  ")).toBe("hello friend");
  });

  it("rejects text that is not a code", async () => {
    expect(await unpackCode("")).toBeNull();
    expect(await unpackCode("not a code!")).toBeNull();
    expect(await unpackCode("x123")).toBeNull();
  });
});

describe("link messages", () => {
  const puzzle = { letters: ["C", "A", "R", "E"], requiredWords: ["CARE", "RACE"], bonusWords: [], seed: 7 };

  it("accepts well-formed messages", () => {
    expect(parseLinkMessage({ t: "hello", name: "Ama" })).toEqual({ t: "hello", name: "Ama" });
    expect(parseLinkMessage({ t: "word", word: "CARE", elapsedMs: 1200 })).toEqual({ t: "word", word: "CARE", elapsedMs: 1200 });
    expect(parseLinkMessage({ t: "timeout" })).toEqual({ t: "timeout" });
    expect(parseLinkMessage({ t: "match", puzzle, turnSeconds: [10, 15], names: ["A", "B"], requiredCount: 2 })).not.toBeNull();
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

  it("rejects match messages with unsupported settings", () => {
    expect(parseLinkMessage({ t: "match", puzzle, turnSeconds: [12, 10], names: ["A", "B"], requiredCount: 4 })).toBeNull();
    expect(parseLinkMessage({ t: "match", puzzle, turnSeconds: [10, 10], names: ["A", "B"], requiredCount: 3 })).toBeNull();
    expect(parseLinkMessage({ t: "match", puzzle: { letters: "CARE" }, turnSeconds: [10, 10], names: ["A", "B"], requiredCount: 4 })).toBeNull();
  });
});

describe("ICE server configuration", () => {
  it("accepts valid TURN and TURNS servers with temporary credentials", () => {
    expect(normalizeIceServers([
      { urls: "turn:relay.example.test:3478", username: "temporary-user", credential: "temporary-secret" },
      { urls: ["turns:relay.example.test:5349", "stun:relay.example.test:3478"], username: "u", credential: "p" },
    ])).toEqual([
      { urls: ["turn:relay.example.test:3478"], username: "temporary-user", credential: "temporary-secret" },
      { urls: ["turns:relay.example.test:5349"], username: "u", credential: "p" },
    ]);
  });

  it("rejects malformed entries and never treats STUN as a TURN relay", () => {
    expect(normalizeIceServers([
      { urls: "stun:stun.example.test:3478" },
      { urls: "turn:relay.example.test:3478", username: "missing-credential" },
      { urls: "https://relay.example.test", username: "u", credential: "p" },
      null,
    ])).toEqual([]);
  });
});
