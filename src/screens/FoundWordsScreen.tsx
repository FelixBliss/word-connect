import { useState } from "react";
import "./modes.css";
import { ModeIcon } from "../components/ModeIcon";
import { CosmosStars } from "../components/CosmosStars";

export type FoundWordEntry = { spelling: string; definition: string; meanings?: string[]; example: string };

export type FoundWordsScreenProps = {
  entries: FoundWordEntry[];
  onBack: () => void;
};

/** Every word the player has found, alphabetically, with its meaning and an example. */
export function FoundWordsScreen({ entries, onBack }: FoundWordsScreenProps) {
  const [open, setOpen] = useState<string | null>(null);
  const sorted = [...entries].sort((a, b) => a.spelling.localeCompare(b.spelling));

  return (
    <section className="modes words" aria-labelledby="words-title">
      <CosmosStars />
      <header className="modes-header">
        <button type="button" className="modes-back" aria-label="Back to rewards" onClick={onBack}><ModeIcon id="back" size={23} /></button>
        <div><span className="modes-kicker">YOUR VOCABULARY</span><h2 id="words-title">Found words</h2></div>
      </header>

      <p className="levels-summary">{sorted.length === 0 ? "No words yet. Find a word in any game and it appears here." : `${sorted.length} ${sorted.length === 1 ? "word" : "words"} found`}</p>

      <ul className="word-list">
        {sorted.map((entry) => {
          const expanded = open === entry.spelling;
          return (
            <li key={entry.spelling}>
              <button type="button" className="word-row" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : entry.spelling)}>
                <strong>{entry.spelling}</strong>
                <span aria-hidden="true">{expanded ? "−" : "+"}</span>
              </button>
              {expanded && (
                <div className="word-detail">
                  {(entry.meanings?.length ? entry.meanings : [entry.definition]).map((meaning, index) => <p key={index}>{entry.meanings && entry.meanings.length > 1 ? `${index + 1}. ` : ""}{meaning}</p>)}
                  {entry.example && <small>{entry.example}</small>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
