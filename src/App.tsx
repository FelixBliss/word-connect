import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createGame, submitTilePath, updateTilePath, type GameState } from "./game/engine";
import { createPuzzle } from "./features/puzzle/generator";
import { buildCrosswordLayout } from "./features/board/crossword";
import { vocabulary } from "./features/vocabulary/catalog";
import { buildVocabularyIndex } from "./features/vocabulary/normalize";
import type { Difficulty, VocabularyRegister } from "./features/vocabulary/types";
import { parseSave, recordDailyCompletion, recordLevelCompletion, SAVE_KEY, serializeSave, type SaveData } from "./features/progression/save";

type PlayMode = "campaign" | "daily" | "endless" | "random" | "custom";
type GameConfig = { mode: PlayMode; register?: VocabularyRegister; difficulty?: Difficulty; length?: 3 | 4 | 5; requiredCount?: 3 | 4 | 5 | 6 | 7 };
type HomePanel = "modes" | "daily" | "rewards" | "settings" | "custom" | null;
const registers: VocabularyRegister[] = ["General", "Medical", "School", "Market"];
const difficulties: Difficulty[] = ["Beginner", "Intermediate", "Advanced", "Expert"];
const wordIndex = buildVocabularyIndex(vocabulary);

function loadSave(): SaveData {
  try { return parseSave(localStorage.getItem(SAVE_KEY)); }
  catch { return parseSave(null); }
}

function persistSave(save: SaveData) {
  try { localStorage.setItem(SAVE_KEY, serializeSave(save)); }
  catch { /* Private browsing or storage quota: keep the current session playable. */ }
}

function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  return hash >>> 0;
}

