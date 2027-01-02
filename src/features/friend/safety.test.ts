import { describe, expect, it } from "vitest";
import { blockPeer, isPeerBlocked, parseFriendSafety, reportPeer, unblockPeer } from "./safety";

describe("Friend Link safety controls", () => {
  it("blocks, checks and unblocks a peer idempotently", () => {
    const once = blockPeer({ blockedPeerIds: [], reports: [] }, "peer_1");
    expect(isPeerBlocked(once, "peer_1")).toBe(true);
    expect(blockPeer(once, "peer_1").blockedPeerIds).toEqual(["peer_1"]);
    expect(isPeerBlocked(unblockPeer(once, "peer_1"), "peer_1")).toBe(false);
  });
  it("validates and deduplicates reports within 24 hours", () => {
    const initial = { blockedPeerIds: [], reports: [] };
    const first = reportPeer(initial, "peer_1", "spam", 100_000);
    expect(reportPeer(first, "peer_1", "spam", 101_000)).toBe(first);
    expect(reportPeer(first, "peer_1", "harassment", 101_000).reports).toHaveLength(2);
    expect(reportPeer(first, "bad id", "spam", 101_000)).toBe(first);
  });
  it("sanitises corrupted and oversized storage data", () => {
    expect(parseFriendSafety("{bad")).toEqual({ blockedPeerIds: [], reports: [] });
    expect(parseFriendSafety(JSON.stringify({ blockedPeerIds: ["ok", "bad id"], reports: [{ peerId: "ok", reason: "spam", createdAt: 10 }] })))
      .toEqual({ blockedPeerIds: ["ok"], reports: [{ peerId: "ok", reason: "spam", createdAt: 10 }] });
  });
});
