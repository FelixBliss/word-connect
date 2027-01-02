import { useEffect, useRef, useState } from "react";
import "./battle.css";
import type { PuzzleDefinition } from "../features/vocabulary/types";
import { DEFAULT_FRIEND_REQUIRED_COUNT, FRIEND_TURN_OPTIONS, type FriendMatch, type FriendRequiredCount, type FriendTurnSeconds, type FriendTurnSettings } from "../features/friend/friendMatch";
import { FriendLink, FriendRoom } from "../features/friend/link/friendLink";
import { blockPeer, FRIEND_SAFETY_KEY, isPeerBlocked, parseFriendSafety, reportPeer, unblockPeer, type FriendReportReason } from "../features/friend/safety";

export type LinkConfig = {
  link: FriendLink;
  role: 0 | 1;
  puzzle: PuzzleDefinition;
  turnSeconds: FriendTurnSettings;
  names: [string, string];
  requiredCount: FriendRequiredCount;
  room?: FriendRoom;
  endSession?: () => void;
  entryName?: string;
  initialMatch?: FriendMatch;
  onSnapshot?: (snapshot: FriendMatch) => void;
  /** Clear a completed/ended match while keeping the host's invitation reusable. */
  onPeerEnd?: () => void;
};

type Step = "choose" | "host-setup" | "guest-join";

type SavedInvitation = {
  peerId: string;
  entryName: string;
  hostName: string;
  turnSeconds: FriendTurnSeconds;
  requiredCount: FriendRequiredCount;
  createdAt: number;
  snapshot?: FriendMatch;
};

const INVITATIONS_KEY = "word-connect-friend-invitations-v1";
const GUEST_SESSION_KEY = "word-connect-friend-guest-session-v1";
type SavedGuestSession = { peerId: string; entryName: string; guestName: string; snapshot?: FriendMatch };
function readGuestSession(peerId?: string | null): SavedGuestSession | null {
  try {
    const value = JSON.parse(window.localStorage.getItem(GUEST_SESSION_KEY) ?? "null") as SavedGuestSession | null;
    return value && value.peerId === peerId ? value : null;
  } catch { return null; }
}
function writeGuestSession(session: SavedGuestSession): void {
  try { window.localStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(session)); } catch { /* local storage may be unavailable */ }
}
function saveHostSnapshot(peerId: string, snapshot: FriendMatch): void {
  const entries = readInvitations().map((entry) => entry.peerId === peerId ? { ...entry, snapshot } : entry);
  writeInvitations(entries);
}

/** A guest ending a completed session leaves the named invitation alive, but not its old match. */
function clearHostSnapshot(peerId: string): void {
  const entries = readInvitations().map((entry) => {
    if (entry.peerId !== peerId) return entry;
    const { snapshot: _snapshot, ...invitation } = entry;
    return invitation;
  });
  writeInvitations(entries);
}
const activeRooms = new Map<string, FriendRoom>();
const restoringRooms = new Map<string, Promise<FriendRoom>>();
let activeMatchPeerId: string | null = null;

function cleanName(value: string, fallback: string): string {
  return value.trim().slice(0, 12) || fallback;
}

function readInvitations(): SavedInvitation[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(INVITATIONS_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is SavedInvitation =>
      !!item && typeof item.peerId === "string" && typeof item.entryName === "string"
      && typeof item.hostName === "string" && (item.turnSeconds === 10 || item.turnSeconds === 15)
      && [2, 4, 6].includes(item.requiredCount));
  } catch {
    return [];
  }
}

function writeInvitations(invitations: SavedInvitation[]): void {
  try { window.localStorage.setItem(INVITATIONS_KEY, JSON.stringify(invitations)); } catch { /* storage may be unavailable */ }
}

function removeSavedInvitation(peerId: string): void {
  writeInvitations(readInvitations().filter((entry) => entry.peerId !== peerId));
  activeRooms.get(peerId)?.close();
  activeRooms.delete(peerId);
  restoringRooms.delete(peerId);
}

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch { /* Use the legacy WebView-compatible fallback below. */ }
  try {
    const field = document.createElement("textarea");
    field.value = value;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    field.style.fontSize = "16px";
    document.body.appendChild(field);
    field.select();
    field.setSelectionRange(0, field.value.length);
    const copied = document.execCommand("copy");
    document.body.removeChild(field);
    return copied;
  } catch {
    return false;
  }
}

