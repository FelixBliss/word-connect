import { useState } from "react";
import { ModeIcon } from "../components/ModeIcon";
import { CosmosStars } from "../components/CosmosStars";
import "./solo-modes.css";

export type SoloActivity = "random" | "custom" | "endless";

export function SoloModesScreen({
  onCampaign,
  onActivity,
  onBack,
}: {
  onCampaign: () => void;
  onActivity: (activity: SoloActivity) => void;
  onBack: () => void;
}) {
  return (
    <section className="modes solo-modes" aria-labelledby="solo-modes-title">
      <CosmosStars />
      <header className="modes-header">
        <button type="button" className="modes-back" aria-label="Back to modes" onClick={onBack}>
          <ModeIcon id="back" size={23} />
        </button>
        <div><span className="modes-kicker">SOLO PLAY</span><h2 id="solo-modes-title">Choose your journey</h2></div>
      </header>
      <div className="solo-mode-stack">
        <button type="button" className="solo-mode-tile solo-mode-featured" onClick={onCampaign}>
          <span className="solo-mode-symbol" aria-hidden="true">✦</span>
          <span className="solo-mode-copy"><strong>Campaign</strong><small>Explore 80 levels across four planets.</small></span>
          <span className="solo-mode-arrow" aria-hidden="true">→</span>
        </button>
        <button type="button" className="solo-mode-tile" onClick={() => onActivity("random")}>
          <span className="solo-mode-symbol" aria-hidden="true">⤨</span>
          <span className="solo-mode-copy"><strong>Random Play</strong><small>A fresh mixed-length puzzle every round.</small></span>
          <span className="solo-mode-arrow" aria-hidden="true">→</span>
        </button>
        <button type="button" className="solo-mode-tile" onClick={() => onActivity("custom")}>
          <span className="solo-mode-symbol" aria-hidden="true">⚙</span>
          <span className="solo-mode-copy"><strong>Custom Play</strong><small>Choose word length, register and difficulty.</small></span>
          <span className="solo-mode-arrow" aria-hidden="true">→</span>
        </button>
        <button type="button" className="solo-mode-tile" onClick={() => onActivity("endless")}>
          <span className="solo-mode-symbol" aria-hidden="true">∞</span>
          <span className="solo-mode-copy"><strong>Endless</strong><small>Keep solving as the challenge grows.</small></span>
          <span className="solo-mode-arrow" aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}

const REGISTERS = ["General", "Medical", "School", "Market"] as const;
const DIFFICULTIES = ["Beginner", "Intermediate", "Advanced", "Expert"] as const;
const REQUIRED_COUNTS = [3, 4, 5, 6, 7] as const;

export type SoloSetup = {
  mode: SoloActivity;
  register: typeof REGISTERS[number];
  difficulty: typeof DIFFICULTIES[number];
  requiredCount: typeof REQUIRED_COUNTS[number];
  targetLength?: 3 | 4 | 5;
};

export function SoloSetupScreen({
  mode,
  error,
  onStart,
  onBack,
}: {
  mode: SoloActivity;
  error?: string | null;
  onStart: (setup: SoloSetup) => void;
  onBack: () => void;
}) {
  const [register, setRegister] = useState<SoloSetup["register"]>("General");
  const [difficulty, setDifficulty] = useState<SoloSetup["difficulty"]>("Beginner");
  const [requiredCount, setRequiredCount] = useState<SoloSetup["requiredCount"]>(4);
  const [targetLength, setTargetLength] = useState<3 | 4 | 5>(4);
  const title = mode === "random" ? "Random Play" : mode === "custom" ? "Custom Play" : "Endless";
  const description = mode === "random"
    ? "A new mixed-length puzzle, selected from the offline vocabulary."
    : mode === "custom"
      ? "Set the answer length and vocabulary filters for your puzzle."
      : "Complete each round to advance through a gradual difficulty ladder.";

  return (
    <section className="modes solo-setup" aria-labelledby="solo-setup-title">
      <CosmosStars />
      <header className="modes-header">
        <button type="button" className="modes-back" aria-label="Back to Solo modes" onClick={onBack}>
          <ModeIcon id="back" size={23} />
        </button>
        <div><span className="modes-kicker">SOLO PLAY SETUP</span><h2 id="solo-setup-title">{title}</h2></div>
      </header>
      <p className="solo-setup-description">{description}</p>
      <form className="solo-setup-form" onSubmit={(event) => {
        event.preventDefault();
        onStart({ mode, register, difficulty, requiredCount, ...(mode === "custom" ? { targetLength } : {}) });
      }}>
        <label className="solo-field">
          <span>Vocabulary register</span>
          <select value={register} onChange={(event) => setRegister(event.target.value as SoloSetup["register"])}>
            {REGISTERS.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="solo-field">
          <span>{mode === "endless" ? "Starting difficulty" : "Difficulty"}</span>
          <select value={difficulty} onChange={(event) => setDifficulty(event.target.value as SoloSetup["difficulty"])}>
            {DIFFICULTIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        {mode === "custom" && (
          <label className="solo-field">
            <span>Target answer length</span>
            <select value={targetLength} onChange={(event) => setTargetLength(Number(event.target.value) as 3 | 4 | 5)}>
              {[3, 4, 5].map((item) => <option key={item} value={item}>{item} letters</option>)}
            </select>
          </label>
        )}
        <label className="solo-field">
          <span>Required answers</span>
          <select value={requiredCount} onChange={(event) => setRequiredCount(Number(event.target.value) as SoloSetup["requiredCount"])}>
            {REQUIRED_COUNTS.map((item) => <option key={item} value={item}>{item} words</option>)}
          </select>
        </label>
        {error && <p className="solo-setup-error" role="alert">{error}</p>}
        {mode === "endless" && <p className="solo-setup-note">Difficulty increases every three completed rounds. Your best round is saved separately from Campaign.</p>}
        <button className="solo-start-button" type="submit">START {mode === "endless" ? "ENDLESS" : "PUZZLE"} <span aria-hidden="true">→</span></button>
      </form>
    </section>
  );
}
