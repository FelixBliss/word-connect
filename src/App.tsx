import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type CSSProperties } from "react";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { AppLauncher } from "@capacitor/app-launcher";
import { createPortal } from "react-dom";
import { ModesScreen } from "./screens/ModesScreen";
import { LevelsScreen } from "./screens/LevelsScreen";
import { FoundWordsScreen, type FoundWordEntry } from "./screens/FoundWordsScreen";
import { missionDone, missionFor, progressFrom } from "./features/daily/missions";
import { changeCredits, ACTION_CREDIT_COST, WRONG_RUN } from "./features/credits/credits";
import { BADGES, unlockBadges } from "./features/badges/badges";
import { RewardsScreen } from "./screens/RewardsScreen";
import { StoreScreen } from "./screens/StoreScreen";
import { ECONOMY_RULES, activateBooster, awardReplayCoins, awardWordCoinsOnce, beginEconomySession, buyBooster, buyCosmetic, buyCredits, claimStarCredit, calculateRequiredPerformance, claimCoinAdReward, claimDailyChallenge, claimDailyLogin, createInitialEconomyState, equipCosmetic, grantFirstLaunchCoins, parseEconomyState, payGameOverRecovery, payZeroStarProgression, recordLevelStars, type EconomyResult, type EconomyState } from "./features/economy/economy";
import { Wordmark } from "./components/Wordmark";
import { ConnectSplash } from "./components/ConnectSplash";
import { formatTime, timeBudget } from "./features/timer/timer";
import { HouseBanner, HouseRecoveryAd } from "./components/TemporaryAds";
import { showUnityInterstitial } from "./ads/unityAds";
import { AD_POLICY } from "./ads/adPolicy";

const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.blissinnovation.wordconnect";
const PLAY_STORE_MARKET_URL = "market://details?id=com.blissinnovation.wordconnect";

async function openExternalUrl(url: string) {
  if (Capacitor.isNativePlatform()) {
    await AppLauncher.openUrl({ url });
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

async function openPlayStoreRating() {
  if (!Capacitor.isNativePlatform()) {
    window.open(PLAY_STORE_URL, "_blank", "noopener,noreferrer");
    return;
  }
  try {
    const result = await AppLauncher.openUrl({ url: PLAY_STORE_MARKET_URL });
    if (!result.completed) await AppLauncher.openUrl({ url: PLAY_STORE_URL });
  } catch {
    await AppLauncher.openUrl({ url: PLAY_STORE_URL });
  }
}

const todayUtc = () => new Date().toISOString().slice(0, 10);
const utcWeekKey = () => { const date = new Date(); date.setUTCHours(0, 0, 0, 0); date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7)); return date.toISOString().slice(0, 10); };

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
import { createCampaignPuzzle } from "./features/puzzle/generator";
import { levelSpec, wrongAnswerLimitForLevel } from "./features/modes/levels";
import { shuffleTiles } from "./features/puzzle/shuffle";
import { closeBattleTurn, createBattle, getBattleProgress, submitBattleWord, turnMilliseconds, type BattleState, type BattleTurnSeconds } from "./features/battle/battle";
import { chooseComputerWord, COMPUTER_PROFILES, getComputerCampaignLevel, type ComputerDifficulty } from "./features/battle/computer";
import { BattleResult, BattleSetupScreen, MatchResult } from "./screens/BattleScreens";
import { FriendSetupScreen, PassDeviceOverlay, type FriendSettings } from "./screens/FriendScreens";
import { FriendLinkScreen, FriendSafetyControls, type LinkConfig } from "./screens/FriendLinkScreens";
import { parseFriendInvitation } from "./features/friend/link/invitation";
import { clearInterruptedGame, createInterruptedGame, readInterruptedGame, writeInterruptedGame } from "./features/progression/interruptedGame";
import { FriendAudioCall } from "./screens/FriendAudioCall";
import { beginFriendTurn, closeFriendTurn, createFriendMatch, friendTurnMilliseconds, sharedFound, submitFriendWord, type FriendMatch, type FriendRequiredCount } from "./features/friend/friendMatch";
import { normalizeWord } from "./features/vocabulary/normalize";
import { buildCrosswordLayout } from "./features/board/crossword";
import { vocabulary } from "./features/vocabulary/catalog";
import { buildVocabularyIndex } from "./features/vocabulary/normalize";
import { getWordDefinitions } from "./features/vocabulary/definitions";
import type { Difficulty, PuzzleDefinition, VocabularyRegister } from "./features/vocabulary/types";
import { BackIcon, DefinitionIcon, HintIcon, RestartIcon, ShuffleIcon } from "./components/GameIcons";
import { Confetti } from "./components/Confetti";
import { VictoryScreen } from "./components/VictoryScreen";
import { CosmosStars } from "./components/CosmosStars";
import { playSfx, setSfxEnabled, sfxEnabled, sharedContext } from "./audio/sfx";
import { currentStreak, recordFoundWords, parseSave, recordDailyCompletion, campaignLevelAfterZeroStarUnlock, recordLevelCompletion, rateLevelPerformance, SAVE_KEY, serializeSave, type SaveData } from "./features/progression/save";

type PlayMode = "campaign" | "daily" | "computer" | "friend" | "link" | "timer";
type FriendConfig = FriendSettings & { puzzle?: PuzzleDefinition };
type BattleConfig = { difficulty: ComputerDifficulty; turnSeconds: BattleTurnSeconds };
type GameConfig = { mode: PlayMode; battle?: BattleConfig; friend?: FriendConfig; link?: LinkConfig; level?: number; register?: VocabularyRegister; difficulty?: Difficulty; length?: 3 | 4 | 5 | 6; requiredCount?: 3 | 4 | 5 | 6 | 7 };
type HomePanel = "modes" | "battle" | "friend" | "link" | "levels" | "words" | "daily" | "rewards" | "store" | "settings" | null;
type CampaignRecoveryPayload = {
  puzzle: PuzzleDefinition;
  game: GameState;
  selected: string[];
  economyCoinsEarned: number;
  wrongSubmissions: number;
  wrongRun: number;
  timeLeft: number;
  timerLost: boolean;
  recoveryUsed: boolean;
  freeActions: { hint: boolean; shuffle: boolean; meaning: boolean };
  dailyDate: string;
  battle?: BattleState;
  battleConfig?: BattleConfig;
};

function readCampaignRecovery(config: GameConfig, level: number): CampaignRecoveryPayload | null {
  if (!["campaign", "daily", "timer", "computer"].includes(config.mode)) return null;
  try {
    const saved = readInterruptedGame<CampaignRecoveryPayload>(window.localStorage);
    if (!saved || saved.mode !== config.mode || saved.level !== level || !saved.payload
      || !saved.payload.puzzle || !saved.payload.game
      || saved.payload.game.puzzle?.id !== saved.payload.puzzle.id
      || saved.payload.game.completed
      || (config.mode === "computer" && (!saved.payload.battle || !saved.payload.battleConfig))) return null;
    if (config.mode === "daily" && saved.payload.dailyDate !== todayUtc()) return null;
    return saved.payload;
  } catch { return null; }
}

const wordIndex = buildVocabularyIndex(vocabulary);

function loadSave(): SaveData {
  try { return parseSave(localStorage.getItem(SAVE_KEY)); }
  catch { return parseSave(null); }
}

function persistSave(save: SaveData) {
  try { localStorage.setItem(SAVE_KEY, serializeSave(save)); }
  catch { /* Private browsing or storage quota: keep the current session playable. */ }
}

const ECONOMY_SAVE_KEY = "word-connect-economy-v1";
function loadEconomy(): EconomyState {
  try {
    const economy = parseEconomyState(localStorage.getItem(ECONOMY_SAVE_KEY));
    const legacyRatings = loadSave().levelStars;
    const levelBestStars = { ...economy.levelBestStars };
    for (const [level, rating] of Object.entries(legacyRatings)) {
      levelBestStars[level] = Math.max(levelBestStars[level] ?? 0, rating) as 0 | 1 | 2 | 3;
    }
    return { ...economy, levelBestStars };
  } catch {
    return grantFirstLaunchCoins(createInitialEconomyState());
  }
}
function persistEconomy(state: EconomyState) {
  try { localStorage.setItem(ECONOMY_SAVE_KEY, JSON.stringify(state)); }
  catch { /* Economy remains available for this session if storage is unavailable. */ }
}

function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  return hash >>> 0;
}

// Every non-Solo mode reuses an existing Solo campaign question. No mode is allowed
// to construct a new wheel or answer set independently. Friend modes select only
// campaign questions whose approved Solo answer count matches the chosen match length.
function friendPuzzle(requiredCount: FriendRequiredCount, excludeLevel?: number) {
  const allEligibleLevels = Array.from({ length: 80 }, (_, index) => index + 1)
    .filter((candidate) => levelSpec(candidate).requiredCount >= requiredCount);
  const eligibleLevels = allEligibleLevels.filter((candidate) => candidate !== excludeLevel);
  const choices = eligibleLevels.length > 0 ? eligibleLevels : allEligibleLevels;
  if (choices.length === 0) throw new Error("No Solo question exists for this Friend match length.");
  const selected = choices[Math.floor(Math.random() * choices.length)];
  const soloQuestion = createCampaignPuzzle(selected);
  if (soloQuestion.letters.length > 6) throw new Error("Solo question exceeds the six-letter wheel limit.");
  // Friend matches may request fewer answers than the Solo level contains.
  // Keep the same approved Solo wheel and words; move the unselected Solo
  // required answers into the optional list instead of inventing new content.
  const requiredWords = soloQuestion.requiredWords.slice(0, requiredCount);
  const bonusWords = [...soloQuestion.bonusWords, ...soloQuestion.requiredWords.slice(requiredCount)];
  return { ...soloQuestion, requiredWords, bonusWords, friendMode: true };
}

function puzzleFor(config: GameConfig, level: number) {
  if (config.mode === "friend") return config.friend?.puzzle ?? friendPuzzle(config.friend?.requiredCount ?? 4);
  if (config.mode === "link") return config.link?.puzzle ?? friendPuzzle(4);
  if (config.mode === "computer") {
    const selectedLevel = getComputerCampaignLevel(config.battle?.difficulty ?? "medium", Math.random);
    return createCampaignPuzzle(selectedLevel);
  }
  if (config.mode === "daily") {
    const date = new Date().toISOString().slice(0, 10);
    const seed = hashSeed("word-connect-daily-" + date);
    // Daily is a scheduled selection from Solo's approved 80-question bank.
    return createCampaignPuzzle(1 + (seed % 80));
  }
  // Campaign and Timer intentionally reuse the same deterministic 80-level puzzle.
  return createCampaignPuzzle(level);
}

