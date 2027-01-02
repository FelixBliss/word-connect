export type FriendInvitation = { peerId: string; entryName: string };

/** Accept public HTTPS invitations and the app's explicit wordconnect:// scheme. */
export function parseFriendInvitation(input: string): FriendInvitation | null {
  try {
    const url = new URL(input);
    const scheme = url.protocol.toLowerCase();
    if (scheme !== "https:" && scheme !== "http:" && scheme !== "wordconnect:") return null;
    let peerId = url.searchParams.get("friend") ?? "";
    if (scheme === "wordconnect:" && url.hostname.toLowerCase() === "friend") {
      peerId ||= url.pathname.split("/").filter(Boolean)[0] ?? "";
    }
    const entryName = (url.searchParams.get("entry") ?? "").trim().slice(0, 40);
    if (!peerId || peerId.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(peerId)) return null;
    return { peerId, entryName };
  } catch {
    return null;
  }
}