function createSoloPuzzle(options: Parameters<typeof createPuzzle>[0]) {
  const requestedCount = Math.max(3, Math.min(options.requiredCount ?? 3, 7));
  let lastError: unknown;
  for (let count = requestedCount; count >= 3; count--) {
    try {
      return createPuzzle({ ...options, requiredCount: count });
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Unable to generate a valid solo puzzle.");
}

function puzzleFor(config: GameConfig, level: number) {
  if (config.mode === "custom") {
    return createSoloPuzzle({
      targetLength: config.length ?? 4,
      register: config.register ?? "General",
      difficulty: config.difficulty ?? "Beginner",
      requiredCount: config.requiredCount ?? 3,
      seed: hashSeed([config.length, config.register, config.difficulty, config.requiredCount, Date.now()].join("-")),
    });
  }
  if (config.mode === "daily") {
    const date = new Date().toISOString().slice(0, 10);
    const seed = hashSeed("word-connect-daily-" + date);
    return createSoloPuzzle({
      register: registers[Math.floor(seed / 7) % registers.length],
      difficulty: difficulties[Math.floor(seed / 13) % difficulties.length],
      requiredCount: 3 + (seed % 5),
      seed,
    });
  }
  if (config.mode === "random") {
    const seed = Math.floor(Math.random() * 0xffffffff);
    return createSoloPuzzle({
      register: registers[Math.floor(seed / 7) % registers.length],
      difficulty: difficulties[Math.floor(seed / 13) % difficulties.length],
      requiredCount: 3 + (seed % 5),
      seed,
    });
  }
  if (config.mode === "endless") {
    const seed = (level * 7919 + 20261206) >>> 0;
    return createSoloPuzzle({
      register: registers[Math.floor((level - 1) / 3) % registers.length],
      difficulty: difficulties[Math.min(3, Math.floor((level - 1) / 12))],
      requiredCount: 3 + ((level - 1) % 5),
      seed,
    });
  }
  const index = (level - 1) % 48;
  return createSoloPuzzle({
    register: registers[index % registers.length],
    difficulty: difficulties[Math.floor(index / 12) % difficulties.length],
    requiredCount: 3 + ((level - 1) % 5),
    seed: (level * 104729 + 20261206) >>> 0,
  });
}

function HomeScreen({ onPlay, level, stars, dailyCompleted }: { onPlay: (config: GameConfig) => void; level: number; stars: number; dailyCompleted: boolean }) {
  const [panel, setPanel] = useState<HomePanel>(null);
  const [heroSelection, setHeroSelection] = useState<number[]>([]);
  const [customLength, setCustomLength] = useState<"3" | "4" | "5">("4");
  const [customRegister, setCustomRegister] = useState<VocabularyRegister>("General");
  const [customDifficulty, setCustomDifficulty] = useState<Difficulty>("Beginner");
  const [customRequiredCount, setCustomRequiredCount] = useState<"3" | "4" | "5" | "6" | "7">("3");
  const heroSelectionRef = useRef<number[]>([]);
  const letters = ["C", "O", "N", "N", "E", "C", "T"];
  const nodes = letters.map((letter, index) => {
    const angle = (Math.PI * 2 * index) / letters.length - Math.PI / 2;
    return { letter, x: 50 + Math.cos(angle) * 41, y: 50 + Math.sin(angle) * 41, index };
  });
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
  const closePanel = () => setPanel(null);
  const start = (config: GameConfig) => { closePanel(); onPlay(config); };

  return (
    <main className="home-shell">
      <div className="cosmos-stars" aria-hidden="true">
        {Array.from({ length: 34 }, (_, i) => <i key={i} style={{ left: ((i * 37 + 11) % 97) + "%", top: ((i * 53 + 7) % 96) + "%", animationDelay: ((i % 7) * -0.7) + "s", opacity: 0.25 + (i % 5) * 0.12 }} />)}
      </div>
      <header className="home-topbar">
        <div className="star-counter"><span className="gold-star">★</span><strong>{stars}</strong></div>
        <button className="home-settings" aria-label="Settings" onClick={() => setPanel("settings")}>⚙</button>
      </header>
      <section className="home-hero">
        <div className={"hero-wheel " + (heroSelection.length ? "hero-wheel-active" : "")}
          aria-label="Interactive letter wheel. Touch and drag across the letters to spell CONNECT."
          onPointerDown={beginHeroDrag} onPointerMove={moveHeroDrag} onPointerUp={endHeroDrag} onPointerCancel={endHeroDrag}>
          <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><div className="hero-dash" />
          <svg className="hero-path" viewBox="0 0 100 100" aria-hidden="true">
            <polyline className="hero-path-line" points={nodes.map((node) => node.x + "," + node.y).join(" ")} fill="none" stroke="#ffc75e" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" pathLength="1" />
            {nodes.map((node) => <circle key={node.index} cx={node.x} cy={node.y} r="1.6" fill="#ffe3a0" />)}
            {heroLine.length > 1 && <polyline className="hero-selection-line" points={heroLine.map((node) => node.x + "," + node.y).join(" ")} fill="none" stroke="#fff0b2" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />}
          </svg>
          <div className="hero-hub"><strong>{heroSelection.map((index) => letters[index]).join("") || "WORD"}</strong></div>
          {nodes.map((node) => <div className={"hero-letter letter-" + node.index + (heroSelection.includes(node.index) ? " is-selected" : "")} key={node.index} style={{ left: node.x + "%", top: node.y + "%" }}>{node.letter}</div>)}
          <div className="wheel-glint glint-a" /><div className="wheel-glint glint-b" />
        </div>
        <div className="home-title-lockup"><span>WORD</span><strong>CONNECT</strong></div>
      </section>
      <section className="home-actions">
        <button className="play-cta" onClick={() => start({ mode: "campaign" })}>
          <span className="play-badge"><span /></span>
          <span className="play-copy"><strong>PLAY GAME</strong></span>
          <span className="play-arrow">→</span>
        </button>
        <nav className="home-feature-row" aria-label="More game features">
          <button className="feature-card mode-card" onClick={() => setPanel("modes")}><span className="feature-icon">▱</span><strong>MODES</strong></button>
          <button className="feature-card daily-card" onClick={() => setPanel("daily")}><span className="feature-icon">▦</span><strong>DAILY</strong></button>
          <button className="feature-card reward-card" onClick={() => setPanel("rewards")}><span className="feature-icon">♜</span><strong>REWARDS</strong></button>
        </nav>
      </section>
      {panel && <div className="home-modal-backdrop" role="presentation" onClick={closePanel}>
        <section className="home-modal" role="dialog" aria-modal="true" aria-labelledby="home-modal-title" onClick={(event) => event.stopPropagation()}>
          <button className="modal-close" onClick={closePanel} aria-label="Close">×</button>
          <span className="modal-spark">✦</span>
          <h2 id="home-modal-title">{panel === "modes" ? "Choose your mode" : panel === "daily" ? "Daily challenge" : panel === "rewards" ? "Your rewards" : panel === "custom" ? "Build your puzzle" : "Game settings"}</h2>
          {panel === "modes" && <div className="modal-options">
            <button onClick={() => start({ mode: "campaign" })}><b>✦ Campaign</b><small>Curated levels. Unlock the next puzzle as you play.</small></button>
            <button onClick={() => start({ mode: "endless" })}><b>∞ Endless</b><small>Keep solving and beat your best run.</small></button>
            <button onClick={() => start({ mode: "random" })}><b>✧ Random Play</b><small>A new register, difficulty and wheel each round.</small></button>
            <button onClick={() => setPanel("custom")}><b>⚙ Custom Play</b><small>Choose your word length, category and difficulty.</small></button>
            <button onClick={() => setPanel("daily")}><b>☼ Daily challenge</b><small>One shared daily puzzle, stable for today's date.</small></button>
            <button disabled><b>♟ Play with a friend</b><small>Coming soon</small></button>
          </div>}
          {panel === "custom" && <div className="custom-controls">
            <label>WORD LENGTH<select value={customLength} onChange={(event) => setCustomLength(event.target.value as "3" | "4" | "5")}><option value="3">3 letters</option><option value="4">4 letters</option><option value="5">5 letters</option></select></label>
            <label>CATEGORY<select value={customRegister} onChange={(event) => setCustomRegister(event.target.value as VocabularyRegister)}>{registers.map((register) => <option key={register}>{register}</option>)}</select></label>
            <label>DIFFICULTY<select value={customDifficulty} onChange={(event) => setCustomDifficulty(event.target.value as Difficulty)}>{difficulties.map((difficulty) => <option key={difficulty}>{difficulty}</option>)}</select></label>
            <label>REQUIRED WORDS<select value={customRequiredCount} onChange={(event) => setCustomRequiredCount(event.target.value as "3" | "4" | "5" | "6" | "7")}>{[3, 4, 5, 6, 7].map((count) => <option key={count} value={count}>{count} words</option>)}</select></label>
            <button className="modal-primary" onClick={() => start({ mode: "custom", length: Number(customLength) as 3 | 4 | 5, register: customRegister, difficulty: customDifficulty, requiredCount: Number(customRequiredCount) as 3 | 4 | 5 | 6 | 7 })}>CREATE MY PUZZLE</button>
          </div>}
          {panel === "daily" && <><p>{dailyCompleted ? "You have completed today's challenge. You can replay it, but daily points are awarded only once per date." : "Today's challenge is generated from the UTC date, so the same wheel is available throughout the day—even offline."}</p><button className="modal-primary" onClick={() => start({ mode: "daily" })}>{dailyCompleted ? "REPLAY TODAY'S PUZZLE" : "PLAY TODAY'S PUZZLE"}</button></>}
          {panel === "rewards" && <><p>Stars are earned by completing campaign levels. Your progress is saved on this device.</p><div className="reward-empty"><span>★</span><b>{stars} STARS COLLECTED</b><small>{level - 1} campaign levels completed</small></div></>}
          {panel === "settings" && <div className="setting-line"><span><b>Game settings</b></span></div>}
        </section>
      </div>}
    </main>
  );
}

const positions = (count: number) => Array.from({ length: count }, (_, index) => {
  const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
  return { left: (50 + Math.cos(angle) * 40) + "%", top: (50 + Math.sin(angle) * 40) + "%" };
});

function GameScreen({ config, level, onHome, onLevelComplete, onDailyComplete }: { config: GameConfig; level: number; onHome: () => void; onLevelComplete: (score: number) => void; onDailyComplete: (score: number) => void }) {
  const [puzzle] = useState(() => puzzleFor(config, level));
  const [game, setGame] = useState<GameState>(() => createGame(puzzle));
  const gameRef = useRef(game);
  gameRef.current = game;
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("Drag through the letters to discover a word.");
  const [hint, setHint] = useState("");
  const [lastFound, setLastFound] = useState("");
  const [hintCount, setHintCount] = useState(0);
  const [boardInfoOpen, setBoardInfoOpen] = useState(false);
  const wheelRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const pathRef = useRef<string[]>([]);
  const completedRef = useRef(false);
  const currentWord = selected.map((id) => game.tiles.find((tile) => tile.id === id)?.letter ?? "").join("");
  const percent = Math.round((game.foundRequired.length / game.puzzle.requiredWords.length) * 100);
  const crossword = useMemo(() => buildCrosswordLayout(game.puzzle.requiredWords), [game.puzzle.requiredWords]);
  const wheelPositions = positions(game.tiles.length);
  const selectedPath = selected.map((id) => {
    const index = game.tiles.findIndex((tile) => tile.id === id);
    const point = wheelPositions[index];
    return point ? `${Number.parseFloat(point.left)},${Number.parseFloat(point.top)}` : "";
  }).filter(Boolean).join(" ");

  const finishWord = () => {
    if (!dragging.current) return;
    dragging.current = false;
    const path = pathRef.current;
    pathRef.current = [];
    setSelected([]);
    if (!path.length) return;
    const submitted = submitTilePath(gameRef.current, path);
    const result = submitted.result;
    if (result.status === "required") {
      setLastFound(result.word);
      setMessage(result.completed ? "Every required word found. Level complete!" : result.word + " discovered · +" + result.score + " points");
      if (navigator.vibrate) navigator.vibrate(result.completed ? [18, 35, 24] : 12);
    } else if (result.status === "bonus") {
      setLastFound(result.word);
      setMessage("Bonus discovery: " + result.word + " · +" + result.score + " points");
      if (navigator.vibrate) navigator.vibrate(8);
    } else if (result.status === "duplicate") setMessage(result.word + " has already been discovered.");
    else if (result.status === "not-found") setMessage(result.word + " is not in this puzzle's vocabulary. Try another word.");
    else setMessage("Use each letter tile only once in a word.");
    setGame(submitted.state);
  };

  useEffect(() => {
    if (game.completed && !completedRef.current) {
      completedRef.current = true;
      setMessage("Puzzle complete. Your next level is ready.");
    }
  }, [game.completed]);

  const beginWord = (id: string) => {
    if (gameRef.current.completed || dragging.current) return;
    dragging.current = true;
    pathRef.current = [id];
    setSelected([id]);
    setMessage("Keep connecting letters. Release to submit.");
  };
  const addTile = (id: string) => {
    if (!dragging.current || pathRef.current.includes(id)) return;
    const next = updateTilePath(pathRef.current, id);
    if (next === pathRef.current) return;
    pathRef.current = next;
    setSelected(next);
  };

  useEffect(() => {
    const tileAt = (clientX: number, clientY: number): string | null => {
      const wheel = wheelRef.current;
      if (!wheel) return null;
      const tiles = wheel.querySelectorAll<HTMLButtonElement>(".letter-tile");
      for (const tile of Array.from(tiles)) {
        const bounds = tile.getBoundingClientRect();
        if (clientX >= bounds.left && clientX <= bounds.right &&
            clientY >= bounds.top && clientY <= bounds.bottom) return tile.dataset.tileId ?? null;
      }
      return null;
    };
    const onPointerDown = (event: PointerEvent) => {
      const tileId = tileAt(event.clientX, event.clientY);
      if (tileId) beginWord(tileId);
    };
    const onMouseDown = (event: MouseEvent) => {
      const tileId = tileAt(event.clientX, event.clientY);
      if (tileId) beginWord(tileId);
    };
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      const tileId = tileAt(touch.clientX, touch.clientY);
      if (tileId) beginWord(tileId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging.current) return;
      const tileId = tileAt(event.clientX, event.clientY);
      if (tileId) addTile(tileId);
    };
    const onTouchMove = (event: TouchEvent) => {
      if (!dragging.current) return;
      const touch = event.touches[0];
      if (!touch) return;
      const tileId = tileAt(touch.clientX, touch.clientY);
      if (tileId) {
        addTile(tileId);
        event.preventDefault();
      }
    };
    const onPointerUp = () => finishWord();
    const cancelSelection = () => {
      if (!dragging.current) return;
      dragging.current = false;
      pathRef.current = [];
      setSelected([]);
      setMessage("Selection cancelled. Try again.");
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", cancelSelection);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onPointerUp);
    window.addEventListener("touchcancel", cancelSelection);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", cancelSelection);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onPointerUp);
      window.removeEventListener("touchcancel", cancelSelection);
    };
  }, []);
  const submitKeyboardWord = () => {
    if (dragging.current) finishWord();
    else if (pathRef.current.length) { dragging.current = true; finishWord(); }
  };
  const shuffle = () => {
    setGame((current) => ({ ...current, tiles: [...current.tiles].sort(() => Math.random() - 0.5) }));
    setMessage("Wheel shuffled. Find another connection.");
  };
  const revealHint = () => {
    const next = game.puzzle.requiredWords.find((word) => !game.foundRequired.includes(word));
    if (!next) return;
    setHintCount((count) => count + 1);
    setHint("A required answer begins with " + next[0] + " and contains " + next.length + " letters.");
  };
  const reset = () => {
    dragging.current = false;
    pathRef.current = [];
    setGame(createGame(puzzle));
    setSelected([]);
    setHint("");
    setLastFound("");
    setHintCount(0);
    completedRef.current = false;
    setMessage("Puzzle reset. Find every required word.");
  };
  const foundEntry = lastFound ? wordIndex.get(lastFound) : undefined;
  const modeLabel = config.mode === "campaign" ? "CAMPAIGN · LEVEL " + level : config.mode === "daily" ? "DAILY CHALLENGE" : config.mode === "endless" ? "ENDLESS · ROUND " + level : config.mode === "custom" ? "CUSTOM PUZZLE" : "RANDOM PLAY";

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="back-home" onClick={onHome} aria-label="Back to home">←</button>
        <a className="brand" href="/" onClick={(event) => { event.preventDefault(); onHome(); }}><span className="brand-mark">W</span><span>word<span className="brand-light">connect</span></span></a>
        <div className="top-pill"><span className="live-dot" /> {config.mode === "daily" ? "DAILY PLAY" : "WORD ADVENTURE"}</div>
      </header>
      <section className="game-layout">
        <div className="intro"><div className="eyebrow">{modeLabel} · {game.puzzle.register.toUpperCase()} · {game.puzzle.difficulty.toUpperCase()}</div><h1>Find the hidden words</h1><p>Connect the letters in the wheel. Every tile can be reused in another word.</p></div>
        <section className="progress-card" aria-label="Puzzle progress">
          <div className="progress-copy"><span>PUZZLE PROGRESS</span><strong>{game.foundRequired.length}<i>/</i>{game.puzzle.requiredWords.length} <small>WORDS</small></strong></div>
          <div className="progress-track"><span style={{ width: percent + "%" }} /></div>
          <div className="progress-bottom"><span>{game.completed ? "All required words discovered" : "Find all " + game.puzzle.requiredWords.length + " words · " + (game.puzzle.targetLength ? game.puzzle.targetLength + " letters each" : "mixed word lengths")}</span><span className="score"><b>✦</b> {game.score} pts</span></div>
        </section>
        <section className="word-panel crossword-panel">
          <div className="section-heading"><span>WORD NETWORK</span><span className="muted">{game.foundRequired.length} OF {game.puzzle.requiredWords.length} FOUND</span><button className="info-icon-button" type="button" aria-label="Word board information" aria-expanded={boardInfoOpen} onClick={() => setBoardInfoOpen((open) => !open)}>i</button></div>
          {boardInfoOpen && <p className="board-info">Required words light up on this shared-letter board when you release a valid answer. Bonus words earn points but do not change the board.</p>}
          {crossword ? <div className="crossword-stage" aria-label="Interconnected word board. Shared letters are single junction tiles.">
            <div className="crossword-board" style={{ gridTemplateColumns: `repeat(${crossword.width}, minmax(0, 1fr))` }}>
              {crossword.cells.map((cell) => {
                const revealed = cell.wordIds.some((word) => game.foundRequired.includes(word));
                const junction = cell.wordIds.length > 1;
                return <div
                  className={"crossword-cell " + (revealed ? "revealed" : "hidden-letter") + (junction ? " junction" : "")}
                  style={{ gridColumn: cell.x + 1, gridRow: cell.y + 1 }}
                  key={cell.x + "-" + cell.y}
                  aria-label={revealed ? cell.letter + (junction ? ", shared junction" : "") : "Unrevealed letter tile"}
                  title={junction ? "Shared letter junction" : undefined}
                >{revealed ? cell.letter : <span aria-hidden="true">·</span>}</div>;
              })}
            </div>
          </div> : <div className="crossword-error" role="status">This puzzle could not form a connected word board.</div>}
          <div className="discovered-word-list" aria-label="Discovered required words">
            {game.foundRequired.map((word) => <span key={word}>{word}</span>)}
          </div>
          {game.foundBonus.length > 0 && <div className="bonus-row"><span>✦ BONUS WORDS</span>{game.foundBonus.map((word) => <b key={word}>{word}</b>)}</div>}
        </section>
        <section className="wheel-section">
          <div className="wheel-heading"><span>CONNECT THE LETTERS</span><button className="text-button" onClick={shuffle} disabled={game.completed}>↻ Shuffle</button></div>
          <div className="wheel-wrap" ref={wheelRef}
            onPointerDown={(event) => {
              const tile = (event.target as HTMLElement).closest<HTMLElement>(".letter-tile");
              const tileId = tile?.dataset.tileId;
              if (tileId) beginWord(tileId);
            }}
            onPointerMove={(event) => {
              if (!dragging.current) return;
              const tile = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>(".letter-tile");
              const tileId = tile?.dataset.tileId;
              if (tileId) addTile(tileId);
            }}><div className="wheel-ring" aria-hidden="true" /><svg className="wheel-connect-path" viewBox="0 0 100 100" aria-hidden="true"><polyline points={selectedPath} fill="none" stroke="#ffd477" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <div className="word-preview" aria-live="polite"><span className="preview-label">YOUR WORD</span><strong>{currentWord || " "}</strong><span className="preview-hint">{currentWord ? "Release to submit" : "Drag to connect"}</span></div>
            {game.tiles.map((tile, index) => {
              const pos = wheelPositions[index];
              const active = selected.includes(tile.id);
              return <button className={"letter-tile " + (active ? "active" : "")} style={{ left: pos.left, top: pos.top }} key={tile.id} data-tile-id={tile.id} aria-label={"Letter " + tile.letter}
                onClick={(event) => {
                  if (event.detail !== 0 || game.completed) return;
                  const next = [...pathRef.current, tile.id];
                  pathRef.current = next;
                  setSelected(next);
                  setMessage("Selected " + next.length + " letters. Press submit when ready.");
                }}>{tile.letter}</button>;
            })}
          </div>
          <p className="interaction-note">Drag to connect · Backtrack to correct · Release to submit</p>
          <div className={"feedback " + (game.completed ? "success" : "")} role="status">{message}</div>
          {hint && <div className="hint-message">💡 {hint}</div>}
          {foundEntry && <div className="word-learning"><strong>{foundEntry.spelling}</strong><span>{foundEntry.definition}</span><small>Example: {foundEntry.example}</small></div>}
          <div className="action-row"><button className="hint-button" onClick={revealHint} disabled={game.completed || hintCount >= 3}>💡 Hint {hintCount ? "(" + hintCount + "/3)" : ""}</button><button className="submit-button" onClick={submitKeyboardWord} disabled={game.completed || selected.length < 3}>SUBMIT WORD <span>↗</span></button></div>
        </section>
        <section className="bottom-row"><div><span className="bottom-icon">✧</span><span><b>Bonus discoveries</b><small>Optional words earn extra points</small></span></div><button onClick={reset}>Restart puzzle ↻</button></section>
        {game.completed && <div className="complete-banner"><div><span className="eyebrow">PUZZLE COMPLETE</span><h2>Beautifully connected!</h2><p>{game.score} points earned · {game.foundBonus.length} bonus words found</p></div>
          {config.mode === "daily" ? <button onClick={() => onDailyComplete(game.score)}>Finish <span>→</span></button> : <button onClick={() => onLevelComplete(game.score)}>{config.mode === "campaign" ? "Next level" : config.mode === "endless" ? "Next round" : "Play again"} <span>→</span></button>}
        </div>}
      </section>
      <footer><span>WORD CONNECT</span><span>THINK · CONNECT · DISCOVER</span></footer>
    </main>
  );
}

