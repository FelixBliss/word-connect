import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { ModesScreen } from "./screens/ModesScreen";
import { LevelsScreen } from "./screens/LevelsScreen";
import { FoundWordsScreen, type FoundWordEntry } from "./screens/FoundWordsScreen";
import { levelSpec } from "./features/modes/levels";
import { missionDone, missionFor, progressFrom } from "./features/daily/missions";
import { changeCredits, HINT_COST, hintsAvailable, wordCredits, wrongPenalty, WRONG_RUN } from "./features/credits/credits";
import { BADGES, unlockBadges } from "./features/badges/badges";
import { RewardsScreen } from "./screens/RewardsScreen";
import { Wordmark } from "./components/Wordmark";
import { ConnectSplash } from "./components/ConnectSplash";
import { formatTime, SECONDS_PER_WORD, timeBudget } from "./features/timer/timer";

const todayUtc = () => new Date().toISOString().slice(0, 10);

/** The last seven UTC days, oldest first, with whether each was a completed daily challenge. */
function lastSevenDays(completed: string[], today: string) {
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(`${today}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() - (6 - index));
    const date = day.toISOString().slice(0, 10);
    return { date, label: day.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }).slice(0, 2), done: completed.includes(date), today: index === 6 };
  });
}
import { createGame, submitTilePath, updateTilePath, type GameState } from "./game/engine";
import { createPuzzle } from "./features/puzzle/generator";
import { buildCrosswordLayout } from "./features/board/crossword";
import { vocabulary } from "./features/vocabulary/catalog";
import { buildVocabularyIndex } from "./features/vocabulary/normalize";
import { getWordDefinitions } from "./features/vocabulary/definitions";
import { hintClue } from "./features/hints/clue";
import type { Difficulty, VocabularyRegister } from "./features/vocabulary/types";
import { BackIcon, DefinitionIcon, HintIcon, RestartIcon, ShuffleIcon } from "./components/GameIcons";
import { Confetti } from "./components/Confetti";
import { CosmosStars } from "./components/CosmosStars";
import { playSfx, setSfxEnabled, sfxEnabled } from "./audio/sfx";
import { musicEnabled, setMusicEnabled, startMusic } from "./audio/music";
import { currentStreak, recordFoundWords, parseSave, recordDailyCompletion, recordLevelCompletion, rateLevelPerformance, SAVE_KEY, serializeSave, type SaveData } from "./features/progression/save";

type PlayMode = "campaign" | "daily" | "computer" | "timer";
type GameConfig = { mode: PlayMode; level?: number; register?: VocabularyRegister; difficulty?: Difficulty; length?: 3 | 4 | 5 | 6; requiredCount?: 3 | 4 | 5 | 6 | 7 };
type HomePanel = "modes" | "levels" | "words" | "daily" | "rewards" | "settings" | null;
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
  const spec = levelSpec(level);
  return createPuzzle({
    register: spec.register,
    difficulty: spec.difficulty,
    wheelSize: spec.wheelSize,
    allowedLengths: spec.allowedLengths,
    seed: (level * 104729 + 20261206) >>> 0,
  });
}

function HomeScreen({ onPlay, level, stars, starsByLevel, dailyCompleted, missionCompleted, streak, foundWords, credits, badges, completedDaily, entering, openLevelsOnMount, initialLevelMode }: { initialLevelMode: "campaign" | "timer"; openLevelsOnMount: boolean; entering: boolean; completedDaily: string[]; credits: number; badges: { id: string; title: string; description: string; earned: boolean }[]; onPlay: (config: GameConfig) => void; level: number; stars: number; starsByLevel: Record<string, number>; dailyCompleted: boolean; missionCompleted: boolean; streak: number; foundWords: FoundWordEntry[] }) {
  const todaysMission = missionFor(todayUtc());
  const [panel, setPanel] = useState<HomePanel>(openLevelsOnMount ? "levels" : null);
  const [levelSelectionMode, setLevelSelectionMode] = useState<"campaign" | "timer">(initialLevelMode);
  const [heroSelection, setHeroSelection] = useState<number[]>([]);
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
    playSfx("tick", 0);
    if (navigator.vibrate) navigator.vibrate(8);
  };
  const moveHeroDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const index = pickHeroLetter(event);
    if (index < 0 || heroSelectionRef.current.includes(index)) return;
    const next = [...heroSelectionRef.current, index];
    heroSelectionRef.current = next;
    setHeroSelection(next);
    playSfx("tick", next.length - 1);
    if (navigator.vibrate) navigator.vibrate(5);
  };
  const endHeroDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    heroSelectionRef.current = [];
    setHeroSelection([]);
  };
  const heroLine = heroSelection.map((index) => nodes[index]).filter(Boolean);
  const closePanel = () => setPanel(null);
  const start = (config: GameConfig) => { playSfx("start"); startMusic(); closePanel(); onPlay(config); };

  return (
    <main className={"home-shell" + (entering ? " home-enter" : "")}>
      <CosmosStars />
      <header className="home-topbar">
        <div className="star-counter"><span className="gold-star">★</span><strong>{stars}</strong></div>
        <button className="home-settings" aria-label="Settings" onClick={() => setPanel("settings")}>⚙</button>
      </header>
      <section className="home-hero">
        <div className="home-title-lockup"><Wordmark variant="home" /></div>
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
      </section>
      <section className="home-actions">
        <button className="play-cta" onClick={() => setPanel("modes")}>
          <span className="play-badge"><span /></span>
          <span className="play-copy"><strong>PLAY GAME</strong></span>
          <span className="play-arrow">→</span>
        </button>
        <nav className="home-feature-row" aria-label="More game features">
          <button className="feature-card words-card" onClick={() => setPanel("words")} aria-label={`Found words: ${foundWords.length}`}><span className="feature-icon">▤</span><strong>FOUND WORDS</strong><span className="feature-count">{foundWords.length}</span></button>
          <button className="feature-card daily-card" onClick={() => setPanel("daily")}><span className="feature-icon">▦</span><strong>DAILY</strong></button>
          <button className="feature-card reward-card" onClick={() => setPanel("rewards")}><span className="feature-icon">♜</span><strong>REWARDS</strong></button>
        </nav>
      </section>
      {panel === "modes" ? <div className="modes-overlay" role="dialog" aria-modal="true" aria-label="Choose your game mode"><ModesScreen campaignCompleted={Math.max(0, level - 1)} campaignTotal={80} onBack={closePanel} onSelect={(mode) => { setLevelSelectionMode(mode === "solo" ? "campaign" : "timer"); setPanel("levels"); }} /></div>
        : panel === "words" ? <div className="modes-overlay" role="dialog" aria-modal="true" aria-label="Found words"><FoundWordsScreen entries={foundWords} onBack={closePanel} /></div>
        : panel === "levels" ? <div className="modes-overlay" role="dialog" aria-modal="true" aria-label="Choose a level"><LevelsScreen current={level} starsByLevel={starsByLevel} onBack={() => setPanel("modes")} onPlay={(chosen) => start({ mode: levelSelectionMode, level: chosen })} /></div>
        : panel === "rewards" ? <div className="modes-overlay" role="dialog" aria-modal="true" aria-label="Rewards"><RewardsScreen stars={stars} credits={credits} badges={badges} onBack={closePanel} /></div>
        : panel && <div className="home-modal-backdrop" role="presentation" onClick={closePanel}>
        <section className="home-modal" role="dialog" aria-modal="true" aria-labelledby="home-modal-title" onClick={(event) => event.stopPropagation()}>
          <button className="modal-close" onClick={closePanel} aria-label="Close">×</button>
          <span className="modal-spark">✦</span>
          <h2 id="home-modal-title">{panel === "daily" ? "Daily challenge" : "Game settings"}</h2>
                    {panel === "daily" && <>
            <div className="streak-stack" aria-label={`${streak} day streak`}>
              <div className="streak-head"><span className="streak-flame" aria-hidden="true">★</span><strong>{streak}</strong><span>day streak</span></div>
              <div className="streak-days">{lastSevenDays(completedDaily, todayUtc()).map((day) => <span key={day.date} className={"streak-day" + (day.done ? " done" : "") + (day.today ? " today" : "")}><i aria-hidden="true">{day.done ? "★" : ""}</i><small>{day.label}</small></span>)}</div>
            </div>
            <div className="mission-card">
              <span className="mission-eyebrow">TODAY'S MISSION</span>
              <strong className="mission-title">{todaysMission.text}</strong>
              <span className="mission-note">Bonus words are extra words that aren't on the main list.</span>
              <span className={"mission-reward" + (missionCompleted ? " done" : "")}>{missionCompleted ? "✓ Completed · +2 stars" : "Reward · +2 stars"}</span>
            </div>
            <button className="modal-primary daily-play" onClick={() => start({ mode: "daily" })}>{dailyCompleted ? "REPLAY" : "PLAY"}</button>
          </>}
          {panel === "settings" && <>
            <div className="setting-line"><span><b>Sound effects</b><small>Tones for connecting, finding words and completing puzzles.</small></span><SoundToggle /></div>
            <div className="setting-line"><span><b>Music</b><small>A soft loop that plays during games.</small></span><MusicToggle /></div>
          </>}
        </section>
      </div>}
    </main>
  );
}

const positions = (count: number) => Array.from({ length: count }, (_, index) => {
  const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
  return { left: (50 + Math.cos(angle) * 40) + "%", top: (50 + Math.sin(angle) * 40) + "%" };
});

function GameScreen({ config, level, onHome, onAbandon, onTimerComplete, initialTimerSeconds, credits, onCredits, onLevelComplete, onDailyComplete, onWordFound }: { credits: number; onCredits: (delta: number) => void; onAbandon: () => void; onTimerComplete: (remainingSeconds: number, score: number, baseScore: number) => void; initialTimerSeconds?: number; onWordFound: (word: string) => void; config: GameConfig; level: number; onHome: () => void; onLevelComplete: (score: number, baseScore: number) => void; onDailyComplete: (score: number, missionComplete: boolean) => void }) {
  const [puzzle] = useState(() => puzzleFor(config, level));
  const [game, setGame] = useState<GameState>(() => createGame(puzzle));
  const gameRef = useRef(game);
  gameRef.current = game;
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("Drag through the letters to discover a word.");
  const [hint, setHint] = useState("");
  const [lastFound, setLastFound] = useState("");
  const [hintCount, setHintCount] = useState(0);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [displayCoins, setDisplayCoins] = useState(0);
  const [wrongRun, setWrongRun] = useState(0);
  useEffect(() => {
    if (!game.completed || earnedCoins <= 0) {
      setDisplayCoins(earnedCoins);
      return;
    }
    const startedAt = window.performance.now();
    const duration = 900;
    let frame = 0;
    const animate = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayCoins(Math.round(earnedCoins * eased));
      if (progress < 1) frame = window.requestAnimationFrame(animate);
    };
    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, [game.completed, earnedCoins]);
  const leaveGame = () => { if (!game.completed) onAbandon(); onHome(); };
  // Timer mode: 15 seconds per required word, and the clock stops when the puzzle is complete or lost.
  const timerTotal = config.mode === "timer" ? (initialTimerSeconds ?? timeBudget(puzzle.requiredWords.length)) : 0;
  const [timeLeft, setTimeLeft] = useState(timerTotal);
  const [timerLost, setTimerLost] = useState(false);
  const timerLostRef = useRef(false);
  timerLostRef.current = timerLost;
  useEffect(() => {
    if (config.mode !== "timer" || game.completed || timerLost) return;
    const id = window.setInterval(() => setTimeLeft((time) => Math.max(0, time - 1)), 1000);
    return () => window.clearInterval(id);
  }, [config.mode, game.completed, timerLost]);
  useEffect(() => {
    if (config.mode === "timer" && timeLeft === 0 && !game.completed) setTimerLost(true);
  }, [config.mode, timeLeft, game.completed]);
  const [computerFound, setComputerFound] = useState(0);
  const [computerLost, setComputerLost] = useState(false);
  const computerLostRef = useRef(false);
  computerLostRef.current = computerLost;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [meaningOpen, setMeaningOpen] = useState(false);
  const wheelRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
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
    if (!dragging.current || timerLostRef.current) return;
    dragging.current = false;
    const path = pathRef.current;
    pathRef.current = [];
    setSelected([]);
    if (!path.length) return;
    const submitted = submitTilePath(gameRef.current, path);
    const result = submitted.result;
    if (result.status === "required" || result.status === "bonus") onWordFound(result.word);
    if (result.status === "required" || result.status === "bonus") {
      const coins = wordCredits(result.word, result.status);
      onCredits(coins);
      setEarnedCoins((total) => total + coins);
      setWrongRun(0);
    } else if (result.status === "not-found") {
      // Every WRONG_RUN wrong guesses in a row costs the value of the last wrong word.
      if (wrongRun + 1 >= WRONG_RUN) {
        onCredits(-wrongPenalty(path.map((id) => game.tiles.find((tile) => tile.id === id)?.letter ?? "").join("")));
        setWrongRun(0);
      } else setWrongRun(wrongRun + 1);
    }
    if (result.status === "required") {
      setLastFound(result.word);
      setMessage(result.completed ? "Every required word found. Level complete!" : result.word + " discovered · +" + result.score + " points");
      playSfx(result.completed ? "complete" : "found");
      if (navigator.vibrate) navigator.vibrate(result.completed ? [18, 35, 24] : 12);
    } else if (result.status === "bonus") {
      setLastFound(result.word);
      setMessage("Bonus discovery: " + result.word + " · +" + result.score + " points");
      playSfx("bonus");
      if (navigator.vibrate) navigator.vibrate(8);
    } else if (result.status === "duplicate") setMessage(result.word + " has already been discovered.");
    else if (result.status === "not-found") setMessage(result.word + " is not in this puzzle's vocabulary. Try another word.");
    else setMessage("Use each letter tile only once in a word.");
    if (result.status === "duplicate" || result.status === "not-found" || result.status === "invalid-path") playSfx("miss");
    setGame(submitted.state);
  };

  useEffect(() => {
    if (config.mode !== "computer" || game.completed || computerLost) return;
    const timer = window.setInterval(() => {
      setComputerFound((count) => {
        const next = count + 1;
        if (next >= game.puzzle.requiredWords.length) {
          setComputerLost(true);
          return game.puzzle.requiredWords.length;
        }
        return next;
      });
    }, 8500);
    return () => window.clearInterval(timer);
  }, [config.mode, game.completed, computerLost, game.puzzle.requiredWords.length]);

  useEffect(() => {
    if (game.completed && !completedRef.current) {
      completedRef.current = true;
      setMessage("Puzzle complete. Your next level is ready.");
    }
  }, [game.completed]);

  const beginWord = (id: string) => {
    if (gameRef.current.completed || computerLostRef.current || dragging.current) return;
    setLastFound("");
    setMeaningOpen(false);
    dragging.current = true;
    pathRef.current = [id];
    setSelected([id]);
    playSfx("tick", 0);
    setMessage("Keep connecting letters. Release to submit.");
  };
  const addTile = (id: string) => {
    if (!dragging.current) return;
    const next = updateTilePath(pathRef.current, id);
    if (next === pathRef.current) return;
    pathRef.current = next;
    setSelected(next);
    playSfx("tick", next.length - 1);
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
      if (activePointerId.current !== null) return;
      const tileId = tileAt(event.clientX, event.clientY);
      if (!tileId) return;
      event.preventDefault();
      beginWord(tileId);
      if (dragging.current) activePointerId.current = event.pointerId;
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging.current || event.pointerId !== activePointerId.current) return;
      const tileId = tileAt(event.clientX, event.clientY);
      if (tileId) addTile(tileId);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerId !== activePointerId.current) return;
      activePointerId.current = null;
      finishWord();
    };
    const cancelSelection = (event: PointerEvent) => {
      if (event.pointerId !== activePointerId.current || !dragging.current) return;
      activePointerId.current = null;
      dragging.current = false;
      pathRef.current = [];
      setSelected([]);
      setMessage("Selection cancelled. Try again.");
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", cancelSelection);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", cancelSelection);
    };
  }, []);
  const shuffle = () => {
    setGame((current) => ({ ...current, tiles: [...current.tiles].sort(() => Math.random() - 0.5) }));
    playSfx("shuffle");
    setMessage("Wheel shuffled. Find another connection.");
  };
  const revealHint = () => {
    // Each hint moves on to the next unfound word, so repeated taps don't repeat the same clue.
    const unfound = game.puzzle.requiredWords.filter((word) => !game.foundRequired.includes(word));
    const next = unfound[Math.min(hintCount, unfound.length - 1)];
    if (!next || credits < HINT_COST) return;
    onCredits(-HINT_COST);
    setHintCount((count) => count + 1);
    playSfx("hint");
    setHint(hintClue(next, wordIndex.get(next)));
  };
  const reset = () => {
    activePointerId.current = null;
    dragging.current = false;
    pathRef.current = [];
    setGame(createGame(puzzle));
    setSelected([]);
    setHint("");
    setLastFound("");
    setHintCount(0);
    setEarnedCoins(0);
    setComputerFound(0);
    setComputerLost(false);
    setTimerLost(false);
    setTimeLeft(timerTotal);
    completedRef.current = false;
    setMessage("Puzzle reset. Find every required word.");
  };
  const curatedFoundEntry = lastFound ? wordIndex.get(lastFound) : undefined;
  const foundMeanings = curatedFoundEntry ? [curatedFoundEntry.definition] : lastFound ? getWordDefinitions(lastFound) : [];
  const foundEntry = lastFound ? { spelling: curatedFoundEntry?.spelling ?? lastFound, definition: foundMeanings[0] ?? "Meaning not yet available in the offline dictionary.", meanings: foundMeanings, example: curatedFoundEntry?.example ?? "" } : undefined;

  return (
    <main className="app-shell arena-play">
      <header className="topbar arena-topbar">
        <button className="back-home" onClick={leaveGame} aria-label="Back to home"><BackIcon /></button>
        <button className="arena-settings" onClick={() => setSettingsOpen(true)} aria-label="Settings" aria-haspopup="dialog"><GearIcon /></button>
        <h1 className="arena-title">{config.mode === "campaign" ? `LEVEL ${level}` : config.mode === "daily" ? "DAILY" : config.mode === "computer" ? "VS COMPUTER" : config.mode === "timer" ? "TIMER" : "WORD ADVENTURE"}</h1>
        <div className="coin-pill" aria-label={`${credits} coins`}><CoinIcon /><span>{credits}</span></div>
      </header>
      <section className="game-layout" aria-label={config.mode + " " + game.puzzle.register.toUpperCase() + " " + game.puzzle.difficulty.toUpperCase()}>
        
        <section className="progress-card" aria-label="Puzzle progress">
          <div className="progress-copy"><strong>{game.foundRequired.length}<i>/</i>{game.puzzle.requiredWords.length}</strong></div>
          <div className="progress-track"><span style={{ width: percent + "%" }} /></div>
          {config.mode === "computer" && <div className="computer-race" aria-label={`Computer progress: ${computerFound} of ${game.puzzle.requiredWords.length} words`}><span>YOU {game.foundRequired.length}/{game.puzzle.requiredWords.length}</span><span>CPU {computerFound}/{game.puzzle.requiredWords.length}</span></div>}
        </section>
        <section className="word-panel crossword-panel">
          <div className="section-heading">{config.mode === "timer" && <span className={"timer-chip" + (timeLeft <= 10 ? " low" : "")} aria-label={`Time left ${formatTime(timeLeft)}`}>{formatTime(timeLeft)}</span>}<span className="board-count">{game.foundRequired.length}/{game.puzzle.requiredWords.length} words</span><span className="bonus-chip" aria-label={"Bonus words found: " + game.foundBonus.length}>Bonus {game.foundBonus.length}</span></div>
          {crossword ? <div className="crossword-stage" aria-label="Interconnected word board. Shared letters are single junction tiles.">
            <div className="crossword-board" style={{ "--cols": crossword.width, "--rows": crossword.height } as CSSProperties}>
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
          {config.mode === "daily" && <p className="mission-line"><strong>Mission: {missionFor(todayUtc()).text}</strong><span>{Math.min(game.foundBonus.length, missionFor(todayUtc()).target)}/{missionFor(todayUtc()).target} bonus words</span></p>}
          {game.foundBonus.length > 0 && <div className="bonus-row"><span>✦ BONUS WORDS</span>{game.foundBonus.map((word) => <b key={word}>{word}</b>)}</div>}
        </section>
        <section className="wheel-section">
          <div className="wheel-row">
            <div className="side-dock side-left" role="group" aria-label="Hint and shuffle">
              <button className="dock-btn dock-hint" onClick={revealHint} disabled={game.completed || computerLost || credits < HINT_COST} aria-label={`Hint, costs ${HINT_COST} credits`}><HintIcon /><span className="dock-badge" aria-hidden="true">{hintsAvailable(credits)}</span><span className="dock-label">Hint</span></button>
              <button className="dock-btn dock-shuffle" onClick={shuffle} disabled={game.completed || computerLost} aria-label="Shuffle letters"><ShuffleIcon /><span className="dock-label">Shuffle</span></button>
            </div>
          <div className="wheel-wrap" ref={wheelRef}>
            <svg className="wheel-gutter" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="40" className="gutter-glow" /><circle cx="50" cy="50" r="40" className="gutter-track" /></svg>
            <div className="wheel-ring" aria-hidden="true" />
            <svg className="wheel-connect-path" viewBox="0 0 100 100" aria-hidden="true"><polyline points={selectedPath} fill="none" stroke="#ffd477" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <div className="word-preview" aria-live="polite"><strong>{currentWord || lastFound || " "}</strong></div>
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
            <div className="side-dock side-right" role="group" aria-label="Meaning and restart">
              <button className="dock-btn dock-meaning" onClick={() => setMeaningOpen((open) => !open)} disabled={!foundEntry} aria-label="Show word meaning" aria-expanded={meaningOpen}><DefinitionIcon /><span className="dock-label">Meaning</span></button>
              <button className="dock-btn dock-reset" onClick={reset} aria-label="Restart puzzle"><RestartIcon /><span className="dock-label">Restart</span></button>
            </div>
          </div>
          <div className={"feedback " + (game.completed ? "success" : "")} role="status">{message}</div>
          {hint && <div className="hint-message">💡 {hint}</div>}
          {foundEntry && meaningOpen && <div className="word-learning"><strong>{foundEntry.spelling}</strong>{(foundEntry.meanings.length ? foundEntry.meanings : [foundEntry.definition]).map((meaning, index) => <span key={index}>{foundEntry.meanings.length > 1 ? `${index + 1}. ` : ""}{meaning}</span>)}<small>{foundEntry.example}</small></div>}
        </section>
        {game.completed && <Confetti />}
        {timerLost && <div role="alert" className="computer-result"><strong>TIME'S UP</strong><span>Every word gets {SECONDS_PER_WORD} seconds. Try the puzzle again.</span><button onClick={reset}>TRY AGAIN</button><button onClick={onHome}>BACK TO LEVELS</button></div>}
        {computerLost && <div role="alert" className="computer-result"><strong>THE COMPUTER WON</strong><span>It found all the words first. Try another round.</span><button onClick={onHome}>BACK TO MODES</button></div>}
        {game.completed && (() => {
          const baseScore = game.puzzle.requiredWords.reduce((sum, word) => sum + word.length * 10, 0);
          const missionComplete = config.mode === "daily" && missionDone(missionFor(todayUtc()), progressFrom(game.foundBonus));
          const starsEarned = rateLevelPerformance(game.score, baseScore);
          const title = starsEarned === 3 ? "Congratulations!" : starsEarned === 2 ? "Good job!" : "You can do better!";
          const victoryEyebrow = config.mode === "daily" ? "DAILY CHALLENGE COMPLETE" : config.mode === "timer" ? "TIMER LEVEL COMPLETE" : `LEVEL ${String(level).padStart(2, "0")} COMPLETE`;
          const continueLabel = config.mode === "daily" ? "COLLECT REWARDS" : config.mode === "computer" ? "FINISH" : "CONTINUE";
          const continueGame = () => {
            if (config.mode === "timer") onTimerComplete(timeLeft, game.score, baseScore);
            else if (config.mode === "daily") onDailyComplete(game.score, missionComplete);
            else onLevelComplete(game.score, baseScore);
          };
          return <div className="victory-overlay" role="dialog" aria-modal="true" aria-labelledby="victory-title">
            <div className="victory-glow" aria-hidden="true" />
            <div className="victory-content">
              <span className="victory-kicker">{victoryEyebrow}</span>
              <div className="victory-trophy-wrap">
                <div className="victory-orbit" aria-hidden="true"><i>✦</i><i>✧</i><i>✦</i></div>
                <div className="victory-trophy" aria-label="Golden victory trophy">
                <svg viewBox="0 0 220 230" role="img" aria-hidden="true">
                  <defs>
                    <linearGradient id="trophyGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff5b8"/><stop offset=".28" stopColor="#ffd45f"/><stop offset=".62" stopColor="#d88a20"/><stop offset=".82" stopColor="#fff0a0"/><stop offset="1" stopColor="#a85c13"/></linearGradient>
                    <linearGradient id="trophyStem" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#9c5818"/><stop offset=".45" stopColor="#ffe38a"/><stop offset="1" stopColor="#b66a19"/></linearGradient>
                    <radialGradient id="trophyShine"><stop stopColor="#fffbd7" stopOpacity=".95"/><stop offset="1" stopColor="#fffbd7" stopOpacity="0"/></radialGradient>
                    <filter id="trophyShadow" x="-40%" y="-30%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter>
                  </defs>
                  <ellipse cx="110" cy="207" rx="57" ry="9" fill="#000" opacity=".35" filter="url(#trophyShadow)"/>
                  <path d="M58 33H24v25c0 34 19 51 48 54l9-17C59 89 47 76 47 57h18zM162 33h34v25c0 34-19 51-48 54l-9-17c22-6 34-19 34-38h-18z" fill="url(#trophyGold)" stroke="#fff0a2" strokeWidth="3"/>
                  <path d="M54 24h112v52c0 44-22 71-56 71S54 120 54 76z" fill="url(#trophyGold)" stroke="#fff1a6" strokeWidth="3"/>
                  <path d="M69 37h82v34c0 31-14 49-41 49S69 102 69 71z" fill="url(#trophyShine)" opacity=".8"/>
                  <path d="M99 144h22v27H99z" fill="url(#trophyStem)"/>
                  <path d="M80 169h60l14 19H66z" fill="url(#trophyGold)" stroke="#ffe7a0" strokeWidth="2"/>
                  <path d="M65 190h90v13H65z" fill="url(#trophyStem)" stroke="#ffdf80" strokeWidth="2"/>
                  <path d="m110 43 7 14 15 2-11 10 3 15-14-8-14 8 3-15-11-10 15-2z" fill="#fff8ce" stroke="#d38b20" strokeWidth="2"/>
                  <path d="M68 27c10-9 25-13 42-13" fill="none" stroke="#fffbdc" strokeWidth="5" strokeLinecap="round" opacity=".8"/>
                </svg>
                </div>
              </div>
              <h2 id="victory-title">{title}</h2>
              <div className="victory-rating-label">{config.mode === "daily" ? "RUN RATING" : "LEVEL RATING"}</div>
              <div className="victory-stars" aria-label={`${starsEarned} out of 3 star run rating`}>
                {[1, 2, 3].map((star) => <span key={star} className={star <= starsEarned ? "earned" : ""}>★</span>)}
              </div>
              <div className="victory-rewards">
                <div className="victory-reward"><span className="victory-reward-icon"><CoinIcon /></span><strong>{displayCoins}</strong><small>COINS COLLECTED</small></div>
                <div className="victory-reward"><span className="victory-reward-icon score-icon">↗</span><strong>{game.score}</strong><small>POINTS</small></div>
              </div>
              <p className="victory-bonus">{game.foundBonus.length} bonus {game.foundBonus.length === 1 ? "word" : "words"} discovered <span>·</span> {game.foundRequired.length}/{game.puzzle.requiredWords.length} required words</p>
              <button className="victory-continue" onClick={continueGame}>{continueLabel}<span>→</span></button>
            </div>
          </div>;
        })()}
      </section>
      {settingsOpen && <div className="home-modal-backdrop arena-settings-backdrop" role="presentation" onClick={() => setSettingsOpen(false)}>
        <section className="home-modal" role="dialog" aria-modal="true" aria-labelledby="arena-settings-title" onClick={(event) => event.stopPropagation()}>
          <button className="modal-close" onClick={() => setSettingsOpen(false)} aria-label="Close">×</button>
          <span className="modal-spark">✦</span>
          <h2 id="arena-settings-title">Game settings</h2>
          <div className="setting-line"><span><b>Sound effects</b><small>Tones for connecting, finding words and completing puzzles.</small></span><SoundToggle /></div>
          <div className="setting-line"><span><b>Music</b><small>A soft loop that plays during games.</small></span><MusicToggle /></div>
        </section>
      </div>}
    </main>
  );
}

function CoinIcon() {
  return <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" className="coin-icon"><circle cx="12" cy="12" r="9.2" fill="#ffd477" stroke="#b47a1f" strokeWidth="1.6" /><circle cx="12" cy="12" r="5.4" fill="none" stroke="#b47a1f" strokeWidth="1.4" /></svg>;
}

function Switch({ on, label, onToggle }: { on: boolean; label: string; onToggle: (next: boolean) => void }) {
  return <button className={"sound-toggle" + (on ? " is-on" : "")} role="switch" aria-checked={on} aria-label={label} onClick={() => onToggle(!on)}><i /></button>;
}

function SoundToggle() {
  const [on, setOn] = useState(sfxEnabled);
  return <Switch on={on} label="Sound effects" onToggle={(next) => { setSfxEnabled(next); setOn(next); if (next) playSfx("hint"); }} />;
}

function MusicToggle() {
  const [on, setOn] = useState(musicEnabled);
  return <Switch on={on} label="Music" onToggle={(next) => { setMusicEnabled(next); setOn(next); }} />;
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  // Set when the splash hands over, so the home menu morphs into place once.
  const [homeEntering, setHomeEntering] = useState(false);
  useEffect(() => {
    if (!homeEntering) return;
    const timer = window.setTimeout(() => setHomeEntering(false), 2300);
    return () => window.clearTimeout(timer);
  }, [homeEntering]);
  const [save, setSave] = useState<SaveData>(loadSave);
  const [config, setConfig] = useState<GameConfig | null>(null);
  const [returnToLevels, setReturnToLevels] = useState(false);
  const [returnToLevelsMode, setReturnToLevelsMode] = useState<"campaign" | "timer">("campaign");
  const [timerRemaining, setTimerRemaining] = useState<number | undefined>(undefined);
  const startGame = (next: GameConfig) => {
    setReturnToLevels(false);
    setReturnToLevelsMode("campaign");
    setTimerRemaining(undefined);
    setConfig(next);
  };
  const completeTimer = (remainingSeconds: number, score: number, baseScore: number) => {
    const playedLevel = config?.level ?? save.campaignLevel;
    const next = { ...recordLevelCompletion(save, "campaign", score, 1, playedLevel, baseScore), winRun: save.winRun + 1 };
    persistSave(next);
    setSave(next);
    if (remainingSeconds > 0 && playedLevel < 80) {
      setTimerRemaining(remainingSeconds);
      setConfig({ mode: "timer", level: playedLevel + 1 });
    } else {
      setTimerRemaining(undefined);
      setReturnToLevels(true);
      setReturnToLevelsMode("timer");
      setConfig(null);
    }
  };
  const completeDaily = (score: number, missionComplete: boolean) => {
    const today = todayUtc();
    const result = recordDailyCompletion(save, score, today, missionComplete);
    result.save = { ...result.save, winRun: save.winRun + 1 };
    if ((result.awarded && result.bonus > 0) || result.missionAwarded) playSfx("bonus");
    persistSave(result.save);
    setSave(result.save);
    setConfig(null);
  };
  const completeLevel = (score: number, baseScore: number) => {
    if (config?.mode === "computer") { setConfig(null); return; }
    const playedLevel = config?.level ?? save.campaignLevel;
    const next = { ...recordLevelCompletion(save, "campaign", score, 1, playedLevel, baseScore), winRun: save.winRun + 1 };
    persistSave(next);
    setSave(next);
    // Every campaign win advances from the level actually played, including replays
    // and levels explicitly selected from the map.
    if (config?.mode === "campaign" && playedLevel < 80) {
      setConfig({ mode: "campaign", level: playedLevel + 1 });
    } else {
      setReturnToLevels(true);
      setReturnToLevelsMode("campaign");
      setConfig(null);
    }
  };
  useEffect(() => { persistSave(save); }, [save]);
  // Badges unlock automatically during play. Newly earned ones show a short banner.
  const [badgeToast, setBadgeToast] = useState<string | null>(null);
  useEffect(() => {
    const next = unlockBadges(save);
    if (next === save) return;
    const fresh = BADGES.filter((badge) => next.badges.includes(badge.id) && !save.badges.includes(badge.id));
    setBadgeToast(fresh.map((badge) => badge.title).join(", "));
    setSave(next);
  }, [save]);
  useEffect(() => {
    if (!badgeToast) return;
    const timer = window.setTimeout(() => setBadgeToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [badgeToast]);
  const toastEl = badgeToast ? <div className="badge-toast" role="status">Badge unlocked · {badgeToast}</div> : null;
  const badgeStatus = BADGES.map((badge) => ({ id: badge.id, title: badge.title, description: badge.description, earned: save.badges.includes(badge.id) }));
  const foundWords: FoundWordEntry[] = save.foundWords.map((word) => {
    const entry = wordIndex.get(word);
    const meanings = entry ? [entry.definition] : getWordDefinitions(word);
    return { spelling: entry?.spelling ?? word, definition: meanings[0] ?? "Meaning not yet available in the offline dictionary.", meanings, example: entry?.example ?? "" };
  });
  if (showSplash) return <ConnectSplash onComplete={() => { setShowSplash(false); setHomeEntering(true); }} />;
  if (!config) return <>{toastEl}<HomeScreen entering={homeEntering} completedDaily={save.completedDaily} credits={save.credits} badges={badgeStatus} missionCompleted={save.missionDates.includes(todayUtc())} foundWords={foundWords} onPlay={startGame} level={save.campaignLevel} stars={save.stars} starsByLevel={save.levelStars} streak={currentStreak(save, new Date().toISOString().slice(0, 10))} dailyCompleted={save.completedDaily.includes(new Date().toISOString().slice(0, 10))} openLevelsOnMount={returnToLevels} initialLevelMode={returnToLevelsMode}  /></>;
  const activeLevel = config.mode === "campaign" || config.mode === "timer" ? (config.level ?? save.campaignLevel) : 1;
  return <>{toastEl}<GameScreen key={config.mode + "-" + activeLevel} config={config} level={activeLevel} initialTimerSeconds={config.mode === "timer" ? timerRemaining : undefined} onTimerComplete={completeTimer} credits={save.credits} onCredits={(delta) => setSave((current) => changeCredits(current, delta))} onAbandon={() => setSave((current) => ({ ...current, winRun: 0 }))} onHome={() => { const returnToMap = config.mode === "campaign" || config.mode === "timer"; setReturnToLevels(returnToMap); if (returnToMap) setReturnToLevelsMode(config.mode as "campaign" | "timer"); setConfig(null); }} onLevelComplete={completeLevel} onDailyComplete={completeDaily} onWordFound={(word) => setSave((current) => recordFoundWords(current, [word]))}  /></>;
}

function GearIcon() {
  return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3.2" /><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 3.5h-4l-.4 2.6a7.6 7.6 0 0 0-2.6 1.5l-2.4-1-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.6h4l.4-2.6a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4z" /></svg>;
}
