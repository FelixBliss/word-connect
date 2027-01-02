/**
 * Device-local Friend Link safety controls.
 *
 * This is intentionally a local deny-list/report queue, not a claim of global
 * moderation: cross-device enforcement requires a trusted server-side identity
 * and report endpoint. Never put private chat contents or contact details here.
 */
export type FriendReportReason = "harassment" | "inappropriate-name" | "spam" | "cheating" | "other";
export type FriendSafetyRecord = {
  blockedPeerIds: string[];
  reports: Array<{ peerId: string; reason: FriendReportReason; createdAt: number }>;
};
export const FRIEND_SAFETY_KEY = "word-connect-friend-safety-v1";
const MAX_BLOCKED = 500;
const MAX_REPORTS = 100;

export function parseFriendSafety(raw: string | null): FriendSafetyRecord {
  try {
    const value = JSON.parse(raw ?? "null") as Partial<FriendSafetyRecord> | null;
    const blockedPeerIds = Array.isArray(value?.blockedPeerIds)
      ? [...new Set(value.blockedPeerIds.filter((id): id is string => typeof id === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(id)))].slice(-MAX_BLOCKED)
      : [];
    const reports = Array.isArray(value?.reports)
      ? value.reports.filter((r): r is FriendSafetyRecord["reports"][number] =>
        !!r && typeof r.peerId === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(r.peerId)
        && ["harassment", "inappropriate-name", "spam", "cheating", "other"].includes(r.reason)
        && Number.isSafeInteger(r.createdAt) && r.createdAt >= 0).slice(-MAX_REPORTS)
      : [];
    return { blockedPeerIds, reports };
  } catch {
    return { blockedPeerIds: [], reports: [] };
  }
}

export function isPeerBlocked(record: FriendSafetyRecord, peerId: string): boolean {
  return record.blockedPeerIds.includes(peerId);
}
export function blockPeer(record: FriendSafetyRecord, peerId: string): FriendSafetyRecord {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(peerId)) return record;
  return { ...record, blockedPeerIds: [...new Set([...record.blockedPeerIds, peerId])].slice(-MAX_BLOCKED) };
}
export function unblockPeer(record: FriendSafetyRecord, peerId: string): FriendSafetyRecord {
  return { ...record, blockedPeerIds: record.blockedPeerIds.filter((id) => id !== peerId) };
}
export function reportPeer(record: FriendSafetyRecord, peerId: string, reason: FriendReportReason, now = Date.now()): FriendSafetyRecord {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(peerId) || !["harassment", "inappropriate-name", "spam", "cheating", "other"].includes(reason)) return record;
  const recent = record.reports.filter((r) => r.peerId !== peerId || now < r.createdAt || now - r.createdAt < 24 * 60 * 60 * 1000);
  if (recent.some((r) => r.peerId === peerId && r.reason === reason)) return record;
  return { ...record, reports: [...recent, { peerId, reason, createdAt: now }].slice(-MAX_REPORTS) };
}