function HomeScreen({ onPlay, level, stars, starsByLevel, dailyCompleted, missionCompleted, streak, foundWords, credits, badges, completedDaily, openLevelsOnMount, initialLevelMode, initialPeerId, initialEntryName, economy, onBuyStar, onBuyCredits, onBuyBooster, onBuyCosmetic, onEquipCosmetic, onClaimDailyLogin, rewardedAdsAvailable, onClaimRewardedAd, showHouseInterstitial, onDismissHouseInterstitial, openStoreOnMount }: { openStoreOnMount: boolean; initialPeerId: string | null; initialEntryName: string; initialLevelMode: "campaign" | "timer"; openLevelsOnMount: boolean; completedDaily: string[]; credits: number; badges: { id: string; title: string; description: string; creditReward: 1 | 2 | 3; earned: boolean }[]; onPlay: (config: GameConfig) => void; level: number; stars: number; starsByLevel: Record<string, number>; dailyCompleted: boolean; missionCompleted: boolean; streak: number; foundWords: FoundWordEntry[]; economy: EconomyState; onBuyStar: () => EconomyResult; onBuyCredits: (count: number) => EconomyResult; onBuyBooster: () => EconomyResult; onBuyCosmetic: (id: string) => EconomyResult; onEquipCosmetic: (id: string) => void; onClaimDailyLogin: () => EconomyResult; rewardedAdsAvailable: boolean; onClaimRewardedAd: () => void; showHouseInterstitial: boolean; onDismissHouseInterstitial: () => void }) {
  const todaysMission = missionFor(todayUtc());
  const [panel, setPanel] = useState<HomePanel>(initialPeerId ? "link" : openStoreOnMount ? "store" : openLevelsOnMount ? "levels" : null);
  useEffect(() => {
    if (initialPeerId) setPanel("link");
  }, [initialPeerId]);
  useEffect(() => {
    if (!showHouseInterstitial || panel !== null) return;
    let cancelled = false;
    void showUnityInterstitial()
      .catch(() => false)
      .finally(() => { if (!cancelled) onDismissHouseInterstitial(); });
    return () => { cancelled = true; };
  }, [showHouseInterstitial, panel]);
  const [friendError, setFriendError] = useState<string | null>(null);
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
    if (navigator.vibrate) navigator.vibrate(10);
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
  const start = (config: GameConfig) => { playSfx("start"); closePanel(); onPlay(config); };

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let listener: PluginListenerHandle | undefined;
    let disposed = false;
    void CapacitorApp.addListener("backButton", () => {
      if (panel !== null) setPanel(null);
      else void CapacitorApp.exitApp();
    }).then((handle) => {
      if (disposed) void handle.remove();
      else listener = handle;
    });
    return () => { disposed = true; void listener?.remove(); };
  }, [panel]);

  return (
    <main className="home-shell" data-cosmetic={economy.equippedCosmetic}>
      <CosmosStars />
      <header className="home-topbar">
        <button type="button" className="home-store-button" aria-label="Open store" onClick={() => setPanel("store")}>STORE</button><div className="home-wallet" aria-label="Game currencies"><div className="star-counter" aria-label="Available stars"><span className="gold-star">★</span><strong>{stars}</strong></div><div className="home-coin-counter" aria-label="Coin balance"><CoinIcon /><strong>{economy.coins.toLocaleString()}</strong></div><div className="home-credit-counter" aria-label="Credit balance"><span aria-hidden="true">✦</span><strong>{credits}</strong></div></div>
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
      {panel === null && <HouseBanner placement="home" />}
      {panel === "modes" ? <div className="modes-overlay" role="dialog" aria-modal="true" aria-label="Choose your game mode"><ModesScreen campaignCompleted={Math.max(0, level - 1)} campaignTotal={80} onBack={closePanel} onSelect={(mode) => { if (mode === "play-with-computer") { setPanel("battle"); return; } if (mode === "play-with-friend") { setPanel("friend"); return; } if (mode === "friend-link") { setPanel("link"); return; } setLevelSelectionMode(mode === "solo" ? "campaign" : "timer"); setPanel("levels"); }} /></div>
        : panel === "link" ? null
        : panel === "friend" ? <div className="modes-overlay" role="dialog" aria-modal="true" aria-label="Play with friend setup"><FriendSetupScreen onBack={() => setPanel("modes")} error={friendError} onStart={(settings) => {
          // Build the puzzle before starting, so a failed build shows a message here instead of crashing the arena.
          try {
            const puzzle = friendPuzzle(settings.requiredCount);
            setFriendError(null);
            start({ mode: "friend", friend: { ...settings, puzzle } });
          } catch {
            setFriendError("Could not build a puzzle with " + settings.requiredCount + " words right now. Try again or choose a different count.");
          }
        }} /></div>
        : panel === "battle" ? <div className="modes-overlay" role="dialog" aria-modal="true" aria-label="Play with computer setup"><BattleSetupScreen onBack={() => setPanel("modes")} onStart={(difficulty, turnSeconds) => start({ mode: "computer", battle: { difficulty, turnSeconds } })} /></div>
        : panel === "words" ? <div className="modes-overlay" role="dialog" aria-modal="true" aria-label="Found words"><FoundWordsScreen entries={foundWords} onBack={closePanel} /></div>
        : panel === "levels" ? <div className="modes-overlay" role="dialog" aria-modal="true" aria-label="Choose a level"><LevelsScreen current={level} starsByLevel={starsByLevel} availableStars={stars} onBack={() => setPanel("modes")} onPlay={(chosen) => start({ mode: levelSelectionMode, level: chosen })} /></div>
        : panel === "rewards" ? <div className="modes-overlay" role="dialog" aria-modal="true" aria-label="Rewards"><RewardsScreen stars={stars} credits={credits} badges={badges} onBack={closePanel} /></div>
        : panel === "store" ? <div className="modes-overlay" role="dialog" aria-modal="true" aria-label="Store"><StoreScreen economy={economy} credits={credits} today={todayUtc()} onBack={closePanel} onBuyStar={onBuyStar} onBuyCredits={onBuyCredits} onBuyBooster={onBuyBooster} onBuyCosmetic={onBuyCosmetic} onEquipCosmetic={onEquipCosmetic} onClaimDailyLogin={onClaimDailyLogin} rewardedAdsAvailable={rewardedAdsAvailable} onClaimRewardedAd={onClaimRewardedAd} /></div>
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
            <div className="setting-line about-developer"><span><b>About the developer</b><small>Word Connect Letter Puzzle · Developed by BLISS INNOVATION · felixbliss1@gmail.com</small></span></div>
            <div className="setting-line rate-app"><span><b>Rate this app</b><small>Enjoying the game? Rate Word Connect on Google Play.</small></span><a className="setting-status" href={PLAY_STORE_URL} onClick={(event) => { event.preventDefault(); void openPlayStoreRating(); }}>RATE NOW ↗</a></div>
            <div className="setting-line privacy-app"><span><b>Privacy policy</b><small>How Word Connect handles your data.</small></span><a className="setting-status" href="https://word-connect-c7j.pages.dev/privacy.html" target="_blank" rel="noopener noreferrer" onClick={(event) => { event.preventDefault(); void openExternalUrl("https://word-connect-c7j.pages.dev/privacy.html"); }}>VIEW ↗</a></div>
          </>}
        </section>
      </div>}
      <div className="modes-overlay" role="dialog" aria-modal="true" aria-label="Friend Link invitations"
        style={panel === "link" ? undefined : { display: "none" }}>
        <FriendLinkScreen initialPeerId={initialPeerId} initialEntryName={initialEntryName}
          makePuzzle={(count) => friendPuzzle(count)}
          onBack={() => setPanel("modes")}
          onReady={(link) => start({ mode: "link", link })} />
      </div>
    </main>
  );
}

const positions = (count: number) => Array.from({ length: count }, (_, index) => {
  const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
  return { left: (50 + Math.cos(angle) * 40) + "%", top: (50 + Math.sin(angle) * 40) + "%" };
});

