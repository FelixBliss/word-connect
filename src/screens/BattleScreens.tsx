import { useState } from "react";
import "./battle.css";
import { BATTLE_TURN_OPTIONS, type BattleOutcome, type BattleTurnSeconds } from "../features/battle/battle";
import { COMPUTER_PROFILES, type ComputerDifficulty } from "../features/battle/computer";

const DIFFICULTY_NOTES: Record<ComputerDifficulty, string> = {
  easy: "Slower search · usually spots shorter answers first.",
  medium: "Balanced search · handles a wider mix of answers.",
  hard: "Faster search · prioritises longer and trickier answers.",
};

const TURN_NOTES: Record<BattleTurnSeconds, string> = {
  15: "Standard turns",
  10: "Quick match",
};

export function BattleSetupScreen({ onStart, onBack }: { onStart: (difficulty: ComputerDifficulty, turnSeconds: BattleTurnSeconds) => void; onBack: () => void }) {
  const [difficulty, setDifficulty] = useState<ComputerDifficulty>("medium");
  const [turnSeconds, setTurnSeconds] = useState<BattleTurnSeconds>(15);
  const difficulties = Object.keys(COMPUTER_PROFILES) as ComputerDifficulty[];

  return (
    <section className="battle-setup" aria-labelledby="battle-setup-title">
      <header className="battle-setup-header">
        <button type="button" className="modes-back" aria-label="Back to modes" onClick={onBack}>‹</button>
        <div><span className="modes-kicker">PLAY WITH COMPUTER</span><h2 id="battle-setup-title">Choose your opponent</h2></div>
      </header>

      <fieldset className="battle-group">
        <legend>Computer level</legend>
        <div className="battle-options" role="radiogroup" aria-label="Computer level">
          {difficulties.map((level) => (
            <button key={level} type="button" role="radio" aria-checked={difficulty === level}
              className={"battle-option" + (difficulty === level ? " selected" : "")} onClick={() => setDifficulty(level)}>
              <strong>{COMPUTER_PROFILES[level].label}</strong>
              <small>{DIFFICULTY_NOTES[level]}</small>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="battle-group">
        <legend>Turn length</legend>
        <div className="battle-options" role="radiogroup" aria-label="Turn length">
          {BATTLE_TURN_OPTIONS.map((seconds) => (
            <button key={seconds} type="button" role="radio" aria-checked={turnSeconds === seconds}
              className={"battle-option" + (turnSeconds === seconds ? " selected" : "")} onClick={() => setTurnSeconds(seconds)}>
              <strong>{seconds} seconds</strong>
              <small>{TURN_NOTES[seconds]}</small>
            </button>
          ))}
        </div>
      </fieldset>

      <p className="battle-note">You go first. Both sides get the same puzzle and the same clock.</p>
      <button type="button" className="battle-start" onClick={() => onStart(difficulty, turnSeconds)}>START MATCH</button>
    </section>
  );
}

export type BattleSideSummary = { label: string; words: string[]; score: number; requiredFound: number };

export type ResultTone = "win" | "lose" | "draw";

export function MatchResult({ headline, tone, sides, requiredTotal, rematchLabel, homeLabel = "BACK TO HOME", onRematch, onHome }: {
  headline: string;
  tone: ResultTone;
  sides: [BattleSideSummary, BattleSideSummary];
  requiredTotal: number;
  rematchLabel: string;
  homeLabel?: string;
  onRematch?: () => void;
  onHome: () => void;
}) {
  return (
    <div role="alert" className="battle-result">
      <div className="battle-result-card">
        <span className="battle-eyebrow">MATCH COMPLETE</span>
        <strong className={"battle-headline " + tone}>{headline}</strong>
        <div className="battle-sides">
          {sides.map((side) => (
            <div className="battle-side" key={side.label}>
              <h3>{side.label}</h3>
              <p>{side.score} points · {side.requiredFound}/{requiredTotal} required</p>
              <div className="battle-words">{side.words.length ? side.words.map((word) => <span key={word}>{word}</span>) : <em>No words this match</em>}</div>
            </div>
          ))}
        </div>
        <div className="battle-actions">
          {onRematch && <button type="button" onClick={onRematch}>{rematchLabel}</button>}
          <button type="button" className="secondary" onClick={onHome}>{homeLabel}</button>
        </div>
      </div>
    </div>
  );
}

export function BattleResult({ outcome, player, computer, requiredTotal, onRematch, onHome }: {
  outcome: BattleOutcome;
  player: BattleSideSummary;
  computer: BattleSideSummary;
  requiredTotal: number;
  onRematch: () => void;
  onHome: () => void;
}) {
  const headline = outcome === "player" ? "YOU WIN" : outcome === "computer" ? "COMPUTER WINS" : "DRAW";
  const tone: ResultTone = outcome === "player" ? "win" : outcome === "computer" ? "lose" : "draw";
  return <MatchResult headline={headline} tone={tone} sides={[player, computer]} requiredTotal={requiredTotal} rematchLabel="REMATCH" onRematch={onRematch} onHome={onHome} />;
}
