import { useEffect, useMemo, useState } from "react";
import { getWordDefinitions } from "../features/vocabulary/definitions";
import type { Difficulty, VocabularyRegister } from "../features/vocabulary/types";
import "./modes.css";
import "./word-museum.css";
import { ModeIcon } from "../components/ModeIcon";
import { CosmosStars } from "../components/CosmosStars";

export type FoundWordEntry = {
  spelling: string;
  definition: string;
  meanings?: string[];
  example: string;
  registers?: VocabularyRegister[];
  difficulty?: Difficulty;
  length?: number;
};

type ReviewState = {
  queue: FoundWordEntry[];
  index: number;
  score: number;
  options: string[];
  selected: string | null;
  complete: boolean;
};

const REGISTERS: VocabularyRegister[] = ["General", "Medical", "School", "Market"];
const DIFFICULTIES: Difficulty[] = ["Beginner", "Intermediate", "Advanced", "Expert"];

function reviewOptions(correct: FoundWordEntry, entries: FoundWordEntry[]): string[] {
  const alternatives = entries
    .filter((entry) => entry.spelling !== correct.spelling && entry.definition && !entry.definition.startsWith("Loading"))
    .map((entry) => entry.spelling)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  return [correct.spelling, ...alternatives].sort(() => Math.random() - 0.5);
}

