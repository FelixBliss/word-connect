import { describe, expect, it } from "vitest";
import { parseFriendInvitation } from "./invitation";

describe("Friend Link invitation URLs", () => {
  it("parses public web invitation links", () => {
    expect(parseFriendInvitation("https://word-connect-c7j.pages.dev/?friend=peer_123&entry=abc"))
      .toEqual({ peerId: "peer_123", entryName: "abc" });
  });
  it("parses Android custom-scheme links", () => {
    expect(parseFriendInvitation("wordconnect://friend/peer-123?entry=room"))
      .toEqual({ peerId: "peer-123", entryName: "room" });
    expect(parseFriendInvitation("wordconnect://friend?friend=peer_123"))
      .toEqual({ peerId: "peer_123", entryName: "" });
  });
  it("rejects unsafe schemes and malformed peer identifiers", () => {
    expect(parseFriendInvitation("javascript:alert(1)")).toBeNull();
    expect(parseFriendInvitation("wordconnect://friend?friend=bad%20id")).toBeNull();
    expect(parseFriendInvitation("https://example.com/")).toBeNull();
  });
});
