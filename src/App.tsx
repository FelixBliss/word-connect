import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { starterPuzzle } from "./data/puzzles";
import { createGame, submitTilePath, type GameState } from "./game/engine";

type HomePanel = "modes" | "daily" | "rewards" | "settings" | null;

function HomeScreen({ onPlay }: { onPlay: () => void }) {
  const [panel, setPanel] = useState<HomePanel>(null);
  const [light, setLight] = useState(false);
  const [heroSelection, setHeroSelection] = useState<number[]>([]);
  const heroWheelRef = useRef<HTMLDivElement>(null);
  const heroSelectionRef = useRef<number[]>([]);
  const letters = ["C", "O", "N", "N", "E", "C", "T"];
  const nodes = letters.map((letter, index) => {
    const angle = (Math.PI * 2 * index) / letters.length - Math.PI / 2;
    return { letter, x: 50 + Math.cos(angle) * 41, y: 50 + Math.sin(angle) * 41, index };
  });
  const path = nodes;
  const closePanel = () => setPanel(null);
  const pickHeroLetter = (event: ReactPointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * 100;
    const y = ((event.clientY - bounds.top) / bounds.height) * 100;
    let nearest = -1;
    let distance = Infinity;
    nodes.forEach((node) => {
      const nextDistance = Math.hypot(node.x - x, node.y - y);
      if (nextDistance < distance) { distance = nextDistance; nearest = node.index; }
    });
    return distance <= 12 ? nearest : -1;
  };
  const beginHeroDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const index = pickHeroLetter(event);
    if (index < 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const next = [index];
    heroSelectionRef.current = next;
    setHeroSelection(next);
    if (navigator.vibrate) navigator.vibrate(8);
  };
  const moveHeroDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const index = pickHeroLetter(event);
    if (index < 0 || heroSelectionRef.current.includes(index)) return;
    const next = [...heroSelectionRef.current, index];
    heroSelectionRef.current = next;
    setHeroSelection(next);
    if (navigator.vibrate) navigator.vibrate(5);
  };
  const endHeroDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  const heroLine = heroSelection.map((index) => nodes[index]).filter(Boolean);

  return (
    <main className={"home-shell " + (light ? "home-light" : "")}>
      <div className="cosmos-stars" aria-hidden="true">
        {Array.from({ length: 34 }, (_, i) => <i key={i} style={{ left: ((i * 37 + 11) % 97) + "%", top: ((i * 53 + 7) % 96) + "%", animationDelay: ((i % 7) * -0.7) + "s", opacity: 0.25 + (i % 5) * 0.12 }} />)}
      </div>
      <header className="home-topbar">
        <div className="star-counter"><span className="gold-star">★</span><strong>0</strong></div>
        <button className="home-settings" aria-label="Settings" onClick={() => setPanel("settings")}>⚙</button>
      </header>

      <section className="home-hero">
        <div className="orbit-kicker"><span /> A LITTLE DAILY BRAIN MAGIC <span /></div>
        <div
          className={"hero-wheel " + (heroSelection.length ? "hero-wheel-active" : "")}
          ref={heroWheelRef}
          aria-label="Interactive letter wheel. Touch and drag across the letters to spell CONNECT."
          onPointerDown={beginHeroDrag}
          onPointerMove={moveHeroDrag}
          onPointerUp={endHeroDrag}
          onPointerCancel={endHeroDrag}
        >
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-dash" />
          <svg className="hero-path" viewBox="0 0 100 100" aria-hidden="true">
            <polyline className="hero-path-line" points={path.map((node) => node.x + "," + node.y).join(" ")} fill="none" stroke="#ffc75e" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" pathLength="1" />
            {path.map((node) => <circle key={node.index} cx={node.x} cy={node.y} r="1.6" fill="#ffe3a0" />)}
            {heroLine.length > 1 && <polyline className="hero-selection-line" points={heroLine.map((node) => node.x + "," + node.y).join(" ")} fill="none" stroke="#fff0b2" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />}
          </svg>
          <div className="hero-hub"><span>{heroSelection.length ? "YOUR WORD" : "MAKE"}</span><strong>{heroSelection.map((index) => letters[index]).join("") || "WORD"}</strong><span>{heroSelection.length === 7 ? "NICE!" : "MAGIC"}</span></div>
          {nodes.map((node) => <div className={"hero-letter letter-" + node.index + (heroSelection.includes(node.index) ? " is-selected" : "")} key={node.index} style={{ left: node.x + "%", top: node.y + "%" }}>{node.letter}</div>)}
          <div className="wheel-glint glint-a" /><div className="wheel-glint glint-b" />
        </div>
        <div className="home-title-lockup"><span>WORD</span><strong>CONNECT</strong></div>
        <p className="home-tagline">Swipe. Connect. Discover.</p>
        <p className="home-subtitle">Find the hidden words in every wheel.</p>
      </section>

      <section className="home-actions">
        <button className="play-cta" onClick={onPlay}>
          <span className="play-badge"><span /></span>
          <span className="play-copy"><strong>PLAY</strong><small>LEVEL 1 <i>·</i> YOUR JOURNEY BEGINS</small></span>
          <span className="play-arrow">→</span>
        </button>
        <nav className="home-feature-row" aria-label="More game features">
          <button className="feature-card mode-card" onClick={() => setPanel("modes")}><span className="feature-icon">▱</span><strong>MODES</strong></button>
          <button className="feature-card daily-card" onClick={() => setPanel("daily")}><span className="feature-icon">▦</span><strong>DAILY</strong></button>
          <button className="feature-card reward-card" onClick={() => setPanel("rewards")}><span className="feature-icon">♜</span><strong>REWARDS</strong></button>
        </nav>
      </section>

      <footer className="home-footer"><span>THINK <i>✦</i> CONNECT <i>✦</i> DISCOVER</span><span>WORD CONNECT · 2026</span></footer>

      {panel && <div className="home-modal-backdrop" role="presentation" onClick={closePanel}>
        <section className="home-modal" role="dialog" aria-modal="true" aria-labelledby="home-modal-title" onClick={(event) => event.stopPropagation()}>
          <button className="modal-close" onClick={closePanel} aria-label="Close">×</button>
          <span className="modal-spark">✦</span>
          <h2 id="home-modal-title">{panel === "modes" ? "Choose your mode" : panel === "daily" ? "Daily challenge" : panel === "rewards" ? "Your rewards" : "Game settings"}</h2>
          {panel === "modes" && <div className="modal-options"><button onClick={() => { closePanel(); onPlay(); }}><b>✦ Campaign</b><small>Play curated levels and progress your journey</small></button><button onClick={() => setPanel("daily")}><b>☼ Daily puzzle</b><small>One fresh challenge every day</small></button><button disabled><b>♟ Play with a friend</b><small>Coming soon</small></button></div>}
          {panel === "daily" && <><p>A fresh word wheel is waiting every day. Your daily challenge journey starts with Level 1.</p><button className="modal-primary" onClick={() => { closePanel(); onPlay(); }}>PLAY TODAY'S PUZZLE</button></>}
          {panel === "rewards" && <><p>Collect stars as you solve puzzles, discover bonus words and complete challenges.</p><div className="reward-empty"><span>★</span><b>0 STARS COLLECTED</b><small>Your first reward is waiting to be earned.</small></div></>}
          {panel === "settings" && <div className="setting-line"><span><b>Bright theme</b><small>Switch the home screen atmosphere</small></span><button className={"theme-switch " + (light ? "is-on" : "")} onClick={() => setLight(!light)} aria-label="Toggle bright theme"><i /></button></div>}
        </section>
      </div>}
    </main>
  );
}

