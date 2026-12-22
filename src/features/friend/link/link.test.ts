import { afterEach, describe, expect, it, vi } from "vitest";
import { waitForIce } from "./friendLink";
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
    expect(parseLinkMessage({ t: "hello", name: "Ama" })).toEqual({ t: "hello", name: "Ama" });
    expect(parseLinkMessage({ t: "hello", name: "Ama", turnSeconds: 12 })).toEqual({ t: "hello", name: "Ama" });
    expect(parseLinkMessage({ t: "word", word: "CARE", elapsedMs: 1200 })).toEqual({ t: "word", word: "CARE", elapsedMs: 1200 });
    expect(parseLinkMessage({ t: "word", word: "caRE", elapsedMs: 1200 })).toBeNull();
    expect(parseLinkMessage({ t: "word", word: "", elapsedMs: 1200 })).toBeNull();
    expect(parseLinkMessage({ t: "word", word: "AB", elapsedMs: 1200 })).toBeNull();
    expect(parseLinkMessage({ t: "timeout" })).toEqual({ t: "timeout" });
    expect(parseLinkMessage({ t: "rematch-request" })).toEqual({ t: "rematch-request" });
    expect(parseLinkMessage({ t: "rematch", puzzle })).toEqual({ t: "rematch", puzzle });
    expect(parseLinkMessage({ t: "rematch", puzzle: { ...puzzle, letters: ["A", "B", "C", "D", "E", "F", "G"] } })).toBeNull();
    expect(parseLinkMessage({ t: "rematch", puzzle: { ...puzzle, letters: ["C", "A", "R", "E", "E"] } })).toBeNull();
    expect(parseLinkMessage({ t: "rematch", puzzle: { ...puzzle, requiredWords: [...puzzle.requiredWords, "CAR"] } })).toBeNull();
    expect(parseLinkMessage({ t: "end" })).toEqual({ t: "end" });
    expect(parseLinkMessage({ t: "match", puzzle, turnSeconds: [10, 15], names: ["A", "B"], requiredCount: 2 })).not.toBeNull();
    const snapshot = {
      puzzle,
      turnSeconds: [10, 15],
      phase: "turn",
      active: 0,
      players: [
        { name: "A", score: 40, foundRequired: ["CARE"], foundBonus: [] },
        { name: "B", score: 0, foundRequired: [], foundBonus: [] },
      ],
    };
    expect(parseLinkMessage({ t: "match", puzzle, turnSeconds: [10, 15], names: ["A", "B"], requiredCount: 2, state: snapshot })).toMatchObject({ t: "match", state: snapshot });
    expect(parseLinkMessage({ t: "match", puzzle, turnSeconds: [10, 15], names: ["A", "B"], requiredCount: 2, state: { ...snapshot, players: [{ ...snapshot.players[0], foundRequired: ["TRACE"] }, snapshot.players[1]] } })).toBeNull();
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
    expect(parseLinkMessage({ ...match, puzzle: { ...puzzle, letters: ["A", "B", "C", "D", "E", "F", "G"] } })).toBeNull();
    expect(parseLinkMessage({ ...match, puzzle: { ...puzzle, letters: ["C", "A", "R", "E", "T", "S"] } })).not.toBeNull();
    expect(parseLinkMessage({ ...match, puzzle: { ...puzzle, letters: ["C", "A", "R", "E", "E"] } })).toBeNull();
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

class FakePeer extends EventTarget {
  iceGatheringState: RTCIceGatheringState = "gathering";
  localDescription: RTCSessionDescription | null = null;
  candidate(text: string | null) {
    const event = new Event("icecandidate") as Event & { candidate: { candidate: string } | null };
    event.candidate = text === null ? null : { candidate: text };
    this.dispatchEvent(event);
  }
}
const timing = { timeoutMs: 25000, graceMs: 6000, quietMs: 750 };
const HOST = "candidate:1 1 udp 2113937151 192.0.2.2 4000 typ host generation 0";
const SRFLX = "candidate:2 1 udp 1677729535 203.0.113.9 4001 typ srflx raddr 192.0.2.2 rport 4000";

describe("waitForIce", () => {
  afterEach(() => vi.useRealTimers());

  it("finishes when gathering never reports complete but a host candidate exists", async () => {
    vi.useFakeTimers();
    const peer = new FakePeer();
    const done = vi.fn();
    void waitForIce(peer as unknown as RTCPeerConnection, timing).then(done);
    peer.candidate(HOST);
    await vi.advanceTimersByTimeAsync(5900);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(done).toHaveBeenCalled();
  });

  it("finishes shortly after a public candidate arrives", async () => {
    vi.useFakeTimers();
    const peer = new FakePeer();
    const done = vi.fn();
    void waitForIce(peer as unknown as RTCPeerConnection, timing).then(done);
    peer.candidate(HOST);
    await vi.advanceTimersByTimeAsync(300);
    peer.candidate(SRFLX);
    await vi.advanceTimersByTimeAsync(800);
    expect(done).toHaveBeenCalled();
  });

  it("finishes on the end-of-candidates event", async () => {
    const peer = new FakePeer();
    const wait = waitForIce(peer as unknown as RTCPeerConnection, timing);
    peer.candidate(null);
    await expect(wait).resolves.toBeUndefined();
  });

  it("counts candidates already present in the local description", async () => {
    vi.useFakeTimers();
    const peer = new FakePeer();
    peer.localDescription = { sdp: "v=0\r\na=" + HOST + "\r\n" } as RTCSessionDescription;
    const done = vi.fn();
    void waitForIce(peer as unknown as RTCPeerConnection, timing).then(done);
    await vi.advanceTimersByTimeAsync(6100);
    expect(done).toHaveBeenCalled();
  });

  it("fails instead of inventing completion when no candidate is ever gathered", async () => {
    vi.useFakeTimers();
    const peer = new FakePeer();
    const result = waitForIce(peer as unknown as RTCPeerConnection, timing);
    const assertion = expect(result).rejects.toThrow("Could not prepare");
    await vi.advanceTimersByTimeAsync(25100);
    await assertion;
  });
});