export default function App() {
  const [save, setSave] = useState<SaveData>(loadSave);
  const [config, setConfig] = useState<GameConfig | null>(null);
  const [endlessRound, setEndlessRound] = useState(1);
  const startGame = (next: GameConfig) => {
    setConfig(next);
    if (next.mode === "endless") setEndlessRound(1);
  };
  const completeDaily = (score: number) => {
    const today = new Date().toISOString().slice(0, 10);
    const result = recordDailyCompletion(save, score, today);
    persistSave(result.save);
    setSave(result.save);
    setConfig(null);
  };
  const completeLevel = (score: number) => {
    const mode = config?.mode === "campaign" || config?.mode === "endless" || config?.mode === "random" || config?.mode === "custom"
      ? config.mode
      : "custom";
    const next = recordLevelCompletion(save, mode, score, endlessRound);
    persistSave(next);
    setSave(next);
    if (config?.mode === "endless") setEndlessRound((round) => round + 1);
    else if (config?.mode === "campaign") setConfig({ mode: "campaign" });
    else if (config?.mode === "random") { setEndlessRound((round) => round + 1); setConfig({ mode: "random" }); }
    else setConfig(null);
  };
  useEffect(() => { persistSave(save); }, [save]);
  if (!config) return <HomeScreen onPlay={startGame} level={save.campaignLevel} stars={save.stars} dailyCompleted={save.completedDaily.includes(new Date().toISOString().slice(0, 10))} />;
  const activeLevel = config.mode === "campaign" ? save.campaignLevel : config.mode === "endless" ? endlessRound : 1;
  return <GameScreen key={config.mode + "-" + activeLevel + "-" + (config.mode === "random" ? endlessRound : "")} config={config} level={activeLevel} onHome={() => setConfig(null)} onLevelComplete={completeLevel} onDailyComplete={completeDaily} />;
}