async function shareInvitation(value: string): Promise<"shared" | "copied" | "failed"> {
  try {
    if (navigator.share) {
      await navigator.share({ title: "Word Connect invitation", text: "Join my Word Connect match:", url: value });
      return "shared";
    }
  } catch (failure) {
    if (failure instanceof Error && failure.name === "AbortError") return "failed";
  }
  return await copyText(value) ? "copied" : "failed";
}

function invitationUrl(entry: SavedInvitation): string {
  // A native Android WebView must share the public web entry point, not its
  // app-local origin (for example capacitor://localhost).
  const publicWebUrl = import.meta.env.VITE_PUBLIC_WEB_APP_URL?.trim();
  // Never generate a capacitor://localhost fallback from a native WebView.
  // The Cloudflare Pages URL is the canonical public join page when no build
  // override is supplied.
  const url = new URL(publicWebUrl || "https://word-connect-c7j.pages.dev/");
  if (url.protocol !== "https:") throw new Error("Friend invitations require a public HTTPS web address.");
  url.search = "";
  url.hash = "";
  url.searchParams.set("friend", entry.peerId);
  url.searchParams.set("entry", entry.entryName);
  const webFallback = url.toString();
  // Always copy a normal HTTPS URL. Android intent:// URLs are not linkified
  // reliably by WhatsApp, SMS and some social apps, so recipients could not tap
  // the invitation or reach its browser fallback. The HTTPS page is universal;
  // verified Android App Links can open the installed app when assetlinks.json
  // is configured for the production signing certificate.
  return webFallback;
}

async function restoreRoom(peerId: string): Promise<FriendRoom> {
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      return await FriendRoom.create(peerId);
    } catch (failure) {
      const isStaleId = failure instanceof Error && failure.message.includes("already active elsewhere");
      if (!isStaleId || attempt === 5) throw failure;
      await new Promise((resolve) => window.setTimeout(resolve, 1200));
    }
  }
  throw new Error("Could not restore this invitation.");
}

function getOrRestoreRoom(peerId: string): Promise<FriendRoom> {
  const existing = activeRooms.get(peerId);
  if (existing) return Promise.resolve(existing);
  const pending = restoringRooms.get(peerId);
  if (pending) return pending;
  const restore = restoreRoom(peerId).then((room) => {
    if (!readInvitations().some((entry) => entry.peerId === peerId)) {
      room.close();
      throw new Error("This invitation was ended.");
    }
    activeRooms.set(peerId, room);
    return room;
  }).finally(() => restoringRooms.delete(peerId));
  restoringRooms.set(peerId, restore);
  return restore;
}

export function FriendSafetyControls({ peerId }: { peerId?: string }) {
  const [record, setRecord] = useState(() => {
    try { return parseFriendSafety(window.localStorage.getItem(FRIEND_SAFETY_KEY)); }
    catch { return { blockedPeerIds: [], reports: [] }; }
  });
  const [reason, setReason] = useState<FriendReportReason>("harassment");
  if (!peerId) return null;
  const blocked = isPeerBlocked(record, peerId);
  const persist = (next: ReturnType<typeof parseFriendSafety>) => {
    setRecord(next);
    try { window.localStorage.setItem(FRIEND_SAFETY_KEY, JSON.stringify(next)); } catch { /* local safety remains active for this screen */ }
  };
  return (
    <section className="battle-group" aria-label="Opponent safety controls">
      <strong>Opponent safety</strong>
      <button type="button" className="battle-secondary" onClick={() => persist(blocked ? unblockPeer(record, peerId) : blockPeer(record, peerId))}>
        {blocked ? "UNBLOCK OPPONENT" : "BLOCK OPPONENT"}
      </button>
      <label className="battle-label">Report reason
        <select className="link-name" value={reason} onChange={(event) => setReason(event.target.value as FriendReportReason)}>
          <option value="harassment">Harassment</option>
          <option value="inappropriate-name">Inappropriate player name</option>
          <option value="spam">Spam or repeated invitations</option>
          <option value="cheating">Cheating</option>
          <option value="other">Other</option>
        </select>
      </label>
      <button type="button" className="battle-secondary" onClick={() => persist(reportPeer(record, peerId, reason))}>REPORT OPPONENT</button>
      <small>These controls save this PeerJS ID on this device. They do not submit reports to a moderation team or block a different ID used on another device.</small>
    </section>
  );
}

