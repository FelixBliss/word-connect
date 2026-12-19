import { useEffect, useRef, useState } from "react";
import "./battle.css";
import type { PuzzleDefinition } from "../features/vocabulary/types";
import { DEFAULT_FRIEND_REQUIRED_COUNT, FRIEND_REQUIRED_OPTIONS, FRIEND_TURN_OPTIONS, type FriendRequiredCount, type FriendTurnSeconds, type FriendTurnSettings } from "../features/friend/friendMatch";
import { FriendLink, FriendRoom } from "../features/friend/link/friendLink";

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
};

type Step = "choose" | "host-setup" | "guest-join";

type SavedInvitation = {
  peerId: string;
  entryName: string;
  hostName: string;
  turnSeconds: FriendTurnSeconds;
  guestTurnSeconds: FriendTurnSeconds;
  requiredCount: FriendRequiredCount;
  createdAt: number;
};

const INVITATIONS_KEY = "word-connect-friend-invitations-v1";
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
      && (item.guestTurnSeconds === 10 || item.guestTurnSeconds === 15)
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
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

function invitationUrl(entry: SavedInvitation): string {
  // A native Android WebView must share the public web entry point, not its
  // app-local origin (for example capacitor://localhost).
  const publicWebUrl = import.meta.env.VITE_PUBLIC_WEB_APP_URL?.trim();
  const url = new URL(publicWebUrl || window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("friend", entry.peerId);
  url.searchParams.set("entry", entry.entryName);
  return url.toString();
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
  const [guestName, setGuestName] = useState("");
  const [turnSeconds, setTurnSeconds] = useState<FriendTurnSeconds>(10);
  const [guestTurnSeconds, setGuestTurnSeconds] = useState<FriendTurnSeconds>(10);
  const [requiredCount, setRequiredCount] = useState<FriendRequiredCount>(DEFAULT_FRIEND_REQUIRED_COUNT);
  const [invitations, setInvitations] = useState<SavedInvitation[]>(() => initialPeerId ? [] : readInvitations());
  const [roomStatus, setRoomStatus] = useState<Record<string, string>>({});
  const [copiedPeerId, setCopiedPeerId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
    for (const entry of invitations) {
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
          });
          void (async () => {
            try {
              await link.waitForOpen();
              const hello = await link.waitForMessage("hello", 30000);
              const puzzle = makePuzzleRef.current(entry.requiredCount);
              const names: [string, string] = [cleanName(entry.hostName, "Host"), cleanName(hello.name, "Friend")];
              const turns: FriendTurnSettings = [entry.turnSeconds, entry.guestTurnSeconds];
              if (!link.send({ t: "match", puzzle, turnSeconds: turns, names, requiredCount: entry.requiredCount })) {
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
  }, [invitations, initialPeerId]);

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
        guestTurnSeconds,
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
        });
        void (async () => {
          try {
            await link.waitForOpen();
            const hello = await link.waitForMessage("hello", 30000);
            const puzzle = makePuzzleRef.current(entry.requiredCount);
            const names: [string, string] = [entry.hostName, cleanName(hello.name, "Friend")];
            const turns: FriendTurnSettings = [entry.turnSeconds, entry.guestTurnSeconds];
            if (!link.send({ t: "match", puzzle, turnSeconds: turns, names, requiredCount: entry.requiredCount })) {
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
    setBusy(true);
    setError(null);
    let link: FriendLink | null = null;
    try {
      link = await FriendLink.join(initialPeerId);
      await link.waitForOpen();
      if (!link.send({ t: "hello", name: cleanName(guestName, "Friend") })) {
        throw new Error("Could not send your name to the host. Try joining again.");
      }
      const match = await link.waitForMessage("match", 30000);
      onReady({
        link,
        role: 1,
        puzzle: match.puzzle,
        turnSeconds: match.turnSeconds,
        names: match.names,
        requiredCount: match.requiredCount,
        entryName: initialEntryName,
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
          <p className="battle-note">Create a named invitation and share its link. Guests open the link, enter their name and join directly. Saved invitations stay here until you end them.</p>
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
                    <input className="link-invitation-url" aria-label={"Invitation link for " + entry.entryName} readOnly value={invitationUrl(entry)} />
                  </div>
                  <div className="link-invitation-actions">
                    <button type="button" className="link-secondary" disabled={roomStatus[entry.peerId] !== "Ready to accept a guest"} onClick={async () => {
                      const copied = await copyText(invitationUrl(entry));
                      setCopiedPeerId(copied ? entry.peerId : null);
                    }}>{copiedPeerId === entry.peerId ? "LINK COPIED" : "SHARE LINK"}</button>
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
            <legend>Your turn length</legend>
            <div className="battle-options" role="radiogroup" aria-label="Your turn length">
              {FRIEND_TURN_OPTIONS.map((seconds) => (
                <button key={seconds} type="button" role="radio" aria-checked={turnSeconds === seconds}
                  className={"battle-option" + (turnSeconds === seconds ? " selected" : "")} onClick={() => setTurnSeconds(seconds)}>
                  <strong>{seconds} seconds</strong>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="battle-group">
            <legend>Guest turn length</legend>
            <div className="battle-options" role="radiogroup" aria-label="Guest turn length">
              {FRIEND_TURN_OPTIONS.map((seconds) => (
                <button key={seconds} type="button" role="radio" aria-checked={guestTurnSeconds === seconds}
                  className={"battle-option" + (guestTurnSeconds === seconds ? " selected" : "")} onClick={() => setGuestTurnSeconds(seconds)}>
                  <strong>{seconds} seconds</strong>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="battle-group">
            <legend>Required words</legend>
            <div className="battle-options" role="radiogroup" aria-label="Required words">
              {FRIEND_REQUIRED_OPTIONS.map((count) => (
                <button key={count} type="button" role="radio" aria-checked={requiredCount === count}
                  className={"battle-option" + (requiredCount === count ? " selected" : "")} onClick={() => setRequiredCount(count)}>
                  <strong>{count} words</strong>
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
          <p className="battle-note">Joining {initialEntryName || "the host's invitation"}. The host controls the match settings.</p>
          <fieldset className="battle-group">
            <legend>Your player name</legend>
            <input className="link-name" aria-label="Your player name" value={guestName} maxLength={12} placeholder="Your name" onChange={(event) => setGuestName(event.target.value)} />
          </fieldset>
          {error && <p className="battle-error" role="alert">{error}</p>}
          <button type="button" className="battle-start" disabled={busy || !initialPeerId} onClick={guestJoin}>{busy ? "JOINING…" : "JOIN MATCH"}</button>
        </>
      )}
    </section>
  );
}
