import { useEffect, useRef, useState } from "react";
import { starterPuzzle } from "./data/puzzles";
import { createGame, submitTilePath, type GameState } from "./game/engine";

const positions = (count: number) => Array.from({ length: count }, (_, index) => {
  const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
  return { left: (50 + Math.cos(angle) * 40) + "%", top: (50 + Math.sin(angle) * 40) + "%" };
});

export default function App() {
  const [game, setGame] = useState<GameState>(() => createGame(starterPuzzle));
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("Drag across the letters to make a word.");
  const [hint, setHint] = useState("");
  const dragging = useRef(false);
  const pathRef = useRef<string[]>([]);

  const addTile = (id: string) => {
    if (!dragging.current || pathRef.current.includes(id)) return;
    const next = [...pathRef.current, id];
    pathRef.current = next;
    setSelected(next);
  };

  const finishWord = () => {
    if (!dragging.current) return;
    dragging.current = false;
    const path = pathRef.current;
    pathRef.current = [];
    setSelected([]);
    if (!path.length) return;
    const submitted = submitTilePath(game, path);
    const result = submitted.result;
    if (result.status === "required") setMessage(result.completed ? "Brilliant! You found every required word." : "“" + result.word + "” found · +" + result.score + " points");
    else if (result.status === "bonus") setMessage("Bonus word “" + result.word + "” · +" + result.score + " points");
    else if (result.status === "duplicate") setMessage("“" + result.word + "” was already found.");
    else if (result.status === "not-found") setMessage("“" + result.word + "” isn't in this puzzle. Try another word.");
    else setMessage("Use each letter tile only once in a word.");
    setGame(submitted.state);
  };

  useEffect(() => {
    const onPointerUp = () => finishWord();
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  });

  const startWord = (id: string) => {
    if (game.completed) return;
    dragging.current = true;
    pathRef.current = [id];
    setSelected([id]);
    setMessage("Keep dragging to connect letters.");
  };

  const shuffle = () => {
    setGame((current) => ({ ...current, tiles: [...current.tiles].sort(() => Math.random() - 0.5) }));
    setMessage("Letters shuffled. Find a new connection.");
  };

  const revealHint = () => {
    const next = game.puzzle.requiredWords.find((word) => !game.foundRequired.includes(word));
    if (next) setHint("One answer begins with “" + next[0] + "” and has " + next.length + " letters.");
  };

  const reset = () => {
    dragging.current = false;
    pathRef.current = [];
    setGame(createGame(starterPuzzle));
    setSelected([]);
    setHint("");
    setMessage("Fresh round. Find all 4 words.");
  };

  const tilePositions = positions(game.tiles.length);
  const currentWord = selected.map((id) => game.tiles.find((tile) => tile.id === id)?.letter ?? "").join("");

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Word Connect home"><span className="brand-mark">W</span><span>word<span className="brand-light">connect</span></span></a>
        <div className="top-pill"><span className="live-dot" /> DAILY BRAIN BREAK</div>
        <button className="icon-button" aria-label="Settings" title="Settings">⚙</button>
      </header>
      <section className="game-layout">
        <div className="intro">
          <div className="eyebrow">GENERAL · BEGINNER</div>
          <h1>Word Connect</h1>
          <p>Every letter has a place. Find the words hiding in the wheel.</p>
        </div>
        <section className="progress-card" aria-label="Puzzle progress">
          <div className="progress-copy"><span>YOUR PROGRESS</span><strong>{game.foundRequired.length}<i>/</i>{game.puzzle.requiredWords.length} <small>WORDS</small></strong></div>
          <div className="progress-track"><span style={{ width: (game.foundRequired.length / game.puzzle.requiredWords.length * 100) + "%" }} /></div>
          <div className="progress-bottom"><span>{game.completed ? "Puzzle completed" : "Find all 4 words"}</span><span className="score"><b>✦</b> {game.score} pts</span></div>
        </section>
        <section className="word-panel">
          <div className="section-heading"><span>YOUR WORDS</span><span className="muted">{game.foundRequired.length} OF 4 FOUND</span></div>
          <div className="answer-grid">
            {game.puzzle.requiredWords.map((word) => {
              const found = game.foundRequired.includes(word);
              return <div className={"answer-slot " + (found ? "found" : "")} key={word} aria-label={found ? word : word.length + " letter word not found"}>
                {found ? <><span>{word}</span><span className="check">✓</span></> : <span className="letter-blanks">{Array.from({ length: word.length }, () => "·").join(" ")}</span>}
              </div>;
            })}
          </div>
          {game.foundBonus.length > 0 && <div className="bonus-row"><span>✦ BONUS DISCOVERIES</span>{game.foundBonus.map((word) => <b key={word}>{word}</b>)}</div>}
        </section>
        <section className="wheel-section">
          <div className="wheel-heading"><span>CONNECT THE LETTERS</span><button className="text-button" onClick={shuffle}>↻ Shuffle</button></div>
          <div className="wheel-wrap">
            <div className="wheel-ring" aria-hidden="true" />
            <div className="word-preview" aria-live="polite"><span className="preview-label">YOUR WORD</span><strong>{currentWord || " "}</strong><span className="preview-hint">{currentWord ? "Release to submit" : "Drag to connect"}</span></div>
            {game.tiles.map((tile, index) => {
              const pos = tilePositions[index];
              const active = selected.includes(tile.id);
              return <button className={"letter-tile " + (active ? "active" : "")} style={{ left: pos.left, top: pos.top }} key={tile.id} aria-label={tile.letter}
                onPointerDown={(event) => { event.preventDefault(); startWord(tile.id); }}
                onPointerEnter={() => addTile(tile.id)}
                onClick={(event) => {
                  if (event.detail !== 0 || game.completed) return;
                  dragging.current = true;
                  const next = [...selected, tile.id];
                  setSelected(next);
                  pathRef.current = next;
                }}
              >{tile.letter}</button>;
            })}
          </div>
          <p className="interaction-note">Touch and drag through the letters · Use each tile once per word</p>
          <div className={"feedback " + (game.completed ? "success" : "")} role="status">{game.completed ? "✦ Puzzle complete — beautifully done!" : message}</div>
          {hint && <div className="hint-message">💡 {hint}</div>}
          <div className="action-row">
            <button className="hint-button" onClick={revealHint} disabled={game.completed}>Lightbulb&nbsp; Hint</button>
            <button className="submit-button" onClick={finishWord} disabled={game.completed || selected.length < 3}>SUBMIT WORD <span>↗</span></button>
          </div>
        </section>
        <section className="bottom-row">
          <div><span className="bottom-icon">✧</span><span><b>Bonus words</b><small>Discover extra words for points</small></span></div>
          <button onClick={reset}>Restart puzzle ↻</button>
        </section>
        {game.completed && <div className="complete-banner"><div><span className="eyebrow">LEVEL COMPLETE</span><h2>You found them all!</h2><p>Your first Orbit Wheel puzzle is complete.</p></div><button onClick={reset}>Play again <span>→</span></button></div>}
      </section>
      <footer><span>WORD CONNECT</span><span>THINK · CONNECT · DISCOVER</span></footer>
    </main>
  );
}