export function FriendLinkScreen({ onBack, onReady, makePuzzle, initialPeerId, initialEntryName }: {
  onBack: () => void;
  onReady: (config: LinkConfig) => void;
  makePuzzle: (requiredCount: FriendRequiredCount) => PuzzleDefinition;
  initialPeerId?: string | null;
  initialEntryName?: string;
}) {
  const [step, setStep] = useState<Step>(() => initialPeerId ? "guest-join" : "choose");
  const [entryName, setEntryName] = useState("");
  const [hostName, setHostName] = useState("");
  const [guestName, setGuestName] = useState(() => readGuestSession(initialPeerId)?.guestName ?? "");
  const [turnSeconds, setTurnSeconds] = useState<FriendTurnSeconds>(10);
  const requiredCount = DEFAULT_FRIEND_REQUIRED_COUNT;
  const [invitations, setInvitations] = useState<SavedInvitation[]>(() => initialPeerId ? [] : readInvitations());
  const invitationsRef = useRef(invitations);
  invitationsRef.current = invitations;
  const [roomStatus, setRoomStatus] = useState<Record<string, string>>({});
  const [copiedPeerId, setCopiedPeerId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [safetyRecord, setSafetyRecord] = useState(() => {
    try { return parseFriendSafety(window.localStorage.getItem(FRIEND_SAFETY_KEY)); }
    catch { return { blockedPeerIds: [], reports: [] }; }
  });
  const [reportReason, setReportReason] = useState<FriendReportReason>("harassment");
  const persistSafety = (next: ReturnType<typeof parseFriendSafety>) => {
    setSafetyRecord(next);
    try { window.localStorage.setItem(FRIEND_SAFETY_KEY, JSON.stringify(next)); } catch { /* local storage may be unavailable */ }
  };
  const hostBlocked = !!initialPeerId && isPeerBlocked(safetyRecord, initialPeerId);
  const makePuzzleRef = useRef(makePuzzle);
  const onReadyRef = useRef(onReady);
  makePuzzleRef.current = makePuzzle;
  onReadyRef.current = onReady;

  useEffect(() => {
    if (!initialPeerId) writeInvitations(invitations);
  }, [invitations, initialPeerId]);

  // Rehydrate every saved named invitation after refresh. Room objects live outside this
  // screen so the host connection survives while the game screen is mounted.
  useEffect(() => {
    if (initialPeerId) return;
    for (const entry of invitationsRef.current) {
      const attach = (room: FriendRoom) => {
        activeRooms.set(entry.peerId, room);
        setRoomStatus((current) => ({ ...current, [entry.peerId]: "Ready to accept a guest" }));
        room.onConnection((link) => {
          if (activeMatchPeerId && activeMatchPeerId !== entry.peerId) {
            link.close();
            return;
          }
          activeMatchPeerId = entry.peerId;
          link.onClose(() => {
            if (activeMatchPeerId === entry.peerId) activeMatchPeerId = null;
            const latest = readInvitations().find((saved) => saved.peerId === entry.peerId);
            if (latest?.snapshot?.phase === "finished") clearHostSnapshot(entry.peerId);
          });
          void (async () => {
            try {
              await link.waitForOpen();
              const hello = await link.waitForMessage("hello", 30000);
              const latestEntry = readInvitations().find((saved) => saved.peerId === entry.peerId) ?? entry;
              const state = latestEntry.snapshot;
              const puzzle = state?.puzzle ?? makePuzzleRef.current(latestEntry.requiredCount);
              const names: [string, string] = state
                ? [state.players[0].name, state.players[1].name]
                : [cleanName(latestEntry.hostName, "Host"), cleanName(hello.name, "Friend")];
              const turns: FriendTurnSettings = [latestEntry.turnSeconds, latestEntry.turnSeconds];
              if (!link.send({ t: "match", puzzle, turnSeconds: turns, names, requiredCount: latestEntry.requiredCount, ...(state ? { state } : {}) })) {
                throw new Error("The guest connection closed before the match could start.");
              }
              setRoomStatus((current) => ({ ...current, [entry.peerId]: "Match in progress" }));
              onReadyRef.current({
                link,
                role: 0,
                puzzle,
                turnSeconds: turns,
                names,
                requiredCount: latestEntry.requiredCount,
                room,
                entryName: latestEntry.entryName,
                ...(state ? { initialMatch: state } : {}),
                onSnapshot: (snapshot) => saveHostSnapshot(entry.peerId, snapshot),
                onPeerEnd: () => {
                  clearHostSnapshot(entry.peerId);
                  setInvitations((current) => current.map((item) => {
                    if (item.peerId !== entry.peerId) return item;
                    const { snapshot: _snapshot, ...invitation } = item;
                    return invitation;
                  }));
                },
                endSession: () => removeSavedInvitation(entry.peerId),
              });
            } catch (failure) {
              link.close();
              setRoomStatus((current) => ({
                ...current,
                [entry.peerId]: failure instanceof Error ? failure.message : "Could not start the match.",
              }));
            }
          })();
        });
      };

      setRoomStatus((current) => ({ ...current, [entry.peerId]: "Reconnecting invitation…" }));
      void getOrRestoreRoom(entry.peerId).then(attach).catch((failure: unknown) => {
        setRoomStatus((current) => ({
          ...current,
          [entry.peerId]: failure instanceof Error ? failure.message : "Could not restore this invitation.",
        }));
      });
    }
  }, [initialPeerId]);

  const hostCreate = async () => {
    const label = entryName.trim().slice(0, 32);
    if (!label) {
      setError("Give this invitation an entry name first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const room = await FriendRoom.create();
      const entry: SavedInvitation = {
        peerId: room.id,
        entryName: label,
        hostName: cleanName(hostName, "Host"),
        turnSeconds,
        requiredCount,
        createdAt: Date.now(),
      };
      activeRooms.set(entry.peerId, room);
      setInvitations((current) => [...current, entry]);
      setEntryName("");
      setRoomStatus((current) => ({ ...current, [entry.peerId]: "Ready to accept a guest" }));
      room.onConnection((link) => {
        if (activeMatchPeerId && activeMatchPeerId !== entry.peerId) {
          link.close();
          return;
        }
        activeMatchPeerId = entry.peerId;
        link.onClose(() => {
          if (activeMatchPeerId === entry.peerId) activeMatchPeerId = null;
          const latest = readInvitations().find((saved) => saved.peerId === entry.peerId);
          if (latest?.snapshot?.phase === "finished") clearHostSnapshot(entry.peerId);
        });
        void (async () => {
          try {
            await link.waitForOpen();
            const hello = await link.waitForMessage("hello", 30000);
            const latestEntry = readInvitations().find((saved) => saved.peerId === entry.peerId) ?? entry;
            const state = latestEntry.snapshot;
            const puzzle = state?.puzzle ?? makePuzzleRef.current(latestEntry.requiredCount);
            const names: [string, string] = state
              ? [state.players[0].name, state.players[1].name]
              : [latestEntry.hostName, cleanName(hello.name, "Friend")];
            const turns: FriendTurnSettings = [latestEntry.turnSeconds, latestEntry.turnSeconds];
            if (!link.send({ t: "match", puzzle, turnSeconds: turns, names, requiredCount: latestEntry.requiredCount, ...(state ? { state } : {}) })) {
              throw new Error("The guest connection closed before the match could start.");
            }
            setRoomStatus((current) => ({ ...current, [entry.peerId]: "Match in progress" }));
            onReadyRef.current({
              link,
              role: 0,
              puzzle,
              turnSeconds: turns,
              names,
              requiredCount: entry.requiredCount,
              room,
              entryName: entry.entryName,
              ...(state ? { initialMatch: state } : {}),
              onSnapshot: (snapshot) => { saveHostSnapshot(entry.peerId, snapshot); setInvitations((current) => current.map((item) => item.peerId === entry.peerId ? { ...item, snapshot } : item)); },
              onPeerEnd: () => {
                clearHostSnapshot(entry.peerId);
                setInvitations((current) => current.map((item) => {
                  if (item.peerId !== entry.peerId) return item;
                  const { snapshot: _snapshot, ...invitation } = item;
                  return invitation;
                }));
              },
              endSession: () => removeSavedInvitation(entry.peerId),
            });
          } catch (failure) {
            link.close();
            setRoomStatus((current) => ({
              ...current,
              [entry.peerId]: failure instanceof Error ? failure.message : "Could not start the match.",
            }));
          }
        })();
      });
      setStep("choose");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not create this invitation.");
    } finally {
      setBusy(false);
    }
  };

  const guestJoin = async () => {
    if (!initialPeerId) {
      setError("This invitation link is missing its room address. Ask the host to share the link again.");
      return;
    }
    let safety = { blockedPeerIds: [], reports: [] } as ReturnType<typeof parseFriendSafety>;
    try { safety = parseFriendSafety(window.localStorage.getItem(FRIEND_SAFETY_KEY)); } catch { /* local storage may be unavailable */ }
    if (isPeerBlocked(safety, initialPeerId)) {
      setError("This invitation belongs to a player you have blocked. Unblock them in Friend Link safety settings before joining.");
      return;
    }
    setBusy(true);
    setError(null);
    let link: FriendLink | null = null;
    try {
      link = await FriendLink.join(initialPeerId);
      await link.waitForOpen();
      const name = cleanName(guestName || readGuestSession(initialPeerId)?.guestName || "", "Friend");
      if (!link.send({ t: "hello", name })) {
        throw new Error("Could not send your name to the host. Try joining again.");
      }
      const match = await link.waitForMessage("match", 30000);
      const session: SavedGuestSession = { peerId: initialPeerId, entryName: initialEntryName ?? "", guestName: name, ...(match.state ? { snapshot: match.state } : {}) };
      writeGuestSession(session);
      onReady({
        link,
        role: 1,
        puzzle: match.puzzle,
        turnSeconds: match.turnSeconds,
        names: match.names,
        requiredCount: match.requiredCount,
        entryName: initialEntryName,
        ...(match.state ? { initialMatch: match.state } : {}),
        onSnapshot: (snapshot) => writeGuestSession({ ...session, snapshot }),
        endSession: () => { try { window.localStorage.removeItem(GUEST_SESSION_KEY); } catch { /* ignore */ } },
      });
    } catch (failure) {
      link?.close();
      setError(failure instanceof Error ? failure.message : "Could not join this invitation.");
    } finally {
      setBusy(false);
    }
  };

  const endInvitation = (entry: SavedInvitation) => {
    removeSavedInvitation(entry.peerId);
    setInvitations((current) => current.filter((item) => item.peerId !== entry.peerId));
  };

  const hostHasSettings = entryName.trim().length > 0;
  const handleBack = () => {
    if (step === "host-setup") {
      setError(null);
      setStep("choose");
    } else {
      onBack();
    }
  };

  return (
    <section className="battle-setup link-setup" aria-labelledby="link-title">
      <header className="battle-setup-header">
        <button type="button" className="modes-back" aria-label="Back to modes" onClick={handleBack}>‹</button>
        <div><span className="modes-kicker">FRIEND LINK</span><h2 id="link-title">{initialPeerId ? "Join invitation" : "Named invitations"}</h2></div>
      </header>

      {step === "choose" && (
        <>
          <p className="battle-note">Create a named invitation and share its link. Guests tap the link, enter their name and join directly. Offline campaign gameplay works without internet; Friend Link itself needs an internet connection on both devices and the host must stay online.</p>
          <button type="button" className="battle-start" onClick={() => { setError(null); setStep("host-setup"); }}>CREATE INVITATION</button>
          {invitations.length > 0 && (
            <div className="link-invitation-list" aria-label="Saved invitations">
              <h3>YOUR SAVED INVITATIONS</h3>
              {invitations.map((entry) => (
                <article className="link-invitation" key={entry.peerId}>
                  <div className="link-invitation-copy">
                    <strong>{entry.entryName}</strong>
                    <span>Host: {entry.hostName}</span>
                    <small>{roomStatus[entry.peerId] ?? "Restoring invitation…"}</small>
                    <a className="link-invitation-url link-invitation-anchor" href={invitationUrl(entry)} target="_blank" rel="noopener noreferrer">{invitationUrl(entry)}</a>
                  </div>
                  <div className="link-invitation-actions">
                    <button type="button" className="link-secondary" disabled={roomStatus[entry.peerId] !== "Ready to accept a guest"} onClick={async () => {
                      const result = await shareInvitation(invitationUrl(entry));
                      setCopiedPeerId(result === "shared" || result === "copied" ? entry.peerId : null);
                      if (result === "failed") setError("Could not share automatically. Tap the invitation address to open it, or copy the address manually.");
                    }}>{copiedPeerId === entry.peerId ? "LINK READY" : "SHARE INVITATION"}</button>
                    <button type="button" className="link-secondary" onClick={() => endInvitation(entry)}>END INVITATION</button>
                  </div>
                </article>
              ))}
            </div>
          )}
          {error && <p className="battle-error" role="alert">{error}</p>}
        </>
      )}

      {step === "host-setup" && (
        <>
          <fieldset className="battle-group">
            <legend>Invitation entry name</legend>
            <input className="link-name" aria-label="Invitation entry name" value={entryName} maxLength={32} placeholder="Family, Ama, Kofi…" onChange={(event) => setEntryName(event.target.value)} />
          </fieldset>
          <fieldset className="battle-group">
            <legend>Your player name</legend>
            <input className="link-name" aria-label="Your player name" value={hostName} maxLength={12} placeholder="Host" onChange={(event) => setHostName(event.target.value)} />
          </fieldset>
          <fieldset className="battle-group">
            <legend>Turn length (both players)</legend>
            <div className="battle-options" role="radiogroup" aria-label="Turn length">
              {FRIEND_TURN_OPTIONS.map((seconds) => (
                <button key={seconds} type="button" role="radio" aria-checked={turnSeconds === seconds}
                  className={"battle-option" + (turnSeconds === seconds ? " selected" : "")} onClick={() => setTurnSeconds(seconds)}>
                  <strong>{seconds} seconds</strong>
                </button>
              ))}
            </div>
          </fieldset>
          {error && <p className="battle-error" role="alert">{error}</p>}
          <button type="button" className="battle-start" disabled={busy || !hostHasSettings} onClick={hostCreate}>{busy ? "CREATING…" : "CREATE INVITATION"}</button>
        </>
      )}

      {step === "guest-join" && (
        <>
          <p className="battle-note">Joining {initialEntryName || "the host's invitation"}. Friend Link needs internet on both devices and the host must be online. Offline solo gameplay remains available. If the connection has expired, ask the host to reopen the invitation and share it again.</p>
          <fieldset className="battle-group">
            <legend>Your player name</legend>
            <input className="link-name" aria-label="Your player name" value={guestName} maxLength={12} placeholder="Your name" onChange={(event) => setGuestName(event.target.value)} />
          </fieldset>
          {initialPeerId && (
            <section className="battle-group" aria-label="Player safety controls">
              <legend>Player safety</legend>
              <button type="button" className="battle-secondary" onClick={() => persistSafety(hostBlocked ? unblockPeer(safetyRecord, initialPeerId) : blockPeer(safetyRecord, initialPeerId))}>
                {hostBlocked ? "UNBLOCK HOST" : "BLOCK HOST"}
              </button>
              <label className="battle-label">Report reason
                <select className="link-name" value={reportReason} onChange={(event) => setReportReason(event.target.value as FriendReportReason)}>
                  <option value="harassment">Harassment</option>
                  <option value="inappropriate-name">Inappropriate player name</option>
                  <option value="spam">Spam or repeated invitations</option>
                  <option value="cheating">Cheating</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <button type="button" className="battle-secondary" onClick={() => persistSafety(reportPeer(safetyRecord, initialPeerId, reportReason))}>REPORT HOST</button>
              <small>Reports are stored on this device only and are not sent to a moderation team.</small>
            </section>
          )}
          {error && <p className="battle-error" role="alert">{error}</p>}
          <button type="button" className="battle-start" disabled={busy || !initialPeerId || hostBlocked} onClick={guestJoin}>{busy ? "JOINING…" : hostBlocked ? "HOST BLOCKED" : "JOIN MATCH"}</button>
        </>
      )}
    </section>
  );
}