function GameScreen({ config, level, onHome, onAbandon, onTimerComplete, initialTimerSeconds, credits, onCredits, onLevelComplete, onDailyComplete, onWordFound, onRematch, onRemoteRematch, onEconomyWord, boosterCount, onActivateBooster, cosmetic, coins, isReplay, claimedRewardIds, onZeroStarUnlock, onRewardedUnlock, onRecoverGameOver, onOpenStore }: { onOpenStore: () => void; onRematch: () => void; onRemoteRematch: (puzzle: PuzzleDefinition) => void; credits: number; onCredits: (delta: number) => void; onAbandon: () => void; onTimerComplete: (remainingSeconds: number, score: number, baseScore: number, earnedCoins: number, found: number, required: number, mistakes: number) => void; initialTimerSeconds?: number; onWordFound: (word: string) => void; config: GameConfig; level: number; onHome: () => void; onLevelComplete: (score: number, baseScore: number, earnedCoins: number, found: number, required: number, mistakes: number) => void; onDailyComplete: (score: number, missionComplete: boolean, earnedCoins: number) => void; onEconomyWord: (kind: "required" | "bonus", rewardId: string) => void; boosterCount: number; onActivateBooster: () => boolean; cosmetic: string; coins: number; isReplay: boolean; claimedRewardIds: string[]; onZeroStarUnlock: (score: number, baseScore: number) => void; onRewardedUnlock: () => void; onRecoverGameOver: (method: "coins" | "ad") => boolean }) {
  const restoredGame = useRef(readCampaignRecovery(config, level));
  const [puzzle] = useState(() => restoredGame.current?.puzzle ?? puzzleFor(config, level));
  const [game, setGame] = useState<GameState>(() => restoredGame.current?.game ?? createGame(puzzle));
  const [appActive, setAppActive] = useState(() => document.visibilityState !== "hidden");
  const appPausedAtRef = useRef<number | null>(null);
  const gameRef = useRef(game);
  gameRef.current = game;
  const [trailPoint, setTrailPoint] = useState<string | null>(null);
  const trailPointRef = useRef<{ x: number; y: number } | null>(null);
  const [comboCount, setComboCount] = useState(0);
  const lastComboAtRef = useRef(0);
  const [selected, setSelected] = useState<string[]>(() => restoredGame.current?.selected ?? []);
  const [message, setMessage] = useState("Drag through the letters to discover a word.");
  const [rematchRequested, setRematchRequested] = useState(false);
  const [lastFound, setLastFound] = useState("");
  const [hintReveals, setHintReveals] = useState<Record<string, string>>({});
  const [shufflePhase, setShufflePhase] = useState<"gather" | "scatter" | null>(null);
  const shuffleTimers = useRef<number[]>([]);
  useEffect(() => () => shuffleTimers.current.forEach((timer) => window.clearTimeout(timer)), []);
  const freeActions = useRef(restoredGame.current?.freeActions ?? { hint: false, shuffle: false, meaning: false });
  const [creditAdOpen, setCreditAdOpen] = useState(false);
  const [unlockAdOpen, setUnlockAdOpen] = useState(false);
  const [pendingCreditAction, setPendingCreditAction] = useState<"hint" | "shuffle" | "meaning" | null>(null);
  const consumeActionCredit = (action: "hint" | "shuffle" | "meaning") => {
    if (!freeActions.current[action]) { freeActions.current[action] = true; return true; }
    if (credits >= ACTION_CREDIT_COST) { onCredits(-ACTION_CREDIT_COST); return true; }
    setPendingCreditAction(action);
    return false;
  };
  const [economyCoinsEarned, setEconomyCoinsEarned] = useState(() => restoredGame.current?.economyCoinsEarned ?? 0);
  const rewardedWordsRef = useRef<Set<string>>(new Set());
  const rewardAcceptedWord = (word: string, kind: "required" | "bonus") => {
    const rewardId = `${config.mode}:${config.mode === "daily" ? todayUtc() : puzzle.id}:${word}`;
    if (rewardedWordsRef.current.has(rewardId)) return;
    rewardedWordsRef.current.add(rewardId);
    if (isReplay) {
      setEconomyCoinsEarned((total) => total + (kind === "required" ? ECONOMY_RULES.requiredWordCoins : ECONOMY_RULES.bonusWordCoins));
      return;
    }
    if (claimedRewardIds.includes(`word:${rewardId}`)) return;
    onEconomyWord(kind, rewardId);
    setEconomyCoinsEarned((total) => total + (kind === "required" ? ECONOMY_RULES.requiredWordCoins : ECONOMY_RULES.bonusWordCoins));
  };
  const [wrongSubmissions, setWrongSubmissions] = useState(() => restoredGame.current?.wrongSubmissions ?? 0);
  const [displayCoins, setDisplayCoins] = useState(0);
  const [wrongRun, setWrongRun] = useState(() => restoredGame.current?.wrongRun ?? 0);
  const [recoveryAdOpen, setRecoveryAdOpen] = useState(false);
  const mistakeLimit = config.mode === "campaign" ? wrongAnswerLimitForLevel(level) : Number.POSITIVE_INFINITY;
  const campaignGameOver = config.mode === "campaign" && wrongSubmissions >= mistakeLimit;
  const campaignGameOverRef = useRef(campaignGameOver);
  campaignGameOverRef.current = campaignGameOver;
  const coinPayout = isReplay
    ? Math.floor(economyCoinsEarned * ECONOMY_RULES.replayRewardPercent / 100)
    : economyCoinsEarned;
  useEffect(() => {
    if (!game.completed || coinPayout <= 0) {
      setDisplayCoins(coinPayout);
      return;
    }
    const startedAt = window.performance.now();
    const duration = 900;
    let frame = 0;
    const animate = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayCoins(Math.round(coinPayout * eased));
      if (progress < 1) frame = window.requestAnimationFrame(animate);
    };
    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, [game.completed, coinPayout]);
  const goHome = () => {
    if (!linkConfig) {
      onHome();
      return;
    }
    const sent = linkConfig.link.send({ t: "end" });
    const finish = () => {
      linkConfig.link.close();
      linkConfig.endSession?.();
      const url = new URL(window.location.href);
      url.searchParams.delete("friend");
      url.searchParams.delete("entry");
      window.history.replaceState({}, "", url.toString());
      onHome();
    };
    // Give the explicit end message a moment to leave the data channel before closing it.
    if (sent) window.setTimeout(finish, 180);
    else finish();
  };
  const leaveGame = () => { if (!game.completed && (config.mode === "campaign" || config.mode === "daily" || config.mode === "timer")) onAbandon(); goHome(); };

  const leaveGameRef = useRef(leaveGame);
  leaveGameRef.current = leaveGame;
  // Timer mode: 15 seconds per required word, and the clock stops when the puzzle is complete or lost.
  const timerTotal = config.mode === "timer" ? (initialTimerSeconds ?? timeBudget(puzzle.requiredWords.length)) : 0;
  const [timeLeft, setTimeLeft] = useState(() => restoredGame.current?.timeLeft ?? timerTotal);
  const [timerLost, setTimerLost] = useState(() => restoredGame.current?.timerLost ?? false);
  const [recoveryUsed, setRecoveryUsed] = useState(() => restoredGame.current?.recoveryUsed ?? false);
  const timerLostRef = useRef(false);
  timerLostRef.current = timerLost;
  const timerDeadlineRef = useRef(window.performance.now() + (restoredGame.current?.timeLeft ?? timerTotal) * 1000);
  useEffect(() => {
    if (config.mode !== "timer" || game.completed || timerLost || !appActive) return;
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((timerDeadlineRef.current - window.performance.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining === 0) setTimerLost(true);
    };
    updateRemaining();
    const id = window.setInterval(updateRemaining, 100);
    return () => window.clearInterval(id);
  }, [config.mode, game.completed, timerLost, appActive]);
  // Word Battle (Play with Computer). The player's words stay in `game`; `battle` owns turns and the computer's side.
  const battleConfig = config.mode === "computer" ? config.battle ?? null : null;
  const battleTurnMs = battleConfig ? turnMilliseconds(battleConfig.turnSeconds) : 0;
  const [battle, setBattle] = useState<BattleState | null>(() => battleConfig ? (restoredGame.current?.battle ?? createBattle(puzzle, battleConfig.turnSeconds)) : null);
  const battleRef = useRef(battle);
  const playerTurnStartRef = useRef(window.performance.now());
  const computerTurnStartRef = useRef(0);
  const [clock, setClock] = useState(() => window.performance.now());
  const battlePhase = battle?.phase;
  const [opponentReady, setOpponentReady] = useState(() => !battleConfig);
  // Pointer handlers are registered once; keep readiness live so they don't retain the initial false value.
  const opponentReadyRef = useRef(!battleConfig);
  opponentReadyRef.current = opponentReady;
  useEffect(() => {
    if (!battleConfig) { setOpponentReady(true); return; }
    setOpponentReady(false);
    setMessage("Connecting to computer…");
    const connection = window.setTimeout(() => {
      const readyAt = window.performance.now();
      playerTurnStartRef.current = readyAt;
      setClock(readyAt);
      setOpponentReady(true);
      setMessage("Computer connected. Your turn — connect letters to find words.");
    }, 1800);
    return () => window.clearTimeout(connection);
  }, [battleConfig?.difficulty, battleConfig?.turnSeconds]);
  const commitBattle = (next: BattleState) => {
    const previous = battleRef.current;
    if (previous && previous.phase !== next.phase) {
      const turnStartedAt = window.performance.now();
      if (next.phase === "computer-turn") computerTurnStartRef.current = turnStartedAt;
      if (next.phase === "player-turn") playerTurnStartRef.current = turnStartedAt;
      setClock(turnStartedAt);
    }
    battleRef.current = next;
    setBattle(next);
  };
  const battleInputOpen = () => {
    const current = battleRef.current;
    if (!current) return !gameRef.current.completed;
    return opponentReadyRef.current && current.phase === "player-turn" && window.performance.now() - playerTurnStartRef.current < battleTurnMs;
  };
  const closePlayerTurn = () => {
    const current = battleRef.current;
    if (!current || current.phase !== "player-turn") return;
    activePointerId.current = null;
    dragging.current = false;
    pathRef.current = [];
    setSelected([]);
    const player = gameRef.current;
    commitBattle(closeBattleTurn({
      ...current,
      sides: { ...current.sides, player: { foundRequired: player.foundRequired, foundBonus: player.foundBonus, score: player.score } },
    }));
  };
  useEffect(() => {
    if (!battleConfig || !opponentReady || battlePhase === "finished" || !appActive) return;
    const id = window.setInterval(() => {
      const now = window.performance.now();
      setClock(now);
      if (battleRef.current?.phase === "player-turn" && now - playerTurnStartRef.current >= battleTurnMs) closePlayerTurn();
    }, 100);
    return () => window.clearInterval(id);
    // closePlayerTurn only reads refs and stable setters, so the interval is keyed by phase and turn length.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battlePhase, battleTurnMs, !!battleConfig, opponentReady]);
  useEffect(() => {
    if (!battleConfig || battlePhase !== "computer-turn" || !appActive) return;
    const profile = COMPUTER_PROFILES[battleConfig.difficulty];
    const turnMs = turnMilliseconds(battleConfig.turnSeconds);
    const remainingMs = Math.max(0, turnMs - (window.performance.now() - computerTurnStartRef.current));
    const timers: number[] = [];
    let cancelled = false;
    setMessage(profile.label + " computer is thinking…");

    const closeAtDeadline = window.setTimeout(() => {
      const current = battleRef.current;
      if (current?.phase === "computer-turn") {
        commitBattle(closeBattleTurn(current));
        setMessage("Computer's time is up. Your turn.");
      }
    }, remainingMs);
    timers.push(closeAtDeadline);

    // The word is chosen when the computer is ready to play, from the words still unclaimed at that moment,
    // so it never replays an answer the player has already claimed and never waits on a stale plan.
    const [openMin, openMax] = profile.openingMs;
    const delay = Math.min(Math.round(openMin + Math.random() * (openMax - openMin)), Math.max(0, remainingMs - 400));
    timers.push(window.setTimeout(() => {
      if (cancelled) return;
      const current = battleRef.current;
      if (!current || current.phase !== "computer-turn") return;
      const claimed = [...current.claimedRequired, ...current.claimedBonus];
      const word = chooseComputerWord(puzzle, battleConfig.difficulty, claimed, Math.random);
      if (word === null) {
        // Nothing legal to play this turn: pass now instead of sitting through the timer.
        commitBattle(closeBattleTurn(current));
        setMessage("Computer passed. Your turn.");
        return;
      }
      // Trace the actual wheel tiles in word order before submitting, just as a human drag does.
      const available = [...gameRef.current.tiles];
      const tilePath = [...word].map((letter) => {
        const index = available.findIndex((tile) => tile.letter === letter);
        return index < 0 ? null : available.splice(index, 1)[0].id;
      }).filter((id): id is string => id !== null);
      if (tilePath.length !== word.length) {
        commitBattle(closeBattleTurn(current));
        return;
      }
      setComputerPath([]);
      tilePath.forEach((_, index) => {
        timers.push(window.setTimeout(() => {
          if (battleRef.current?.phase === "computer-turn") setComputerPath(tilePath.slice(0, index + 1));
        }, index * 220));
      });
      timers.push(window.setTimeout(() => {
        const latest = battleRef.current;
        if (!latest || latest.phase !== "computer-turn") return;
        const turnElapsed = window.performance.now() - computerTurnStartRef.current;
        const submission = submitBattleWord(latest, "computer", word, turnElapsed);
        if (submission.submission.status === "accepted") {
          commitBattle(submission.state);
          setMessage(submission.state.phase === "finished"
            ? "Computer found " + word + ". Match complete."
            : "Computer found " + word + ". Your turn.");
        } else {
          commitBattle(closeBattleTurn(latest));
          setMessage("Computer passed. Your turn.");
        }
        // Keep the completed trace visible long enough to read on slower mobile devices.
        timers.push(window.setTimeout(() => setComputerPath([]), 900));
      }, tilePath.length * 220 + 120));
    }, delay));

    return () => {
      cancelled = true;
      timers.forEach((timer) => window.clearTimeout(timer));
    };
    // The effect runs once per computer turn; commitBattle only touches refs and setState.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battlePhase, appActive]);
  // Play with Friend: two people share one device. `friend` owns turns and the shared word pools.
  const linkConfig = config.mode === "link" ? config.link ?? null : null;
  const friendConfig: FriendConfig | null = config.mode === "friend" ? config.friend ?? null : linkConfig ? { turnSeconds: linkConfig.turnSeconds, requiredCount: linkConfig.requiredCount, names: linkConfig.names, puzzle: linkConfig.puzzle } : null;
  const [linkLost, setLinkLost] = useState(false);
  const [friend, setFriend] = useState<FriendMatch | null>(() => friendConfig ? (linkConfig?.initialMatch ?? createFriendMatch(puzzle, friendConfig.turnSeconds, friendConfig.names)) : null);
  // Each player's timer is independent; the active player's limit controls this turn.
  const friendTurnMs = friend ? friendTurnMilliseconds(friend.turnSeconds[friend.active]) : 0;
  const friendRef = useRef(friend);
  const friendTurnStartRef = useRef(friend?.phase === "turn" ? window.performance.now() : 0);
  useEffect(() => {
    const pause = () => {
      if (appPausedAtRef.current === null) appPausedAtRef.current = window.performance.now();
      setAppActive(false);
    };
    const resume = () => {
      const now = window.performance.now();
      const pausedAt = appPausedAtRef.current;
      if (pausedAt !== null) {
        const pausedFor = Math.max(0, now - pausedAt);
        timerDeadlineRef.current += pausedFor;
        playerTurnStartRef.current += pausedFor;
        computerTurnStartRef.current += pausedFor;
        if (!linkConfig) friendTurnStartRef.current += pausedFor;
        appPausedAtRef.current = null;
      }
      setAppActive(true);
    };
    const visibility = () => { if (document.visibilityState === "hidden") pause(); else resume(); };
    document.addEventListener("visibilitychange", visibility);
    const listener = CapacitorApp.addListener("appStateChange", ({ isActive }) => { if (isActive) resume(); else pause(); });
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      void listener.then((handle) => handle.remove());
    };
  }, []);

  const commitFriend = (next: FriendMatch) => {
    const previous = friendRef.current;
    if (previous && previous.phase !== "turn" && next.phase === "turn") friendTurnStartRef.current = window.performance.now();
    friendRef.current = next;
    setFriend(next);
    linkConfig?.onSnapshot?.(next);
  };
  // Persist the live campaign/daily/timer snapshot as gameplay changes, not only
  // when Android sends the app to the background. This survives process death.
  useEffect(() => {
    if (!["campaign", "daily", "timer", "computer"].includes(config.mode) || game.completed || battle?.phase === "finished") {
      if (game.completed || battle?.phase === "finished") clearInterruptedGame(window.localStorage);
      return;
    }
    const payload: CampaignRecoveryPayload = {
      puzzle, game, selected, economyCoinsEarned, wrongSubmissions, wrongRun,
      timeLeft: config.mode === "timer" ? timeLeft : 0,
      timerLost, recoveryUsed, freeActions: freeActions.current,
      dailyDate: config.mode === "daily" ? todayUtc() : "",
      ...(battleConfig && battle ? { battle, battleConfig } : {}),
    };
    const snapshot = createInterruptedGame(config.mode as "campaign" | "daily" | "timer" | "computer", level, payload);
    writeInterruptedGame(window.localStorage, snapshot);
  }, [config.mode, level, puzzle, game, selected, economyCoinsEarned, wrongSubmissions, wrongRun, timeLeft, timerLost, recoveryUsed, battle, battleConfig?.difficulty, battleConfig?.turnSeconds]);

  const friendPhase = friend?.phase;
  const friendInputOpen = () => {
    const current = friendRef.current;
    return !!current && current.phase === "turn" && !linkLost && (!linkConfig || current.active === linkConfig.role)
      && window.performance.now() - friendTurnStartRef.current < friendTurnMilliseconds(current.turnSeconds[current.active]);
  };
  useEffect(() => {
    if (!friendConfig || friendPhase === "finished" || (!appActive && !linkConfig)) return;
    const id = window.setInterval(() => {
      const now = window.performance.now();
      setClock(now);
      const current = friendRef.current;
      if (linkConfig && current?.active !== linkConfig.role) return;
      if (current?.phase === "turn" && now - friendTurnStartRef.current >= friendTurnMs) {
        const next = closeFriendTurn(current);
        commitFriend(next);
        if (linkConfig && !linkConfig.link.send({ t: "timeout" })) {
          setLinkLost(true);
          setMessage("Your friend disconnected.");
          return;
        }
        setMessage("Time is up. " + next.players[next.active].name + " to play.");
        playSfx("miss");
      }
    }, 100);
    return () => window.clearInterval(id);
    // commitFriend only touches refs and stable setters, so the interval is keyed by phase and turn length.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [friendPhase, friendTurnMs, !!friendConfig, appActive]);
  const friendSeconds = friend && friend.phase === "turn" ? Math.ceil(Math.max(0, friendTurnStartRef.current + friendTurnMs - clock) / 1000) : 0;
  useEffect(() => {
    if (!linkConfig || friendPhase !== "handoff") return;
    const current = friendRef.current;
    if (current) commitFriend(beginFriendTurn(current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [friendPhase, friend?.active]);
  useEffect(() => {
    if (!linkConfig) return;
    const unsubscribe = linkConfig.link.onMessage((message) => {
      const current = friendRef.current;
      if (!current) return;
      const remoteRole = linkConfig.role === 0 ? 1 : 0;
      if (message.t === "end") {
        linkConfig.link.close();
        linkConfig.room?.release();
        if (linkConfig.role === 1) linkConfig.endSession?.();
        else linkConfig.onPeerEnd?.();
        const url = new URL(window.location.href);
        url.searchParams.delete("friend");
        url.searchParams.delete("entry");
        window.history.replaceState({}, "", url.toString());
        onHome();
        return;
      }
      if (message.t === "rematch-request") {
        if (linkConfig.role === 0) onRematch();
        return;
      }
      if (message.t === "rematch") {
        if (linkConfig.role === 1) onRemoteRematch(message.puzzle);
        return;
      }
      if ((message.t === "word" || message.t === "timeout") && current.active !== remoteRole) {
        setMessage("Received an out-of-turn action. Leave and start a new match.");
        return;
      }
      if (message.t === "word") {
        // Never trust the peer's elapsedMs for deadline enforcement: a modified client
        // could send zero after its timer expires. Measure against this device's
        // synchronized start of the remote player's turn instead.
        const localElapsedMs = Math.max(0, window.performance.now() - friendTurnStartRef.current);
        // The later of the sender's and receiver's clocks is conservative: it
        // absorbs normal message latency without letting either clock extend a turn.
        const receivedElapsedMs = Math.max(localElapsedMs, message.elapsedMs);
        const { match, submission } = submitFriendWord(current, normalizeWord(message.word), receivedElapsedMs);
        commitFriend(match);
        if (submission.status === "accepted") {
          const speaker = current.players[current.active].name;
          setMessage(submission.kind === "required" ? speaker + " found " + message.word + " · +" + submission.score + "." : speaker + " found bonus " + message.word + " · +" + submission.score + ".");
          playSfx(submission.kind === "required" ? "found" : "bonus");
        } else setMessage("The peer connection is out of step. Leave and start a new match.");
      } else if (message.t === "timeout") {
        const next = closeFriendTurn(current);
        commitFriend(next);
        setMessage("Time is up. " + next.players[next.active].name + " to play.");
        playSfx("miss");
      }
    });
    const unsubscribeClose = linkConfig.link.onClose(() => { setLinkLost(true); setMessage("Your friend disconnected."); });
    return () => { unsubscribe(); unsubscribeClose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkConfig?.link]);

  // Board locks: during battle only the player's turn accepts input; otherwise the puzzle's completion locks it.
  const boardLocked = friend ? friend.phase !== "turn" || linkLost || (!!linkConfig && friend.active !== linkConfig.role) : battle ? !opponentReady || battle.phase !== "player-turn" : game.completed || timerLost || campaignGameOver;
  const shownProgress = friend ? { foundRequired: sharedFound(friend).required, foundBonus: sharedFound(friend).bonus } : battle
    ? getBattleProgress(battle)
    : { foundRequired: game.foundRequired, foundBonus: game.foundBonus };
  const battleSeconds = battle && battle.phase !== "finished"
    ? Math.ceil(Math.max(0, (battle.phase === "computer-turn" ? computerTurnStartRef.current : playerTurnStartRef.current) + battleTurnMs - clock) / 1000)
    : 0;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [meaningOpen, setMeaningOpen] = useState(false);
  const [bonusOpen, setBonusOpen] = useState(false);
  const androidBackStateRef = useRef({ creditAdOpen, unlockAdOpen, pendingCreditAction, recoveryAdOpen, meaningOpen, bonusOpen, settingsOpen });
  androidBackStateRef.current = { creditAdOpen, unlockAdOpen, pendingCreditAction, recoveryAdOpen, meaningOpen, bonusOpen, settingsOpen };
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let listener: PluginListenerHandle | undefined;
    let disposed = false;
    void CapacitorApp.addListener("backButton", () => {
      const state = androidBackStateRef.current;
      if (state.unlockAdOpen) { setUnlockAdOpen(false); return; }
      if (state.creditAdOpen) { setCreditAdOpen(false); setPendingCreditAction(null); return; }
      if (state.pendingCreditAction) { setPendingCreditAction(null); return; }
      if (state.recoveryAdOpen) { setRecoveryAdOpen(false); return; }
      if (state.meaningOpen) { setMeaningOpen(false); return; }
      if (state.bonusOpen) { setBonusOpen(false); return; }
      if (state.settingsOpen) { setSettingsOpen(false); return; }
      leaveGameRef.current();
    }).then((handle) => {
      if (disposed) void handle.remove();
      else listener = handle;
    });
    return () => { disposed = true; void listener?.remove(); };
  }, []);
  const wheelRef = useRef<HTMLDivElement>(null);
  const [computerPath, setComputerPath] = useState<string[]>([]);
  const activePointerId = useRef<number | null>(null);
  const dragging = useRef(false);
  const pathRef = useRef<string[]>([]);
  const completedRef = useRef(false);
  const currentWord = (battle?.phase === "computer-turn" ? computerPath : selected).map((id) => game.tiles.find((tile) => tile.id === id)?.letter ?? "").join("");
  const percent = Math.round((shownProgress.foundRequired.length / game.puzzle.requiredWords.length) * 100);
  const crossword = useMemo(() => {
    const layout = buildCrosswordLayout(game.puzzle.requiredWords);
    // Keep the supplied campaign levels in the original crossword style when
    // they fit. If a connected layout would exceed the phone-width grid,
    // render each answer on its own row instead of clipping or overlapping it.
    const compactFallbackLevels = new Set([28,  33, 35, 37, 47, 48, 50, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80]);
    const useSeparateRows = config.mode === "campaign"
      && compactFallbackLevels.has(game.puzzle.campaignLevel ?? -1)
      && layout !== null
      && layout.width > 6;
    return useSeparateRows ? null : layout;
  }, [game.puzzle.requiredWords, game.puzzle.campaignLevel, config.mode]);
  const boardColumns = crossword?.width ?? Math.max(...game.puzzle.requiredWords.map((word) => word.length));
  const boardRows = crossword?.height ?? game.puzzle.requiredWords.length;
  const fittedCell = `min(44px, calc((100cqw - 12px - ${(boardColumns - 1) * 3}px) / ${boardColumns}), calc((100cqh - 12px - ${(boardRows - 1) * 3}px) / ${boardRows}))`;
  const wheelPositions = positions(game.tiles.length);
  const visiblePath = battle?.phase === "computer-turn" ? computerPath : selected;
  const selectedPath = visiblePath.map((id) => {
    const index = game.tiles.findIndex((tile) => tile.id === id);
    const point = wheelPositions[index];
    return point ? `${Number.parseFloat(point.left)},${Number.parseFloat(point.top)}` : "";
  }).filter(Boolean).join(" ");

  const finishFriendWord = (path: string[]) => {
    const current = friendRef.current;
    if (!current || current.phase !== "turn") return;
    const tiles = gameRef.current.tiles;
    const letters = path.map((id) => tiles.find((tile) => tile.id === id)?.letter ?? "").join("");
    if (path.length < 3 || new Set(path).size !== path.length) {
      setMessage(path.length < 3 ? "Connect at least three letters." : "Use each letter tile only once in a word.");
      playSfx("miss");
      return;
    }
    if (!friendInputOpen()) return;
    const elapsed = window.performance.now() - friendTurnStartRef.current;
    const word = normalizeWord(letters);
    const { match, submission } = submitFriendWord(current, word, elapsed);
    commitFriend(match);
    if (submission.status === "accepted" && linkConfig && !linkConfig.link.send({ t: "word", word, elapsedMs: elapsed })) {
      setLinkLost(true);
      setMessage("Your friend disconnected.");
      return;
    }
    const speaker = current.players[current.active].name;
    const next = match.players[match.active].name;
    if (submission.status === "accepted") {
      onWordFound(word);
      setLastFound(word);
      if (submission.kind === "required") {
        setMessage(submission.matchFinished ? "Every required word found. Match complete." : speaker + " found " + word + " · +" + submission.score + ". " + next + " to play.");
        playSfx(submission.matchFinished ? "complete" : "found");
        if (navigator.vibrate) navigator.vibrate(submission.matchFinished ? [18, 35, 24] : 12);
      } else {
        setMessage("Bonus " + word + " · +" + submission.score + ". " + speaker + " keeps the turn.");
        playSfx("bonus");
        if (navigator.vibrate) navigator.vibrate(8);
      }
      return;
    }
    if (submission.reason === "duplicate") setMessage(word + " has already been claimed.");
    else if (submission.reason === "not-found") setMessage(word + " is not in this puzzle's vocabulary. Try another word.");
    else setMessage("Time is up.");
    playSfx("miss");
  };

  const finishWord = () => {
    if (campaignGameOverRef.current || !dragging.current || timerLostRef.current) return;
    if (config.mode === "timer" && window.performance.now() >= timerDeadlineRef.current) {
      setTimerLost(true);
      dragging.current = false;
      pathRef.current = [];
      setSelected([]);
      return;
    }
    if (friendRef.current) {
      dragging.current = false;
      const path = pathRef.current;
      pathRef.current = [];
      setSelected([]);
      if (path.length) finishFriendWord(path);
      return;
    }
    if (battleRef.current && !battleInputOpen()) { closePlayerTurn(); return; }
    dragging.current = false;
    const path = pathRef.current;
    pathRef.current = [];
    setSelected([]);
    setTrailPoint(null);
    if (!path.length) return;
    const battleCurrent = battleRef.current;
    if (battleCurrent) {
      const word = normalizeWord(path.map((id) => gameRef.current.tiles.find((tile) => tile.id === id)?.letter ?? "").join(""));
      const elapsed = window.performance.now() - playerTurnStartRef.current;
      const battleSubmission = submitBattleWord(battleCurrent, "player", word, elapsed);
      if (battleSubmission.submission.status !== "accepted") {
        setMessage(battleSubmission.submission.reason === "duplicate" ? word + " has already been claimed." :
          battleSubmission.submission.reason === "turn-closed" ? "Time is up. Computer's turn." :
          "That word is not available in this puzzle.");
        playSfx("miss");
        if (battleSubmission.submission.reason === "turn-closed") closePlayerTurn();
        return;
      }
      const submitted = submitTilePath(gameRef.current, path);
      const result = submitted.result;
      if (result.status !== "required" && result.status !== "bonus") {
        setMessage("That connection is not a valid answer.");
        playSfx("miss");
        return;
      }
      commitBattle(battleSubmission.state);
      setGame(submitted.state);
      onWordFound(result.word);
      rewardAcceptedWord(result.word, result.status);
      const now = window.performance.now();
      setComboCount((count) => now - lastComboAtRef.current <= 4200 ? Math.min(8, count + 1) : 1);
      lastComboAtRef.current = now;
      setWrongRun(0);
      setLastFound(result.word);
      setMessage(result.status === "required"
        ? result.word + " discovered · +" + result.score + " points. " + (battleSubmission.state.phase === "finished" ? "Match complete." : battleSubmission.state.phase === "computer-turn" ? "Computer's turn." : "Your turn.")
        : "Bonus " + result.word + " · +" + result.score + " points. Computer's turn.");
      playSfx(result.status === "required" ? "found" : "bonus");
      if (navigator.vibrate) navigator.vibrate(12);
      return;
    }
    const submitted = submitTilePath(gameRef.current, path);
    const result = submitted.result;
    if (result.status === "required" || result.status === "bonus") onWordFound(result.word);
    if (result.status === "required" || result.status === "bonus") {
      rewardAcceptedWord(result.word, result.status);
      const now = window.performance.now();
      setComboCount((count) => now - lastComboAtRef.current <= 4200 ? Math.min(8, count + 1) : 1);
      lastComboAtRef.current = now;
      setWrongRun(0);
    } else if (result.status === "not-found") {
      setComboCount(0);
      lastComboAtRef.current = 0;
      setWrongSubmissions((count) => count + 1);
      if (wrongRun + 1 >= WRONG_RUN) {
        setWrongRun(0);
      } else setWrongRun(wrongRun + 1);
    }
    if (result.status === "required") {
      setLastFound(result.word);
      setMessage(result.completed ? "Every required word found. Level complete!" : result.word + " discovered · +" + result.score + " points");
      playSfx(result.completed ? "complete" : "found");
      if (navigator.vibrate) navigator.vibrate(result.completed ? [18, 35, 24] : Math.min(35, 10 + comboCount * 3));
    } else if (result.status === "bonus") {
      setLastFound(result.word);
      setMessage("Bonus discovery: " + result.word + " · +" + result.score + " points");
      playSfx("bonus");
      if (navigator.vibrate) navigator.vibrate(8);
    } else if (result.status === "duplicate") setMessage(result.word + " has already been discovered.");
    else if (result.status === "not-found") setMessage(result.word + " is not in this puzzle's vocabulary. Try another word.");
    else setMessage(path.length < 3 ? "Connect at least three letters." : "Use each letter tile only once in a word.");
    if (result.status === "duplicate" || result.status === "not-found" || result.status === "invalid-path") playSfx("miss");
    setGame(submitted.state);
  };

  useEffect(() => {
    if (game.completed && !completedRef.current && !battleConfig) {
      completedRef.current = true;
      setMessage("Puzzle complete. Your next level is ready.");
    }
  }, [game.completed]);

  const beginWord = (id: string) => {
    if (campaignGameOverRef.current) return;
    if (timerLostRef.current || (config.mode === "timer" && window.performance.now() >= timerDeadlineRef.current)) {
      if (config.mode === "timer") setTimerLost(true);
      return;
    }
    if (friendRef.current ? !friendInputOpen() : battleRef.current ? !battleInputOpen() : gameRef.current.completed) return;
    if (dragging.current) return;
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
      const bounds = wheelRef.current?.getBoundingClientRect();
      if (bounds && bounds.width > 0 && bounds.height > 0) {
        const x = Math.max(0, Math.min(100, ((event.clientX - bounds.left) / bounds.width) * 100));
        const y = Math.max(0, Math.min(100, ((event.clientY - bounds.top) / bounds.height) * 100));
        const previous = trailPointRef.current;
        // Avoid a full React render for every raw pointer sample on slower phones.
        if (!previous || Math.hypot(x - previous.x, y - previous.y) >= 1.5) {
          trailPointRef.current = { x, y };
          setTrailPoint(x.toFixed(1) + "," + y.toFixed(1));
        }
      }
      const tileId = tileAt(event.clientX, event.clientY);
      if (tileId) addTile(tileId);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerId !== activePointerId.current) return;
      activePointerId.current = null;
      trailPointRef.current = null;
      setTrailPoint(null);
      finishWord();
    };
    const cancelSelection = (event: PointerEvent) => {
      if (event.pointerId !== activePointerId.current || !dragging.current) return;
      activePointerId.current = null;
      dragging.current = false;
      pathRef.current = [];
      setSelected([]);
      trailPointRef.current = null;
      setTrailPoint(null);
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
  const performShuffle = () => {
    if (shufflePhase) return;
    shuffleTimers.current.forEach((timer) => window.clearTimeout(timer));
    setShufflePhase("gather");
    playSfx("shuffle");
    setMessage("Shuffling letters…");
    shuffleTimers.current = [window.setTimeout(() => {
      setGame((current) => ({ ...current, tiles: shuffleTiles(current.tiles) }));
      setShufflePhase("scatter");
      setMessage("Wheel shuffled. Find another connection.");
      const finish = window.setTimeout(() => setShufflePhase(null), 380);
      shuffleTimers.current = [finish];
    }, 260)];
  };
  const shuffle = () => { if (consumeActionCredit("shuffle")) performShuffle(); };
  const performHint = () => {
    const unfound = game.puzzle.requiredWords.filter((word) => !shownProgress.foundRequired.includes(word));
    for (const word of unfound) {
      const row = game.puzzle.requiredWords.indexOf(word);
      const cells = crossword
        ? crossword.cells.filter((cell) => cell.wordIds.includes(word))
        : [...word].map((letter, x) => ({ x, y: row, letter, wordIds: [word] }));
      const candidates = cells.filter((cell) =>
        !hintReveals[`${cell.x}-${cell.y}`]
        && !cell.wordIds.some((wordId) => shownProgress.foundRequired.includes(wordId)),
      ).sort((a, b) => Number(b.wordIds.length > 1) - Number(a.wordIds.length > 1));
      const target = candidates[0];
      if (!target) continue;
      setHintReveals((current) => ({ ...current, [`${target.x}-${target.y}`]: target.letter }));
      playSfx("hint");
      setMessage("Hint revealed one letter on the answer board.");
      return;
    }
    setMessage("No unrevealed hint letters remain.");
  };
  const revealHint = () => { if (consumeActionCredit("hint")) performHint(); };
  const reset = () => {
    activePointerId.current = null;
    dragging.current = false;
    pathRef.current = [];
    setGame(createGame(puzzle));
    setSelected([]);
    setHintReveals({});
    setLastFound("");
    setWrongSubmissions(0);
    setWrongRun(0);
    setRecoveryAdOpen(false);
    setTimerLost(false);
    setRecoveryUsed(false);
    setTimeLeft(timerTotal);
    timerDeadlineRef.current = window.performance.now() + timerTotal * 1000;
    completedRef.current = false;
    setMessage("Puzzle reset. Find every required word.");
  };
  const recoverGameOver = (method: "coins" | "ad") => {
    if (recoveryUsed || !onRecoverGameOver(method)) return;
    setWrongSubmissions(0);
    setWrongRun(0);
    setRecoveryUsed(true);
    setRecoveryAdOpen(false);
    setMessage("Recovered. Your found words and earned coins are preserved. Keep connecting.");
  };
  // The meaning card shows the last word found, or any found word the player taps in the card.
  const [pickedWord, setPickedWord] = useState("");
  useEffect(() => { setPickedWord(""); }, [lastFound]);
  const meaningWord = pickedWord || lastFound;
  const curatedFoundEntry = meaningWord ? wordIndex.get(meaningWord) : undefined;
  const [fallbackMeanings, setFallbackMeanings] = useState<string[]>([]);
  const [meaningLoading, setMeaningLoading] = useState(false);
  useEffect(() => {
    let active = true;
    if (!meaningOpen || !meaningWord || curatedFoundEntry) {
      setFallbackMeanings([]);
      setMeaningLoading(false);
      return;
    }
    setMeaningLoading(true);
    getWordDefinitions(meaningWord).then((meanings) => {
      if (active) { setFallbackMeanings(meanings); setMeaningLoading(false); }
    }).catch(() => {
      if (active) { setFallbackMeanings([]); setMeaningLoading(false); }
    });
    return () => { active = false; };
  }, [meaningOpen, meaningWord, curatedFoundEntry]);
  useEffect(() => {
    if (!meaningOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setMeaningOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [meaningOpen]);
  const foundMeanings = curatedFoundEntry ? [curatedFoundEntry.definition] : fallbackMeanings;
  const foundEntry = meaningWord ? { spelling: curatedFoundEntry?.spelling ?? meaningWord, definition: foundMeanings[0] ?? (meaningLoading ? "Looking up the meaning…" : "Meaning not yet available in the offline dictionary."), meanings: foundMeanings, example: curatedFoundEntry?.example ?? "" } : undefined;
  const meaningChoices = [...game.foundRequired, ...game.foundBonus];

  return (
    <main className="app-shell arena-play" data-cosmetic={cosmetic} data-campaign-level={puzzle.campaignLevel ?? level} data-combo={comboCount} data-burst={lastFound ? (game.foundBonus.includes(lastFound) ? "bonus" : "word") : "none"} style={{ "--sun-x": (10 + ((Math.max(1, puzzle.campaignLevel ?? level) - 1) / 79) * 80) + "%", "--daylight-hue": (((Math.max(1, puzzle.campaignLevel ?? level) - 1) / 79) * 205) + "deg" } as CSSProperties}>
      <header className="topbar arena-topbar">
        <button className="back-home" onClick={leaveGame} aria-label="Back to home"><BackIcon /></button>
        <button className="arena-settings" onClick={() => setSettingsOpen(true)} aria-label="Settings" aria-haspopup="dialog"><GearIcon /></button>
        <h1 className="arena-title">{config.mode === "campaign" ? `LEVEL ${level}` : config.mode === "daily" ? "DAILY" : config.mode === "friend" ? "PASS & PLAY" : config.mode === "computer" ? "VS COMPUTER · " + (battleConfig ? COMPUTER_PROFILES[battleConfig.difficulty].label.toUpperCase() : "") : config.mode === "timer" ? "TIMER" : "WORD ADVENTURE"}</h1>
        <div className="arena-wallet"><div className="coin-pill" aria-label={`${coins} coins`}><CoinIcon /><span>{coins}</span></div><div className="credit-pill" aria-label={`${credits} credits`}><span aria-hidden="true">✦</span><b>{credits}</b></div></div>
      </header>
      <section className="game-layout" data-campaign-level={puzzle.campaignLevel} data-puzzle-id={puzzle.id} data-required-words={JSON.stringify(game.puzzle.requiredWords)} aria-label={config.mode + " " + game.puzzle.register.toUpperCase() + " " + game.puzzle.difficulty.toUpperCase()}>
        
        {battle && !opponentReady && <div className="battle-connection" role="status" aria-live="polite">
          <div className="battle-connection-card">
            <div className="battle-connection-avatar" aria-hidden="true"><span>CPU</span><i /></div>
            <span className="battle-eyebrow">GETTING READY</span>
            <strong>Preparing match</strong>
            <div className="battle-connection-track" aria-hidden="true"><i /></div>
          </div>
        </div>}
        <section className="progress-card" aria-label="Puzzle progress">
          <div className="progress-copy"><strong>{shownProgress.foundRequired.length}<i>/</i>{game.puzzle.requiredWords.length}</strong></div>
          <div className="progress-track"><span style={{ width: percent + "%" }} /></div>
          {friend && <div className="battle-score" aria-label={`${friend.players[0].name} ${friend.players[0].score} points, ${friend.players[1].name} ${friend.players[1].score} points`}><span>{friend.players[0].name} {friend.players[0].score}</span><span className="battle-turn" role="timer">{friend.phase === "finished" ? "FULL TIME" : friend.phase === "handoff" ? (linkConfig ? "WAITING FOR " : "PASS TO ") + friend.players[friend.active].name.toUpperCase() : friend.players[friend.active].name.toUpperCase() + " · " + friendSeconds + "s"}</span><span>{friend.players[1].name} {friend.players[1].score}</span></div>}
          {battle && <div className="battle-score" aria-label={`You ${game.score} points, computer ${battle.sides.computer.score} points`}><span>YOU {game.score}</span><span className={"battle-turn" + (battle.phase === "computer-turn" ? " computer" : "")} role="timer" aria-label={battle.phase === "finished" ? "Match over" : `${battle.phase === "computer-turn" ? "Computer" : "Your"} time left ${battleSeconds} seconds`}>{battle.phase === "finished" ? "FULL TIME" : !opponentReady ? "CONNECTING…" : (battle.phase === "computer-turn" ? "COMPUTER" : "YOUR TURN") + " · " + battleSeconds + "s"}</span><span>CPU {battle.sides.computer.score}</span></div>}
          {battle?.phase === "computer-turn" && <div className="battle-thinking" role="status"><i /><i /><i />Computer is thinking</div>}
        </section>
        <section className="word-panel crossword-panel">
          <div className="section-heading">{config.mode === "timer" && <span className={"timer-chip" + (timeLeft <= 10 ? " low" : "")} aria-label={`Time left ${formatTime(timeLeft)}`}>{formatTime(timeLeft)}</span>}<span className="board-count">{shownProgress.foundRequired.length}/{game.puzzle.requiredWords.length} words</span><button type="button" className="bonus-chip" onClick={() => setBonusOpen(true)} aria-label={"Show " + shownProgress.foundBonus.length + " bonus words found"} aria-haspopup="dialog" aria-expanded={bonusOpen}>Bonus {shownProgress.foundBonus.length}</button></div>
          <div className="crossword-stage" aria-label="Crossword answer board with horizontal and vertical words.">
            <div
              className="crossword-board"
              style={{
                gridTemplateColumns: `repeat(${boardColumns}, ${fittedCell})`,
                gridTemplateRows: `repeat(${boardRows}, ${fittedCell})`,
              }}
              data-grid-width={crossword?.width ?? 0}
              data-grid-height={crossword?.height ?? 0}
              data-crossword-ready={Boolean(crossword)}
              data-across-count={crossword?.placements.filter((placement) => placement.direction === "across").length ?? 0}
              data-down-count={crossword?.placements.filter((placement) => placement.direction === "down").length ?? 0}
              data-intersection-count={crossword?.cells.filter((cell) => cell.wordIds.length > 1).length ?? 0}
              data-board-placements={JSON.stringify(crossword?.placements ?? [])}
            >
              {crossword ? crossword.cells.map((cell) => {
                const revealed = cell.wordIds.some((word) => shownProgress.foundRequired.includes(word));
                return <div
                  className={"crossword-cell " + (revealed ? "revealed" : hintReveals[`${cell.x}-${cell.y}`] ? "hint-revealed" : "hidden-letter")}
                  key={cell.x + "-" + cell.y}
                  data-cell-x={cell.x}
                  data-cell-y={cell.y}
                  data-letter={cell.letter}
                  data-word-ids={cell.wordIds.join("|")}
                  aria-label={revealed || hintReveals[`${cell.x}-${cell.y}`] ? cell.letter : "Unrevealed letter tile"}
                  style={{ gridColumnStart: cell.x + 1, gridRowStart: cell.y + 1 }}
                >{revealed ? cell.letter : hintReveals[`${cell.x}-${cell.y}`] ?? <span aria-hidden="true">·</span>}</div>;
              }) : game.puzzle.requiredWords.flatMap((word, row) => [...word].map((letter, index) => {
                const revealed = shownProgress.foundRequired.includes(word);
                return <div
                  className={"crossword-cell " + (revealed ? "revealed" : hintReveals[`${index}-${row}`] ? "hint-revealed" : "hidden-letter")}
                  key={word + "-" + index}
                  data-word={word}
                  data-letter={letter}
                  data-cell-x={index}
                  data-cell-y={row}
                  aria-label={revealed || hintReveals[`${index}-${row}`] ? letter : "Unrevealed letter tile"}
                  style={{ gridColumnStart: index + 1, gridRowStart: row + 1 }}
                >{revealed ? letter : hintReveals[`${index}-${row}`] ?? <span aria-hidden="true">·</span>}</div>;
              }))}
            </div>
          </div>
          <div className="discovered-word-list" aria-label="Discovered required words">
            {shownProgress.foundRequired.map((word) => <span key={word}>{word}</span>)}
          </div>
          {config.mode === "daily" && <p className="mission-line"><strong>Mission: {missionFor(todayUtc()).text}</strong><span>{Math.min(game.foundBonus.length, missionFor(todayUtc()).target)}/{missionFor(todayUtc()).target} bonus words</span></p>}
          {shownProgress.foundBonus.length > 0 && <div className="bonus-row"><span>✦ BONUS WORDS</span>{shownProgress.foundBonus.map((word) => <b key={word}>{word}</b>)}</div>}
          <div className="answer-tools">
            <button type="button" className="answer-booster" onClick={() => {
              const nextWord = game.puzzle.requiredWords.find((word) => !game.foundRequired.includes(word));
              if (!nextWord || boosterCount < 1 || boardLocked) return;
              const available = [...game.tiles];
              const path = [...nextWord].map((letter) => { const index = available.findIndex((tile) => tile.letter === letter); return index < 0 ? null : available.splice(index, 1)[0].id; }).filter((id): id is string => id !== null);
              if (path.length !== nextWord.length || !onActivateBooster()) return;
              const revealed = submitTilePath(gameRef.current, path);
              if (revealed.result.status === "required") { setGame(revealed.state); onWordFound(nextWord); rewardAcceptedWord(nextWord, "required"); setLastFound(nextWord); setMessage("Booster revealed " + nextWord + "."); playSfx("found"); }
            }} disabled={boardLocked || boosterCount < 1 || !!friend || !!battle || game.completed} aria-label={`Automatic word reveal. ${boosterCount} available`}>
              <HintIcon /><span>Reveal word</span><b>{boosterCount}</b>
            </button>
          </div>
        </section>
        <section className="wheel-section">
          <div className="wheel-row">
            <div className="side-dock side-left" role="group" aria-label="Hint and shuffle">
              <button className="dock-btn dock-hint" onClick={revealHint} disabled={boardLocked || !!friend} aria-label="Hint"><HintIcon /><span className="dock-label">Hint</span></button>
              <button className="dock-btn dock-shuffle" onClick={shuffle} disabled={boardLocked || !!shufflePhase} aria-label="Shuffle letters"><ShuffleIcon /><span className="dock-label">Shuffle</span></button>
            </div>
          <div className={"wheel-wrap" + (shufflePhase ? ` is-shuffling ${shufflePhase}` : "")} ref={wheelRef}>
            <svg className="wheel-gutter" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="40" className="gutter-glow" /><circle cx="50" cy="50" r="40" className="gutter-track" /></svg>
            <div className="wheel-ring" aria-hidden="true" />
            <svg className="wheel-connect-path" viewBox="0 0 100 100" aria-hidden="true"><polyline points={[selectedPath, trailPoint].filter(Boolean).join(" ")} fill="none" stroke="#ffd477" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <div className="word-preview" aria-live="polite"><strong>{currentWord || lastFound || " "}</strong></div>
            {game.tiles.map((tile, index) => {
              const pos = wheelPositions[index];
              const active = selected.includes(tile.id);
              const computerActive = battle?.phase === "computer-turn" && computerPath.includes(tile.id);
              return <button className={"letter-tile " + (active ? "active " : "") + (computerActive ? "computer-tracing " : "") + (lastFound && lastFound.includes(tile.letter) ? "word-flight " : "")} style={{ left: pos.left, top: pos.top, "--flight-delay": (index * 42) + "ms" } as CSSProperties} key={tile.id} data-tile-id={tile.id} aria-label={"Letter " + tile.letter}
                onClick={(event) => {
                  if (event.detail !== 0 || boardLocked) return;
                  const next = [...pathRef.current, tile.id];
                  pathRef.current = next;
                  setSelected(next);
                  setMessage("Selected " + next.length + " letters. Press submit when ready.");
                }}>{tile.letter}</button>;
            })}
          </div>
            <div className="side-dock side-right" role="group" aria-label="Meaning and restart">
              <button className="dock-btn dock-meaning" onClick={() => { if (meaningOpen) setMeaningOpen(false); else if (consumeActionCredit("meaning")) setMeaningOpen(true); }} disabled={!foundEntry} aria-label="Show word meaning" aria-expanded={meaningOpen}><DefinitionIcon /><span className="dock-label">Meaning</span></button>
              <button className="dock-btn dock-reset" onClick={reset} disabled={!!battle || !!friend} aria-label="Restart puzzle"><RestartIcon /><span className="dock-label">Restart</span></button>
            </div>
          </div>
          <div className={"feedback " + (game.completed ? "success" : "")} role="status">{message}</div>
          {bonusOpen && createPortal(
            <div className="meaning-overlay" role="presentation" onClick={() => setBonusOpen(false)}>
              <section className="meaning-card bonus-list-card" role="dialog" aria-modal="true" aria-label="Bonus words found" onClick={(event) => event.stopPropagation()}>
                <button type="button" className="meaning-close" aria-label="Close bonus words" onClick={() => setBonusOpen(false)}>×</button>
                <strong className="meaning-word">BONUS WORDS</strong>
                <p className="bonus-list-summary">{shownProgress.foundBonus.length} unique bonus {shownProgress.foundBonus.length === 1 ? "word" : "words"} found this game</p>
                {shownProgress.foundBonus.length ? <ul className="bonus-found-list">{shownProgress.foundBonus.map((word) => <li key={word}><span>✦</span>{word}</li>)}</ul> : <p className="bonus-list-empty">No bonus words discovered yet. Find extra words using the wheel.</p>}
              </section>
            </div>,
            document.body,
          )}
          {foundEntry && meaningOpen && createPortal(
            <div className="meaning-overlay" role="presentation" onClick={() => setMeaningOpen(false)}>
              <div className="meaning-card" role="dialog" aria-modal="true" aria-label={"Meaning of " + foundEntry.spelling} onClick={(event) => event.stopPropagation()}>
                <button type="button" className="meaning-close" aria-label="Close meaning" onClick={() => setMeaningOpen(false)}>×</button>
                <strong className="meaning-word">{foundEntry.spelling}</strong>
                <div className="meaning-body">
                  {(foundEntry.meanings.length ? foundEntry.meanings : [foundEntry.definition]).map((meaning, index, all) => <p key={index}>{all.length > 1 ? `${index + 1}. ` : ""}{meaning}</p>)}
                </div>
                {foundEntry.example && <small className="meaning-example">{foundEntry.example}</small>}
                {meaningChoices.length > 1 && <div className="meaning-choices" role="group" aria-label="Words found this round">
                  {meaningChoices.map((word) => <button type="button" key={word} className={"meaning-choice" + (word === meaningWord ? " active" : "")} aria-pressed={word === meaningWord} onClick={() => setPickedWord(word)}>{word}</button>)}
                </div>}
              </div>
            </div>,
            document.body,
          )}
        </section>
        {game.completed && !battle && <Confetti />}
        {timerLost && <div role="alertdialog" aria-modal="true" aria-label="Time expired" className="computer-result"><strong>TIME'S UP</strong><span>The timer has ended. Replay this level to try again.</span><button onClick={reset}>TRY AGAIN</button><button onClick={onHome}>BACK TO LEVELS</button></div>}
        {campaignGameOver && <div role="alertdialog" aria-modal="true" aria-label="Game over" className="computer-result"><strong>GAME OVER</strong><span>You've used all {mistakeLimit} mistakes for {levelSpec(level).planet}. Your found words and earned coins are saved.</span>{!recoveryUsed ? <><button disabled={coins < ECONOMY_RULES.gameOverRecoveryCost} onClick={() => recoverGameOver("coins")}>RECOVER · {ECONOMY_RULES.gameOverRecoveryCost} COINS</button><button onClick={() => setRecoveryAdOpen(true)}>WATCH REWARD AD</button></> : <span>You've already used your recovery for this run.</span>}<button onClick={reset}>REPLAY LEVEL</button><button onClick={onHome}>BACK TO LEVELS</button></div>}
        {recoveryAdOpen && <HouseRecoveryAd onCancel={() => setRecoveryAdOpen(false)} onComplete={() => recoverGameOver("ad")} />}
        {linkLost && friend?.phase !== "finished" && <div className="friend-handoff" role="alertdialog" aria-modal="true" aria-label="Connection lost"><div className="friend-handoff-card"><span className="battle-eyebrow">CONNECTION LOST</span><strong>Your friend disconnected</strong><p>Your latest confirmed match state is saved on this device. Friend Link uses a temporary direct connection; if it expires after a longer interruption, return to the invitation and reconnect while the host is online.</p><button type="button" onClick={() => window.location.reload()}>RECONNECT</button><button type="button" onClick={goHome}>END GAME</button></div></div>}
        {friend?.phase === "handoff" && !linkConfig && <PassDeviceOverlay name={friend.players[friend.active].name} nextName={friend.players[friend.active === 0 ? 1 : 0].name} onReady={() => { const current = friendRef.current; if (current) commitFriend(beginFriendTurn(current)); setMessage(friendRef.current?.players[friendRef.current.active].name + ", your turn. Connect letters to build a word."); }} />}
        {friend?.phase === "finished" && friend.outcome !== undefined && <MatchResult
          headline={friend.outcome === "draw" ? "DRAW" : friend.players[friend.outcome].name.toUpperCase() + " WINS"}
          tone={friend.outcome === "draw" ? "draw" : "win"}
          requiredTotal={game.puzzle.requiredWords.length}
          sides={friend.players.map((player) => ({ label: player.name.toUpperCase(), words: [...player.foundRequired, ...player.foundBonus], score: player.score, requiredFound: player.foundRequired.length })) as [{ label: string; words: string[]; score: number; requiredFound: number }, { label: string; words: string[]; score: number; requiredFound: number }]}
          rematchLabel={linkConfig ? (linkConfig.role === 1 && rematchRequested ? "REQUEST SENT" : "REMATCH") : friend.outcome === "draw" ? "PLAY AGAIN" : "REMATCH"}
          homeLabel={linkConfig ? "END GAME" : "BACK TO HOME"}
          onRematch={linkConfig ? () => {
            if (linkConfig.role === 0) onRematch();
            else if (!rematchRequested) {
              if (!linkConfig.link.send({ t: "rematch-request" })) setMessage("Could not request a rematch. Check the connection.");
              else setRematchRequested(true);
            }
          } : onRematch}
          onHome={goHome}
        />}
        {battle?.phase === "finished" && battle.outcome && <BattleResult
          outcome={battle.outcome}
          requiredTotal={game.puzzle.requiredWords.length}
          player={{ label: "YOU", words: [...battle.sides.player.foundRequired, ...battle.sides.player.foundBonus], score: battle.sides.player.score, requiredFound: battle.sides.player.foundRequired.length }}
          computer={{ label: "COMPUTER · " + COMPUTER_PROFILES[battleConfig?.difficulty ?? "medium"].label.toUpperCase(), words: [...battle.sides.computer.foundRequired, ...battle.sides.computer.foundBonus], score: battle.sides.computer.score, requiredFound: battle.sides.computer.foundRequired.length }}
          onRematch={onRematch}
          onHome={onHome}
        />}
        {game.completed && !battle && (() => {
          const baseScore = game.puzzle.requiredWords.reduce((sum, word) => sum + word.length * 10, 0);
          const missionComplete = config.mode === "daily" && missionDone(missionFor(todayUtc()), progressFrom(game.foundBonus));
          const starsEarned = config.mode === "daily"
            ? Math.min(3, Math.max(1, rateLevelPerformance(game.score, baseScore))) as 1 | 2 | 3
            : calculateRequiredPerformance(game.puzzle.requiredWords.length, game.foundRequired.length, wrongSubmissions).stars;
          const victoryEyebrow = config.mode === "daily" ? "DAILY CHALLENGE COMPLETE" : config.mode === "timer" ? "TIMER LEVEL COMPLETE" : `LEVEL ${String(level).padStart(2, "0")} COMPLETE`;
          const continueLabel = config.mode === "daily" ? "COLLECT REWARDS" : "CONTINUE";
          const continueGame = () => {
            if (config.mode === "timer") onTimerComplete(timeLeft, game.score, baseScore, economyCoinsEarned, game.foundRequired.length, game.puzzle.requiredWords.length, wrongSubmissions);
            else if (config.mode === "daily") onDailyComplete(game.score, missionComplete, economyCoinsEarned);
            else onLevelComplete(game.score, baseScore, economyCoinsEarned, game.foundRequired.length, game.puzzle.requiredWords.length, wrongSubmissions);
          };
          return <VictoryScreen
            kicker={victoryEyebrow}
            stars={starsEarned}
            ratingLabel={config.mode === "daily" ? "RUN RATING" : "LEVEL RATING"}
            coins={displayCoins}
            points={game.score}
            bonusCount={game.foundBonus.length}
            requiredFound={game.foundRequired.length}
            requiredTotal={game.puzzle.requiredWords.length}
            primaryLabel={continueLabel}
            onPrimary={continueGame}
            zeroStarUnlock={starsEarned === 0 && (config.mode === "campaign" || config.mode === "timer") ? { cost: ECONOMY_RULES.zeroStarProgressionCost, affordable: coins >= ECONOMY_RULES.zeroStarProgressionCost, onUnlock: () => onZeroStarUnlock(game.score, baseScore), onWatchAd: () => setUnlockAdOpen(true) } : undefined}
          />;
        })()}
      </section>
      {pendingCreditAction && <div className="home-modal-backdrop credit-needed-backdrop" role="presentation" onClick={() => setPendingCreditAction(null)}><section className="home-modal credit-needed-card" role="dialog" aria-modal="true" aria-labelledby="credit-needed-title" onClick={(event) => event.stopPropagation()}><button type="button" className="modal-close" aria-label="Close" onClick={() => setPendingCreditAction(null)}>×</button><span className="credit-needed-icon" aria-hidden="true">✦</span><span className="credit-needed-kicker">ACTION LOCKED</span><h2 id="credit-needed-title">You need 1 credit</h2><p>You’ve used the free {pendingCreditAction} action for this game. Choose how you want to continue.</p><button type="button" className="credit-choice credit-choice-ad" onClick={() => setCreditAdOpen(true)}><span className="credit-choice-icon">▶</span><span><b>Watch an ad</b><small>Get one free use without spending credits</small></span><span className="credit-choice-arrow">›</span></button><button type="button" className="credit-choice credit-choice-store" onClick={() => { setPendingCreditAction(null); onOpenStore(); }}><span className="credit-choice-icon">✦</span><span><b>Go to Store</b><small>Buy credits with coins or check available offers</small></span><span className="credit-choice-arrow">›</span></button><button type="button" className="credit-choice-cancel" onClick={() => setPendingCreditAction(null)}>CANCEL</button></section></div>}
      {unlockAdOpen && <HouseRecoveryAd onComplete={() => { setUnlockAdOpen(false); onRewardedUnlock(); }} onCancel={() => setUnlockAdOpen(false)} />}
      {creditAdOpen && pendingCreditAction && <HouseRecoveryAd onComplete={() => {
        const action = pendingCreditAction;
        setCreditAdOpen(false); setPendingCreditAction(null);
        if (action === "hint") performHint();
        else if (action === "shuffle") performShuffle();
        else setMeaningOpen(true);
      }} onCancel={() => { setCreditAdOpen(false); setPendingCreditAction(null); }} />}
      {settingsOpen && <div className="home-modal-backdrop arena-settings-backdrop" role="presentation" onClick={() => setSettingsOpen(false)}>
        <section className="home-modal" role="dialog" aria-modal="true" aria-labelledby="arena-settings-title" onClick={(event) => event.stopPropagation()}>
          <button className="modal-close" onClick={() => setSettingsOpen(false)} aria-label="Close">×</button>
          <span className="modal-spark">✦</span>
          <h2 id="arena-settings-title">Game settings</h2>
          <div className="setting-line"><span><b>Sound effects</b><small>Tones for connecting, finding words and completing puzzles.</small></span><SoundToggle /></div>
          <div className="setting-line about-developer"><span><b>About the developer</b><small>Word Connect Letter Puzzle · Developed by BLISS INNOVATION · felixbliss1@gmail.com</small></span></div>
          <div className="setting-line rate-app"><span><b>Rate this app</b><small>Play Store rating will be available with the Android release.</small></span><span className="setting-status">COMING SOON</span></div>
          {linkConfig && <FriendSafetyControls peerId={linkConfig.link.remotePeerId} />}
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

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const welcomeCuePlayed = useRef(false);
  // Keep sound-effect audio unlocking alive across the splash-to-home transition.
  useEffect(() => {
    // Android WebView must not create/resume AudioContext during app startup.
    // Unlock audio only after an actual user gesture; this keeps audio optional
    // and prevents WebView audio initialization from blocking the home screen.
    const playWelcomeAndHomeAudio = () => {
      if (!sfxEnabled()) return;
      const audio = sharedContext();
      if (!audio) return;
      void audio.resume().then(() => {
        if (sfxEnabled() && !welcomeCuePlayed.current) {
          welcomeCuePlayed.current = true;
          playSfx("start");
        }
      }).catch(() => undefined);
    };
    window.addEventListener("pointerdown", playWelcomeAndHomeAudio, { once: true });
    window.addEventListener("keydown", playWelcomeAndHomeAudio, { once: true });
    return () => {
      window.removeEventListener("pointerdown", playWelcomeAndHomeAudio);
      window.removeEventListener("keydown", playWelcomeAndHomeAudio);
    };
  }, [showSplash]);
  const [friendPeerId, setFriendPeerId] = useState<string | null>(() => new URLSearchParams(window.location.search).get("friend"));
  const [friendEntryName, setFriendEntryName] = useState<string>(() => new URLSearchParams(window.location.search).get("entry") ?? "");
  // Capacitor forwards Android intent-filter URLs through appUrlOpen. Parse
  // the invitation before routing so custom-scheme and HTTPS links share one path.
  useEffect(() => {
    let disposed = false;
    const handleInvitationUrl = (url: string) => {
      const invitation = parseFriendInvitation(url);
      if (!invitation) return;
      setFriendPeerId(invitation.peerId);
      setFriendEntryName(invitation.entryName);
      setConfig(null);
      setShowSplash(false);
    };
    const pending = CapacitorApp.addListener("appUrlOpen", ({ url }) => handleInvitationUrl(url));
    return () => {
      disposed = true;
      void pending.then((handle) => { if (!disposed) void handle.remove(); else void handle.remove(); });
    };
  }, []);
  const [save, setSave] = useState<SaveData>(loadSave);
  const [economy, setEconomy] = useState<EconomyState>(() => beginEconomySession(loadEconomy(), "home-" + Date.now()));
  const [showHouseInterstitial, setShowHouseInterstitial] = useState(false);
  const [openStoreOnHome, setOpenStoreOnHome] = useState(false);
  const completionInProgressRef = useRef(false);
  useEffect(() => { if (openStoreOnHome) setOpenStoreOnHome(false); }, [openStoreOnHome]);
  const recordHouseAdRound = async () => {
    try {
      const key = "word-connect-house-ad-state-v1";
      const previous = JSON.parse(localStorage.getItem(key) ?? "{}") as { completed?: number; lastShownAt?: number };
      const completed = Math.max(0, Number(previous.completed) || 0) + 1;
      const lastShownAt = Math.max(0, Number(previous.lastShownAt) || 0);
      const now = Date.now();
      const eligible = completed >= AD_POLICY.interstitialEveryCompletedRounds && now >= lastShownAt && now - lastShownAt >= AD_POLICY.interstitialCooldownMs;
      if (!eligible) { localStorage.setItem(key, JSON.stringify({ completed, lastShownAt })); return; }
      // Request the interstitial at the completed-round transition, not after the
      // player has returned home. If Unity has no fill, retry after the next round.
      const shown = await showUnityInterstitial().catch(() => false);
      localStorage.setItem(key, JSON.stringify({ completed: shown ? 0 : AD_POLICY.interstitialEveryCompletedRounds - 1, lastShownAt: shown ? Date.now() : lastShownAt }));
    } catch { /* Ads must never block game completion when storage is unavailable. */ }
  };
  const [config, setConfig] = useState<GameConfig | null>(null);
  const [launchRecovery] = useState(() => {
    try { return readInterruptedGame<CampaignRecoveryPayload>(window.localStorage); }
    catch { return null; }
  });
  const recoveryLaunched = useRef(false);
  useEffect(() => {
    if (recoveryLaunched.current || showSplash || config || !launchRecovery || !launchRecovery.payload || !launchRecovery.payload.game || launchRecovery.payload.game.completed) return;
    if (!["campaign", "daily", "timer", "computer"].includes(launchRecovery.mode)) return;
    if (launchRecovery.mode === "daily" && launchRecovery.payload.dailyDate !== todayUtc()) {
      clearInterruptedGame(window.localStorage);
      return;
    }
    if (launchRecovery.mode === "computer") {
      if (!launchRecovery.payload.battle || !launchRecovery.payload.battleConfig) {
        clearInterruptedGame(window.localStorage);
        return;
      }
      recoveryLaunched.current = true;
      setConfig({ mode: "computer", level: launchRecovery.level, battle: launchRecovery.payload.battleConfig });
      return;
    }
    if (launchRecovery.mode !== "campaign" && launchRecovery.mode !== "daily" && launchRecovery.mode !== "timer") return;
    recoveryLaunched.current = true;
    setConfig({ mode: launchRecovery.mode, level: launchRecovery.level });
  }, [showSplash, config, launchRecovery]);
  const [returnToLevels, setReturnToLevels] = useState(false);
  const [returnToLevelsMode, setReturnToLevelsMode] = useState<"campaign" | "timer">("campaign");
  const [timerRemaining, setTimerRemaining] = useState<number | undefined>(undefined);
  const [rematchCount, setRematchCount] = useState(0);
  // Friend rematches get a fresh puzzle; if generation fails, the same match settings replay with the current puzzle.
  const rematch = () => {
    let nextConfig = config;
    if (config?.mode === "link" && config.link) {
      try {
        const puzzle = friendPuzzle(config.link.requiredCount, config.link.puzzle.campaignLevel);
        if (!config.link.link.send({ t: "rematch", puzzle })) return;
        nextConfig = { ...config, link: { ...config.link, puzzle, initialMatch: undefined } };
      } catch {
        return;
      }
    } else if (config?.mode === "friend" && config.friend) {
      try {
        nextConfig = { ...config, friend: { ...config.friend, puzzle: friendPuzzle(config.friend.requiredCount, config.friend.puzzle?.campaignLevel) } };
      } catch {
        nextConfig = config;
      }
    }
    setConfig(nextConfig);
    setRematchCount((count) => count + 1);
  };
  const applyRemoteRematch = (puzzle: PuzzleDefinition) => {
    if (config?.mode !== "link" || !config.link) return;
    setConfig({ ...config, link: { ...config.link, puzzle, initialMatch: undefined } });
    setRematchCount((count) => count + 1);
  };
  const startGame = (next: GameConfig) => {
    if (next.mode === "link") {
      setFriendPeerId(null);
      setFriendEntryName("");
    }
    setReturnToLevels(false);
    setReturnToLevelsMode("campaign");
    setTimerRemaining(undefined);
    completionInProgressRef.current = false;
    setConfig(next);
  };
  const completeTimer = async (_remainingSeconds: number, score: number, baseScore: number, earnedCoins: number, found: number, required: number, mistakes: number) => {
    if (completionInProgressRef.current) return;
    completionInProgressRef.current = true;
    try {
      const playedLevel = config?.level ?? save.campaignLevel;
      const replay = save.levelStars[String(playedLevel)] !== undefined;
      const performance = calculateRequiredPerformance(required, found, mistakes);
      let nextEconomy = recordLevelStars(economy, String(playedLevel), performance.stars);
      nextEconomy = awardReplayCoins(nextEconomy, earnedCoins, replay);
      const next = { ...recordLevelCompletion(save, "campaign", score, 1, playedLevel, baseScore, performance.stars), winRun: save.winRun + 1 };
      // Commit both parts of the completed round before any optional ad request.
      persistSave(next);
      persistEconomy(nextEconomy);
      setSave(next);
      setEconomy(nextEconomy);
      setTimerRemaining(undefined);
      await recordHouseAdRound();
      if (performance.stars === 0) {
        setReturnToLevels(true);
        setReturnToLevelsMode("timer");
        setConfig(null);
      } else if (playedLevel < 80) {
        setConfig({ mode: "timer", level: playedLevel + 1 });
      } else {
        setReturnToLevels(true);
        setReturnToLevelsMode("timer");
        setConfig(null);
      }
    } finally {
      completionInProgressRef.current = false;
    }
  };
  const unlockZeroStarLevel = (score: number, baseScore: number) => {
    if (config?.mode !== "campaign" && config?.mode !== "timer") return;
    const payment = payZeroStarProgression(economy);
    if (!payment.ok) return;
    const playedLevel = config.level ?? save.campaignLevel;
    setEconomy(payment.state);
    const recorded = recordLevelCompletion(save, "campaign", score, 1, playedLevel, baseScore, 0);
    const next = { ...recorded, campaignLevel: campaignLevelAfterZeroStarUnlock(save, playedLevel) };
    persistSave(next);
    setSave(next);
    setTimerRemaining(undefined);
    if (playedLevel < 80) setConfig({ mode: config.mode, level: playedLevel + 1 });
    else {
      setReturnToLevels(true);
      setReturnToLevelsMode(config.mode);
      setConfig(null);
    }
  };
  const unlockZeroStarLevelWithAd = () => {
    if (config?.mode !== "campaign" && config?.mode !== "timer") return;
    const playedLevel = config.level ?? save.campaignLevel;
    const recorded = recordLevelCompletion(save, "campaign", 0, 1, playedLevel, 1, 0);
    const next = { ...recorded, campaignLevel: campaignLevelAfterZeroStarUnlock(save, playedLevel) };
    persistSave(next);
    setSave(next);
    setTimerRemaining(undefined);
    if (playedLevel < 80) setConfig({ mode: config.mode, level: playedLevel + 1 });
    else { setReturnToLevels(true); setReturnToLevelsMode(config.mode); setConfig(null); }
  };
  const completeDaily = async (score: number, missionComplete: boolean, _earnedCoins: number) => {
    if (completionInProgressRef.current) return;
    completionInProgressRef.current = true;
    try {
      const today = todayUtc();
      let nextEconomy = claimDailyChallenge(economy, today).state;
      const result = recordDailyCompletion(save, score, today, missionComplete);
      const dailyStarsEarned = Math.max(0, result.save.stars - save.stars);
      nextEconomy = { ...nextEconomy, unclaimedStars: nextEconomy.unclaimedStars + dailyStarsEarned };
      result.save = { ...result.save, winRun: save.winRun + 1 };
      // Persist completion and wallet before displaying an interstitial.
      persistSave(result.save);
      persistEconomy(nextEconomy);
      setSave(result.save);
      setEconomy(nextEconomy);
      if ((result.awarded && result.bonus > 0) || result.missionAwarded) playSfx("bonus");
      setConfig(null);
      await recordHouseAdRound();
    } finally {
      completionInProgressRef.current = false;
    }
  };
  const completeLevel = async (score: number, baseScore: number, earnedCoins: number, found: number, required: number, mistakes: number) => {
    if (completionInProgressRef.current) return;
    completionInProgressRef.current = true;
    try {
      if (config?.mode === "computer") {
        setConfig(null);
        await recordHouseAdRound();
        return;
      }
      // Local and online friend matches do not advance campaign progression or
      // contribute to the interstitial counter.
      if (config?.mode === "friend" || config?.mode === "link") {
        setConfig(null);
        return;
      }
      const playedLevel = config?.level ?? save.campaignLevel;
      const replay = save.levelStars[String(playedLevel)] !== undefined;
      const performance = calculateRequiredPerformance(required, found, mistakes);
      let nextEconomy = recordLevelStars(economy, String(playedLevel), performance.stars);
      nextEconomy = awardReplayCoins(nextEconomy, earnedCoins, replay);
      const next = { ...recordLevelCompletion(save, "campaign", score, 1, playedLevel, baseScore, performance.stars), winRun: save.winRun + 1 };
      // Commit progression and rewards exactly once before an optional ad.
      persistSave(next);
      persistEconomy(nextEconomy);
      setSave(next);
      setEconomy(nextEconomy);
      // Save before the ad, but do not start the next timed puzzle behind it.
      await recordHouseAdRound();
      // A zero-star result is recorded, but does not unlock the next campaign level.
      if (performance.stars === 0) {
        setReturnToLevels(true);
        setReturnToLevelsMode("campaign");
        setConfig(null);
      } else if (config?.mode === "campaign" && playedLevel < 80) {
        setConfig({ mode: "campaign", level: playedLevel + 1 });
      } else {
        setReturnToLevels(true);
        setReturnToLevelsMode("campaign");
        setConfig(null);
      }
    } finally {
      completionInProgressRef.current = false;
    }
  };
  useEffect(() => {
    const persistCurrentProgress = () => { persistSave(save); persistEconomy(economy); };
    const handleVisibility = () => { if (document.visibilityState === "hidden") persistCurrentProgress(); };
    document.addEventListener("visibilitychange", handleVisibility);
    const listener = CapacitorApp.addListener("appStateChange", ({ isActive }) => { if (!isActive) persistCurrentProgress(); });
    window.addEventListener("pagehide", persistCurrentProgress);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", persistCurrentProgress);
      void listener.then((handle) => handle.remove());
    };
  }, [save, economy]);
  useEffect(() => { persistSave(save); }, [save]);
  useEffect(() => { persistEconomy(economy); }, [economy]);
  // Badges unlock automatically during play. Newly earned ones show a short banner.
  const [badgeToast, setBadgeToast] = useState<string | null>(null);
  useEffect(() => {
    const next = unlockBadges(save);
    if (next === save) return;
    const fresh = BADGES.filter((badge) => next.badges.includes(badge.id) && !save.badges.includes(badge.id));
    setBadgeToast(fresh.map((badge) => `${badge.title} (+${badge.creditReward} credit${badge.creditReward === 1 ? "" : "s"})`).join(", "));
    setSave(next);
  }, [save]);
  useEffect(() => {
    if (!badgeToast) return;
    const timer = window.setTimeout(() => setBadgeToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [badgeToast]);
  const toastEl = badgeToast ? <div className="badge-toast" role="status">Badge unlocked · {badgeToast}</div> : null;
  const badgeStatus = BADGES.map((badge) => ({ id: badge.id, title: badge.title, description: badge.description, creditReward: badge.creditReward, earned: save.badges.includes(badge.id) }));
  const foundWords: FoundWordEntry[] = save.foundWords.map((word) => {
    const entry = wordIndex.get(word);
    const meanings = entry ? [entry.definition] : [];
    return { spelling: entry?.spelling ?? word, definition: meanings[0] ?? "Loading the offline dictionary meaning…", meanings, example: entry?.example ?? "" };
  });
  if (showSplash) return <ConnectSplash onComplete={() => setShowSplash(false)} />;
  if (!config) return <>{toastEl}<HomeScreen openStoreOnMount={openStoreOnHome} showHouseInterstitial={showHouseInterstitial} onDismissHouseInterstitial={() => setShowHouseInterstitial(false)} rewardedAdsAvailable={(economy.coinAdWeekKey === utcWeekKey() ? economy.coinAdsThisWeek : 0) < ECONOMY_RULES.coinAdWeeklyLimit} onClaimRewardedAd={() => { const receipt = "house-" + Date.now() + "-" + Math.random().toString(36).slice(2); setEconomy((current) => { const result = claimCoinAdReward(current, receipt, utcWeekKey(), true); return result.ok ? result.state : current; }); }} initialPeerId={friendPeerId} initialEntryName={friendEntryName} completedDaily={save.completedDaily} credits={save.credits} badges={badgeStatus} missionCompleted={save.missionDates.includes(todayUtc())} foundWords={foundWords} onPlay={startGame} level={save.campaignLevel} stars={economy.unclaimedStars} starsByLevel={save.levelStars} streak={currentStreak(save, new Date().toISOString().slice(0, 10))} dailyCompleted={save.completedDaily.includes(new Date().toISOString().slice(0, 10))} openLevelsOnMount={returnToLevels} initialLevelMode={returnToLevelsMode} economy={economy}
    onBuyStar={() => { const result = claimStarCredit(economy); if (result.ok) { setEconomy(result.state); setSave((current) => changeCredits(current, 1)); } return result; }}
    onBuyCredits={(count) => { const result = buyCredits(economy, count); if (result.ok) { setEconomy(result.state); setSave((current) => changeCredits(current, count)); } return result; }}
    onBuyBooster={() => { const result = buyBooster(economy, "automatic-required-answer"); if (result.ok) setEconomy(result.state); return result; }}
    onBuyCosmetic={(id) => { const result = buyCosmetic(economy, id); if (result.ok) setEconomy(result.state); return result; }}
    onEquipCosmetic={(id) => setEconomy((current) => equipCosmetic(current, id))}
    onClaimDailyLogin={() => { const result = claimDailyLogin(economy, todayUtc()); if (result.ok) setEconomy(result.state); return result; }}
  /></>;
  const activeLevel = config.mode === "campaign" || config.mode === "timer" ? (config.level ?? save.campaignLevel) : 1;
  return <>{toastEl}{config.mode === "link" && config.link && <FriendAudioCall link={config.link.link} />}<GameScreen key={config.mode + "-" + activeLevel + "-" + rematchCount} isReplay={(config.mode === "campaign" || config.mode === "timer") && save.levelStars[String(activeLevel)] !== undefined} onRematch={rematch} onRemoteRematch={applyRemoteRematch} config={config} level={activeLevel} initialTimerSeconds={config.mode === "timer" ? timerRemaining : undefined} onTimerComplete={completeTimer} credits={save.credits} onCredits={(delta) => setSave((current) => changeCredits(current, delta))} onAbandon={() => setSave((current) => ({ ...current, winRun: 0 }))} onOpenStore={() => { setOpenStoreOnHome(true); setConfig(null); }} onHome={() => { const returnToMap = config.mode === "campaign" || config.mode === "timer"; setReturnToLevels(returnToMap); if (returnToMap) setReturnToLevelsMode(config.mode as "campaign" | "timer"); setConfig(null); }} onLevelComplete={completeLevel} onDailyComplete={completeDaily} onWordFound={(word) => setSave((current) => recordFoundWords(current, [word]))}
    claimedRewardIds={economy.claimedRewardIds}
    onEconomyWord={(kind, rewardId) => setEconomy((current) => awardWordCoinsOnce(current, rewardId, kind))}
    onZeroStarUnlock={unlockZeroStarLevel}
    onRewardedUnlock={unlockZeroStarLevelWithAd}
    onRecoverGameOver={(method) => { if (method === "ad") return true; const payment = payGameOverRecovery(economy); if (!payment.ok) return false; setEconomy(payment.state); return true; }}
    coins={economy.coins}
    boosterCount={economy.boosterInventory["automatic-required-answer"] ?? 0}
    onActivateBooster={() => { const result = activateBooster(economy, "automatic-required-answer"); if (result.ok) setEconomy(result.state); return result.ok; }}
    cosmetic={economy.equippedCosmetic}
   /></>;
}

function GearIcon() {
  return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3.2" /><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 3.5h-4l-.4 2.6a7.6 7.6 0 0 0-2.6 1.5l-2.4-1-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.6h4l.4-2.6a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4z" /></svg>;
}