/** Searchable local word collection with filters and a short offline meaning-review activity. */
export function FoundWordsScreen({ entries, onBack }: { entries: FoundWordEntry[]; onBack: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<Record<string, string[]>>({});
  const [query, setQuery] = useState("");
  const [register, setRegister] = useState<"All" | VocabularyRegister>("All");
  const [difficulty, setDifficulty] = useState<"All" | Difficulty>("All");
  const [length, setLength] = useState("All");
  const [sort, setSort] = useState<"recent" | "alphabetical" | "longest">("recent");
  const [review, setReview] = useState<ReviewState | null>(null);

  useEffect(() => {
    if (!open) return;
    const entry = entries.find((item) => item.spelling === open);
    if (!entry || entry.meanings?.length || loaded[open]) return;
    let active = true;
    getWordDefinitions(open).then((meanings) => {
      if (active) setLoaded((current) => ({ ...current, [open]: meanings }));
    }).catch(() => undefined);
    return () => { active = false; };
  }, [open, entries, loaded]);

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toUpperCase();
    const selected = entries.map((entry, index) => ({ entry, index })).filter(({ entry }) => {
      if (normalizedQuery && !entry.spelling.includes(normalizedQuery) && !entry.definition.toUpperCase().includes(normalizedQuery)) return false;
      if (register !== "All" && !entry.registers?.includes(register)) return false;
      if (difficulty !== "All" && entry.difficulty !== difficulty) return false;
      if (length !== "All" && (entry.length ?? entry.spelling.length) !== Number(length)) return false;
      return true;
    });
    selected.sort((a, b) => sort === "alphabetical"
      ? a.entry.spelling.localeCompare(b.entry.spelling)
      : sort === "longest"
        ? (b.entry.length ?? b.entry.spelling.length) - (a.entry.length ?? a.entry.spelling.length) || a.entry.spelling.localeCompare(b.entry.spelling)
        : b.index - a.index);
    return selected.map(({ entry }) => entry);
  }, [entries, query, register, difficulty, length, sort]);

  const reviewable = entries.filter((entry) => entry.definition && !entry.definition.startsWith("Loading"));
  const startReview = () => {
    const queue = [...reviewable].sort(() => Math.random() - 0.5).slice(0, Math.min(5, reviewable.length));
    if (queue.length < 3) return;
    setOpen(null);
    setReview({ queue, index: 0, score: 0, options: reviewOptions(queue[0], reviewable), selected: null, complete: false });
  };
  const chooseAnswer = (answer: string) => {
    setReview((current) => {
      if (!current || current.selected !== null || current.complete) return current;
      return { ...current, selected: answer, score: current.score + (answer === current.queue[current.index].spelling ? 1 : 0) };
    });
  };
  const nextQuestion = () => {
    setReview((current) => {
      if (!current || current.selected === null) return current;
      if (current.index + 1 >= current.queue.length) return { ...current, complete: true };
      const index = current.index + 1;
      return { ...current, index, options: reviewOptions(current.queue[index], reviewable), selected: null };
    });
  };

  return (
    <section className="modes words word-museum" aria-labelledby="words-title">
      <CosmosStars />
      <header className="modes-header">
        <button type="button" className="modes-back" aria-label="Back to home" onClick={onBack}><ModeIcon id="back" size={23} /></button>
        <div><span className="modes-kicker">YOUR WORD MUSEUM</span><h2 id="words-title">Found words</h2></div>
      </header>

      {review ? (
        <section className="museum-review" aria-label="Word meaning review">
          {review.complete ? (
            <>
              <span className="museum-eyebrow">REVIEW COMPLETE</span>
              <strong className="museum-review-score">{review.score}/{review.queue.length}</strong>
              <p>You answered {review.score} meaning {review.score === 1 ? "question" : "questions"} correctly.</p>
              <button type="button" className="museum-primary" onClick={() => setReview(null)}>BACK TO WORD MUSEUM</button>
            </>
          ) : (
            <>
              <div className="museum-review-progress">QUESTION {review.index + 1} OF {review.queue.length}</div>
              <p className="museum-definition">{review.queue[review.index].definition}</p>
              <div className="museum-options" role="group" aria-label="Choose the matching word">
                {review.options.map((option) => (
                  <button
                    type="button"
                    key={option}
                    className={"museum-option" + (review.selected === option ? " selected" : "") + (review.selected !== null && option === review.queue[review.index].spelling ? " correct" : "")}
                    disabled={review.selected !== null}
                    onClick={() => chooseAnswer(option)}
                  >{option}</button>
                ))}
              </div>
              {review.selected !== null && <p className={"museum-answer-feedback" + (review.selected === review.queue[review.index].spelling ? " is-correct" : "")} role="status">
                {review.selected === review.queue[review.index].spelling ? "Correct." : "Not quite. The answer is " + review.queue[review.index].spelling + "."}
              </p>}
              <button type="button" className="museum-primary" disabled={review.selected === null} onClick={nextQuestion}>
                {review.index + 1 === review.queue.length ? "SEE RESULTS" : "NEXT QUESTION"}
              </button>
            </>
          )}
        </section>
      ) : (
        <>
          <div className="museum-summary-row">
            <p className="levels-summary">{filtered.length === 0 ? "No words match these filters." : filtered.length + " of " + entries.length + " " + (entries.length === 1 ? "word" : "words")}</p>
            {reviewable.length >= 3 && <button type="button" className="museum-review-start" onClick={startReview}>QUICK REVIEW</button>}
          </div>
          <div className="museum-filters" aria-label="Word collection filters">
            <label className="museum-search"><span>Search words</span><input aria-label="Search found words" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search spelling or meaning" /></label>
            <div className="museum-filter-grid">
              <label><span>Register</span><select aria-label="Filter by register" value={register} onChange={(event) => setRegister(event.target.value as "All" | VocabularyRegister)}><option value="All">All registers</option>{REGISTERS.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
              <label><span>Difficulty</span><select aria-label="Filter by difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value as "All" | Difficulty)}><option value="All">All levels</option>{DIFFICULTIES.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
              <label><span>Length</span><select aria-label="Filter by length" value={length} onChange={(event) => setLength(event.target.value)}><option value="All">Any length</option>{[...new Set(entries.map((entry) => entry.length ?? entry.spelling.length))].sort((a, b) => a - b).map((item) => <option key={item} value={item}>{item} letters</option>)}</select></label>
              <label><span>Sort</span><select aria-label="Sort words" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="recent">Recently found</option><option value="alphabetical">A–Z</option><option value="longest">Longest first</option></select></label>
            </div>
          </div>
          <ul className="word-list">
            {filtered.map((entry) => {
              const expanded = open === entry.spelling;
              return (
                <li key={entry.spelling}>
                  <button type="button" className="word-row" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : entry.spelling)}>
                    <strong>{entry.spelling}</strong>
                    <span className="museum-word-meta">{entry.length ?? entry.spelling.length} letters · {entry.difficulty ?? "Unclassified"}</span>
                    <span aria-hidden="true">{expanded ? "−" : "+"}</span>
                  </button>
                  {expanded && (
                    <div className="word-detail">
                      {(entry.meanings?.length ? entry.meanings : loaded[entry.spelling]?.length ? loaded[entry.spelling] : [entry.definition]).map((meaning, index) => <p key={index}>{(entry.meanings?.length ? entry.meanings : loaded[entry.spelling] ?? []).length > 1 ? (index + 1) + ". " : ""}{meaning}</p>)}
                      {entry.example && <small>{entry.example}</small>}
                      {entry.registers?.length ? <small className="museum-registers">{entry.registers.join(" · ")}</small> : null}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
