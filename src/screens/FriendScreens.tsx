import { useState } from "react";
import "./battle.css";
import { FRIEND_REQUIRED_OPTIONS, FRIEND_TURN_OPTIONS, DEFAULT_FRIEND_REQUIRED_COUNT, DEFAULT_FRIEND_TURN_SECONDS, type FriendRequiredCount, type FriendTurnSettings, type FriendTurnSeconds } from "../features/friend/friendMatch";

export type FriendSettings = { turnSeconds: FriendTurnSettings; requiredCount: FriendRequiredCount; names: [string, string] };

const TURN_NOTES: Record<FriendTurnSeconds, string> = { 10: "Quick turns", 15: "Relaxed turns" };
const REQUIRED_NOTES: Record<FriendRequiredCount, string> = { 2: "Short match", 4: "Standard", 6: "Long match" };

function cleanName(value: string, fallback: string): string {
  const trimmed = value.trim().slice(0, 12);
  return trimmed || fallback;
}

export function FriendSetupScreen({ onStart, onBack, error }: { onStart: (settings: FriendSettings) => void; onBack: () => void; error?: string | null }) {
  const [names, setNames] = useState<[string, string]>(["", ""]);
  const [turnSeconds, setTurnSeconds] = useState<FriendTurnSettings>([DEFAULT_FRIEND_TURN_SECONDS, DEFAULT_FRIEND_TURN_SECONDS]);
  const [requiredCount, setRequiredCount] = useState<FriendRequiredCount>(DEFAULT_FRIEND_REQUIRED_COUNT);

  return (
    <section className="battle-setup" aria-labelledby="friend-setup-title">
      <header className="battle-setup-header">
        <button type="button" className="modes-back" aria-label="Back to modes" onClick={onBack}>‹</button>
        <div><span className="modes-kicker">PLAY WITH FRIEND</span><h2 id="friend-setup-title">Pass and play</h2></div>
      </header>

      <fieldset className="battle-group">
        <legend>Players</legend>
        <div className="friend-names">
          <label>Player 1<input value={names[0]} maxLength={12} placeholder="Player 1" onChange={(event) => setNames([event.target.value, names[1]])} /></label>
          <label>Player 2<input value={names[1]} maxLength={12} placeholder="Player 2" onChange={(event) => setNames([names[0], event.target.value])} /></label>
        </div>
      </fieldset>

      {([0, 1] as const).map((playerIndex) => (
        <fieldset className="battle-group" key={playerIndex}>
          <legend>Player {playerIndex + 1} turn length</legend>
          <div className="battle-options" role="radiogroup" aria-label={`Player ${playerIndex + 1} turn length`}>
            {FRIEND_TURN_OPTIONS.map((seconds) => (
              <button key={seconds} type="button" role="radio" aria-checked={turnSeconds[playerIndex] === seconds}
                className={"battle-option" + (turnSeconds[playerIndex] === seconds ? " selected" : "")}
                onClick={() => setTurnSeconds((current) => {
                  const next: FriendTurnSettings = [...current];
                  next[playerIndex] = seconds;
                  return next;
                })}>
                <strong>{seconds} seconds</strong>
                <small>{TURN_NOTES[seconds]}</small>
              </button>
            ))}
          </div>
        </fieldset>
      ))}

      <fieldset className="battle-group">
        <legend>Required words</legend>
        <div className="battle-options" role="radiogroup" aria-label="Required words">
          {FRIEND_REQUIRED_OPTIONS.map((count) => (
            <button key={count} type="button" role="radio" aria-checked={requiredCount === count}
              className={"battle-option" + (requiredCount === count ? " selected" : "")} onClick={() => setRequiredCount(count)}>
              <strong>{count} words</strong>
              <small>{REQUIRED_NOTES[count]}</small>
            </button>
          ))}
        </div>
      </fieldset>

      {error && <p className="battle-error" role="alert">{error}</p>}
      <p className="battle-note">Take turns on one device. A required word passes the turn. Bonus words keep it. Equal scores start a rematch.</p>
      <button type="button" className="battle-start" onClick={() => onStart({
        turnSeconds,
        requiredCount,
        names: [cleanName(names[0], "Player 1"), cleanName(names[1], "Player 2")],
      })}>START MATCH</button>
    </section>
  );
}

export function PassDeviceOverlay({ name, nextName, onReady }: { name: string; nextName: string; onReady: () => void }) {
  return (
    <div className="friend-handoff" role="dialog" aria-modal="true" aria-label="Pass the device">
      <div className="friend-handoff-card">
        <span className="battle-eyebrow">PASS THE DEVICE</span>
        <strong>{name}&apos;s turn</strong>
        <p>{nextName}, look away. Tap when {name} is ready.</p>
        <button type="button" onClick={onReady}>I&apos;M READY</button>
      </div>
    </div>
  );
}