const positions = (count: number) => Array.from({ length: count }, (_, index) => {
  const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
  return { left: (50 + Math.cos(angle) * 40) + "%", top: (50 + Math.sin(angle) * 40) + "%" };
});

function GameScreen({ onHome }: { onHome: () => void }) {
  const [game, setGame] = useState<GameState>(() => createGame(starterPuzzle));
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("Drag across the letters to make a word.");
  const [hint, setHint] = useState("");
  const dragging = useRef(false);
  const pathRef = useRef<string[]>([]);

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
    return () => { window.removeEventListener("pointerup", onPointerUp); window.removeEventListener("pointercancel", onPointerUp); };
  });

  const startWord = (id: string) => {
    if (game.completed) return;
    dragging.current = true;
    pathRef.current = [id];
    setSelected([id]);
    setMessage("Keep dragging to connect letters.");
  };
  const addTile = (id: string) => {
    if (!dragging.current || pathRef.current.includes(id)) return;
    const next = [...pathRef.current, id];
    pathRef.current = next;
    setSelected(next);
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
    dragging.current = false; pathRef.current = [];
    setGame(createGame(starterPuzzle)); setSelected([]); setHint(""); setMessage("Fresh round. Find all 4 words.");
  };
  const tilePositions = positions(game.tiles.length);
  const currentWord = selected.map((id) => game.tiles.find((tile) => tile.id === id)?.letter ?? "").join("");

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="back-home" onClick={onHome} aria-label="Back to home">←</button>
        <a className="brand" href="/" onClick={(event) => { event.preventDefault(); onHome(); }}><span className="brand-mark">W</span><span>word<span className="brand-light">connect</span></span></a>
        <div className="top-pill"><span className="live-dot" /> DAILY BRAIN BREAK</div>
      </header>
      <section className="game-layout">
        <div className="intro"><div className="eyebrow">GENERAL · BEGINNER</div><h1>Word Connect</h1><p>Every letter has a place. Find the words hiding in the wheel.</p></div>
        <section className="progress-card" aria-label="Puzzle progress">
          <div className="progress-copy"><span>YOUR PROGRESS</span><strong>{game.foundRequired.length}<i>/</i>{game.puzzle.requiredWords.length} <small>WORDS</small></strong></div>
          <div className="progress-track"><span style={{ width: (game.foundRequired.length / game.puzzle.requiredWords.length * 100) + "%" }} /></div>
          <div className="progress-bottom"><span>{game.completed ? "Puzzle completed" : "Find all 4 words"}</span><span className="score"><b>✦</b> {game.score} pts</span></div>
        </section>
        <section className="word-panel">
          <div className="section-heading"><span>YOUR WORDS</span><span className="muted">{game.foundRequired.length} OF 4 FOUND</span></div>
          <div className="answer-grid">{game.puzzle.requiredWords.map((word) => {
            const found = game.foundRequired.includes(word);
            return <div className={"answer-slot " + (found ? "found" : "")} key={word} aria-label={found ? word : word.length + " letter word not found"}>
              {found ? <><span>{word}</span><span className="check">✓</span></> : <span className="letter-blanks">{Array.from({ length: word.length }, () => "·").join(" ")}</span>}
            </div>;
          })}</div>
          {game.foundBonus.length > 0 && <div className="bonus-row"><span>✦ BONUS DISCOVERIES</span>{game.foundBonus.map((word) => <b key={word}>{word}</b>)}</div>}
        </section>
        <section className="wheel-section">
          <div className="wheel-heading"><span>CONNECT THE LETTERS</span><button className="text-button" onClick={shuffle}>↻ Shuffle</button></div>
          <div className="wheel-wrap"><div className="wheel-ring" aria-hidden="true" /><div className="word-preview" aria-live="polite"><span className="preview-label">YOUR WORD</span><strong>{currentWord || " "}</strong><span className="preview-hint">{currentWord ? "Release to submit" : "Drag to connect"}</span></div>
            {game.tiles.map((tile, index) => { const pos = tilePositions[index]; const active = selected.includes(tile.id);
              return <button className={"letter-tile " + (active ? "active" : "")} style={{ left: pos.left, top: pos.top }} key={tile.id} aria-label={tile.letter}
                onPointerDown={(event) => { event.preventDefault(); startWord(tile.id); }} onPointerEnter={() => addTile(tile.id)}
                onClick={(event) => { if (event.detail !== 0 || game.completed) return; dragging.current = true; const next = [...selected, tile.id]; setSelected(next); pathRef.current = next; }}>{tile.letter}</button>;
            })}
          </div>
          <p className="interaction-note">Touch and drag through the letters · Use each tile once per word</p>
          <div className={"feedback " + (game.completed ? "success" : "")} role="status">{game.completed ? "✦ Puzzle complete — beautifully done!" : message}</div>
          {hint && <div className="hint-message">💡 {hint}</div>}
          <div className="action-row"><button className="hint-button" onClick={revealHint} disabled={game.completed}>Lightbulb&nbsp; Hint</button><button className="submit-button" onClick={finishWord} disabled={game.completed || selected.length < 3}>SUBMIT WORD <span>↗</span></button></div>
        </section>
        <section className="bottom-row"><div><span className="bottom-icon">✧</span><span><b>Bonus words</b><small>Discover extra words for points</small></span></div><button onClick={reset}>Restart puzzle ↻</button></section>
        {game.completed && <div className="complete-banner"><div><span className="eyebrow">LEVEL COMPLETE</span><h2>You found them all!</h2><p>Your first Orbit Wheel puzzle is complete.</p></div><button onClick={reset}>Play again <span>→</span></button></div>}
      </section>
      <footer><span>WORD CONNECT</span><span>THINK · CONNECT · DISCOVER</span></footer>
    </main>
  );
}

export default function App() {
  const [screen, setScreen] = useState<"home" | "game">("home");
  return screen === "home" ? <HomeScreen onPlay={() => setScreen("game")} /> : <GameScreen onHome={() => setScreen("home")} />;
}
