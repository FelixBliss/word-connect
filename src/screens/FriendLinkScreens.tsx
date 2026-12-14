import { useEffect, useRef, useState } from "react";
import "./battle.css";
import type { PuzzleDefinition } from "../features/vocabulary/types";
import { DEFAULT_FRIEND_REQUIRED_COUNT, FRIEND_REQUIRED_OPTIONS, FRIEND_TURN_OPTIONS, type FriendRequiredCount, type FriendTurnSeconds, type FriendTurnSettings } from "../features/friend/friendMatch";
import { FriendLink } from "../features/friend/link/friendLink";
import { parseLinkMessage } from "../features/friend/link/protocol";

export type LinkConfig = {
  link: FriendLink;
  role: 0 | 1;
  puzzle: PuzzleDefinition;
  turnSeconds: FriendTurnSettings;
  names: [string, string];
  requiredCount: FriendRequiredCount;
};

type Step = "choose" | "host-setup" | "host-code" | "guest-code" | "guest-reply";

function cleanName(value: string, fallback: string): string {
  return value.trim().slice(0, 12) || fallback;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function CodeBox({ label, code, readOnly, value, onChange, placeholder }: {
  label: string; code?: string; readOnly?: boolean; value?: string; onChange?: (value: string) => void; placeholder?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="link-code">
      <label>
        {label}
        <textarea
          readOnly={readOnly}
          value={readOnly ? code ?? "" : value ?? ""}
          onChange={(event) => onChange?.(event.target.value)}
          placeholder={placeholder}
          rows={5}
          spellCheck={false}
          autoCapitalize="off"
          aria-label={label}
        />
      </label>
      {readOnly && code && (
        <button type="button" className="link-secondary" onClick={async () => setCopied(await copyText(code))}>
          {copied ? "COPIED" : "COPY CODE"}
        </button>
      )}
    </div>
  );
}

export function FriendLinkScreen({ onBack, onReady, makePuzzle }: {
  onBack: () => void;
  onReady: (config: LinkConfig) => void;
  makePuzzle: (requiredCount: FriendRequiredCount) => PuzzleDefinition;
}) {
  const [step, setStep] = useState<Step>("choose");
  const [name, setName] = useState("");
  const [turnSeconds, setTurnSeconds] = useState<FriendTurnSeconds>(10);
  const [guestTurnSeconds, setGuestTurnSeconds] = useState<FriendTurnSeconds>(10);
  const [requiredCount, setRequiredCount] = useState<FriendRequiredCount>(DEFAULT_FRIEND_REQUIRED_COUNT);
  const [hostCode, setHostCode] = useState("");
  const [pastedHostCode, setPastedHostCode] = useState("");
  const [replyCode, setReplyCode] = useState("");
  const [pastedReply, setPastedReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const linkRef = useRef<FriendLink | null>(null);
  const finishedRef = useRef(false);

  // The link belongs to the match once it starts; otherwise it is closed when this screen leaves.
  useEffect(() => () => {
    if (!finishedRef.current) linkRef.current?.close();
  }, []);

  const fail = (message: unknown) => {
    setBusy(false);
    setError(message instanceof Error ? message.message : "Something went wrong. Try again.");
  };

  const hostCreate = async () => {
    setBusy(true); setError(null);
    try {
      const { link, code } = await FriendLink.host();
      linkRef.current?.close();
      linkRef.current = link;
      setHostCode(code);
      setStep("host-code");
    } catch (failure) { fail(failure); return; }
    setBusy(false);
  };

  const hostConnect = async () => {
    const link = linkRef.current;
    if (!link) return;
    setBusy(true); setError(null);
    try {
      await link.acceptReply(pastedReply);
      await link.waitForOpen();
      const hello = await new Promise<{ name: string; turnSeconds: FriendTurnSeconds }>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error("Your friend did not send their name. Try connecting again.")), 20000);
        const unsubscribe = link.onMessage((message) => {
          if (message.t !== "hello") return;
          window.clearTimeout(timer);
          unsubscribe();
          resolve({ name: message.name, turnSeconds: message.turnSeconds });
        });
      });
      const puzzle = makePuzzle(requiredCount);
      const names: [string, string] = [cleanName(name, "Host"), cleanName(hello.name, "Friend")];
      const matchTurns: FriendTurnSettings = [turnSeconds, hello.turnSeconds];
      if (!link.send({ t: "match", puzzle, turnSeconds: matchTurns, names, requiredCount })) {
        throw new Error("The connection closed before the match could start. Create a new code and try again.");
      }
      finishedRef.current = true;
      onReady({ link, role: 0, puzzle, turnSeconds: matchTurns, names, requiredCount });
    } catch (failure) { fail(failure); }
  };

  const guestJoin = async () => {
    setBusy(true); setError(null);
    try {
      const { link, code } = await FriendLink.join(pastedHostCode);
      linkRef.current?.close();
      linkRef.current = link;
      setReplyCode(code);
      setStep("guest-reply");
      await link.waitForOpen();
      if (!link.send({ t: "hello", name: cleanName(name, "Friend"), turnSeconds: guestTurnSeconds })) {
        throw new Error("The connection closed before your settings could be sent. Try again with a new code.");
      }
      const match = await new Promise<Extract<ReturnType<typeof parseLinkMessage>, { t: "match" }>>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error("The host did not start the match. Check the codes and try again.")), 30000);
        const unsubscribe = link.onMessage((message) => {
          if (message.t !== "match") return;
          window.clearTimeout(timer);
          unsubscribe();
          resolve(message);
        });
      });
      finishedRef.current = true;
      onReady({ link, role: 1, puzzle: match.puzzle, turnSeconds: match.turnSeconds, names: match.names, requiredCount: match.requiredCount as FriendRequiredCount });
    } catch (failure) { fail(failure); }
  };

  const hostHasReply = pastedReply.trim().length > 0;

  return (
    <section className="battle-setup link-setup" aria-labelledby="link-title">
      <header className="battle-setup-header">
        <button type="button" className="modes-back" aria-label="Back to modes" onClick={() => { linkRef.current?.close(); onBack(); }}>‹</button>
        <div><span className="modes-kicker">FRIEND LINK</span><h2 id="link-title">Play online by code</h2></div>
      </header>

      {step === "choose" && (
        <>
          <p className="battle-note">No account or server. One player makes a code, the other pastes it, and the phones connect directly.</p>
          <button type="button" className="battle-start" onClick={() => setStep("host-setup")}>HOST A MATCH</button>
          <button type="button" className="link-secondary wide" onClick={() => setStep("guest-code")}>JOIN WITH A CODE</button>
        </>
      )}

      {step === "host-setup" && (
        <>
          <fieldset className="battle-group">
            <legend>Your name</legend>
            <input className="link-name" aria-label="Your name" value={name} maxLength={12} placeholder="Host" onChange={(event) => setName(event.target.value)} />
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
          <button type="button" className="battle-start" disabled={busy} onClick={hostCreate}>{busy ? "PREPARING…" : "CREATE MATCH CODE"}</button>
        </>
      )}

      {step === "host-code" && (
        <>
          <CodeBox label="1. Send this code to your friend" code={hostCode} readOnly />
          <CodeBox label="2. Paste your friend's reply code" value={pastedReply} onChange={setPastedReply} placeholder="Paste reply code" />
          {error && <p className="battle-error" role="alert">{error}</p>}
          <button type="button" className="battle-start" disabled={!hostHasReply || busy} onClick={hostConnect}>{busy ? "CONNECTING…" : "CONNECT"}</button>
        </>
      )}

      {step === "guest-code" && (
        <>
          <fieldset className="battle-group">
            <legend>Your name</legend>
            <input className="link-name" aria-label="Your name" value={name} maxLength={12} placeholder="Friend" onChange={(event) => setName(event.target.value)} />
          </fieldset>
          <fieldset className="battle-group">
            <legend>Your turn length</legend>
            <div className="battle-options" role="radiogroup" aria-label="Your turn length">
              {FRIEND_TURN_OPTIONS.map((seconds) => (
                <button key={seconds} type="button" role="radio" aria-checked={guestTurnSeconds === seconds}
                  className={"battle-option" + (guestTurnSeconds === seconds ? " selected" : "")} onClick={() => setGuestTurnSeconds(seconds)}>
                  <strong>{seconds} seconds</strong>
                </button>
              ))}
            </div>
          </fieldset>
          <CodeBox label="Paste the host's code" value={pastedHostCode} onChange={setPastedHostCode} placeholder="Paste host code" />
          {error && <p className="battle-error" role="alert">{error}</p>}
          <button type="button" className="battle-start" disabled={!pastedHostCode.trim() || busy} onClick={guestJoin}>{busy ? "PREPARING…" : "CREATE REPLY CODE"}</button>
        </>
      )}

      {step === "guest-reply" && (
        <>
          <CodeBox label="Send this reply code back to the host" code={replyCode} readOnly />
          <p className="battle-note" role="status">Waiting for the host to paste this code and connect…</p>
          {error && <p className="battle-error" role="alert">{error}</p>}
        </>
      )}
    </section>
  );
}
