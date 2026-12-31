import { memo } from "react";

export type VictoryScreenProps = {
  kicker: string;
  /** 0 to 3 stars earned. The copy and the lit stars follow this rating. */
  stars: 0 | 1 | 2 | 3;
  ratingLabel: string;
  /** Coins shown in the stats row (already animated by the caller). */
  coins: number;
  points: number;
  bonusCount: number;
  requiredFound: number;
  requiredTotal: number;
  primaryLabel: string;
  onPrimary: () => void;
  zeroStarUnlock?: { cost: number; affordable: boolean; onUnlock: () => void; onWatchAd: () => void };
};

const COPY: Record<0 | 1 | 2 | 3, { title: string; note: string }> = {
  3: { title: "Congratulations!", note: "Every word found, plus bonus words" },
  2: { title: "Good job!", note: "Every required word found" },
  1: { title: "Well done!", note: "Level complete" },
  0: { title: "Keep Going!", note: "Level complete. Fewer mistakes earn more stars." },
};

const STAR_PATH = "M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.1l-5.7 3.2 1.2-6.4-4.7-4.4 6.4-.8L12 2.8Z";

/**
 * Full-screen victory moment. The confetti burst is rendered by the game screen
 * and sits above this scrim; this component only draws the scrim, trophy, stars,
 * stats and the continue action.
 */
export const VictoryScreen = memo(function VictoryScreen({
  kicker,
  stars,
  ratingLabel,
  coins,
  points,
  bonusCount,
  requiredFound,
  requiredTotal,
  primaryLabel,
  onPrimary,
  zeroStarUnlock,
}: VictoryScreenProps) {
  const copy = COPY[stars];
  return (
    <div className="victory" role="dialog" aria-modal="true" aria-labelledby="victory-title">
      <div className="victory-coin-cascade" aria-hidden="true" data-testid="victory-coin-cascade">
        {Array.from({ length: 14 }, (_, index) => (
          <span
            key={index}
            className="victory-cascade-coin"
            style={{ left: (5 + index * 6.9) + "%", animationDelay: (index * 55) + "ms" }}
          />
        ))}
      </div>
      <div className="victory-backdrop" aria-hidden="true" />
      <div className="victory-rays" aria-hidden="true" />
      <div className="victory-body">
        <span className="victory-kicker">{kicker}</span>
        <Trophy />
        <h2 id="victory-title" className="victory-title">{copy.title}</h2>
        <p className="victory-note">{copy.note}</p>
        <div className="victory-stars" role="img" aria-label={`${stars} of 3 stars. ${ratingLabel}`}>
          {[1, 2, 3].map((index) => (
            <svg key={index} className={"victory-star" + (index <= stars ? " lit" : "")} viewBox="0 0 24 24" aria-hidden="true" style={{ animationDelay: `${0.45 + index * 0.14}s` }}>
              <path d={STAR_PATH} />
            </svg>
          ))}
        </div>
        <div className="victory-stats">
          <div><strong><span className="victory-coin" aria-hidden="true" />{coins}</strong><small>COINS</small></div>
          <div><strong>{points}</strong><small>POINTS</small></div>
          <div><strong>{bonusCount}</strong><small>BONUS</small></div>
        </div>
        <p className="victory-progress">{requiredFound}/{requiredTotal} required words</p>
        {stars === 0 && zeroStarUnlock && <div className="victory-unlock">
          <p>Unlock the next level for <strong>{zeroStarUnlock.cost} coins</strong>.</p>
          <button className="victory-primary" disabled={!zeroStarUnlock.affordable} onClick={zeroStarUnlock.onUnlock}>
            {zeroStarUnlock.affordable ? "UNLOCK WITH COINS" : "NOT ENOUGH COINS"}
          </button>
          <button className="victory-primary" onClick={zeroStarUnlock.onWatchAd}>WATCH AD TO UNLOCK NEXT</button>
        </div>}
        <button className="victory-primary" onClick={onPrimary}>{primaryLabel}</button>
      </div>
    </div>
  );
});

const CUP = "M46 42H154V90C154 132 130 152 100 152C70 152 46 132 46 90Z";

function Trophy() {
  return (
    <svg className="victory-trophy" viewBox="0 0 200 222" role="img" aria-label="Golden trophy with a jewel band" focusable="false">
      <defs>
        <linearGradient id="trophyBody" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff6c4" />
          <stop offset=".22" stopColor="#ffd65c" />
          <stop offset=".55" stopColor="#f0a52b" />
          <stop offset=".8" stopColor="#c97a1c" />
          <stop offset="1" stopColor="#7d4a10" />
        </linearGradient>
        <linearGradient id="trophyHandle" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2a8" />
          <stop offset=".5" stopColor="#d89022" />
          <stop offset="1" stopColor="#8a5212" />
        </linearGradient>
        <linearGradient id="trophyBase" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe68a" />
          <stop offset=".5" stopColor="#c8831f" />
          <stop offset="1" stopColor="#6e400d" />
        </linearGradient>
        <linearGradient id="trophyNeck" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8a5212" />
          <stop offset=".5" stopColor="#ffe38a" />
          <stop offset="1" stopColor="#8a5212" />
        </linearGradient>
        <linearGradient id="trophyGem" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e8feff" />
          <stop offset=".45" stopColor="#5fe3ff" />
          <stop offset="1" stopColor="#1d7fb8" />
        </linearGradient>
        <linearGradient id="trophySheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset=".5" stopColor="#ffffff" stopOpacity=".85" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <clipPath id="trophyCupClip"><path d={CUP} /></clipPath>
        <filter id="trophyBlur" x="-30%" y="-200%" width="160%" height="500%"><feGaussianBlur stdDeviation="4" /></filter>
      </defs>

      <ellipse cx="100" cy="212" rx="64" ry="8" fill="#000" opacity=".4" filter="url(#trophyBlur)" />

      {/* Handles: a darker under-stroke gives the loops thickness */}
      <path d="M50 64C20 62 14 100 46 116" fill="none" stroke="#6e400d" strokeWidth="15" strokeLinecap="round" />
      <path d="M150 64C180 62 186 100 154 116" fill="none" stroke="#6e400d" strokeWidth="15" strokeLinecap="round" />
      <path d="M50 64C20 62 14 100 46 116" fill="none" stroke="url(#trophyHandle)" strokeWidth="11" strokeLinecap="round" />
      <path d="M150 64C180 62 186 100 154 116" fill="none" stroke="url(#trophyHandle)" strokeWidth="11" strokeLinecap="round" />

      {/* Neck, collar, base and plinth */}
      <path d="M88 150H112L117 176H83Z" fill="url(#trophyNeck)" />
      <rect x="76" y="172" width="48" height="9" rx="3" fill="url(#trophyBase)" stroke="#ffe7a0" strokeWidth="1.2" />
      <path d="M58 180H142L152 200H48Z" fill="url(#trophyBase)" stroke="#ffe7a0" strokeWidth="1.4" />
      <rect x="40" y="200" width="120" height="16" rx="4" fill="#5a350b" />
      <rect x="40" y="200" width="120" height="6" rx="3" fill="#c8831f" opacity=".8" />
      <rect x="76" y="203" width="48" height="9" rx="2" fill="#ffe89a" opacity=".55" />

      {/* Cup body with a dark opening on top */}
      <path d={CUP} fill="url(#trophyBody)" stroke="#fff0a0" strokeWidth="1.5" />
      <g clipPath="url(#trophyCupClip)">
        <rect className="trophy-sheen" x="-70" y="30" width="46" height="140" fill="url(#trophySheen)" />
      </g>
      <path d="M56 56C56 92 62 118 78 134" fill="none" stroke="#fffbe0" strokeWidth="4" strokeLinecap="round" opacity=".55" />

      {/* Jewel band */}
      <path d="M47.5 86H152.5V100H47.5Z" fill="#8a5212" opacity=".75" />
      <path d="M48.5 88H151.5V98H48.5Z" fill="#c8831f" />
      <path d="M48.5 88H151.5" stroke="#fff3b0" strokeWidth="1" opacity=".7" />
      <circle cx="100" cy="93" r="7.5" fill="url(#trophyGem)" stroke="#e8feff" strokeWidth="1.2" />
      <circle cx="76" cy="93" r="4.5" fill="url(#trophyGem)" stroke="#e8feff" strokeWidth=".8" />
      <circle cx="124" cy="93" r="4.5" fill="url(#trophyGem)" stroke="#e8feff" strokeWidth=".8" />
      <circle cx="98" cy="91" r="2" fill="#ffffff" opacity=".9" />

      {/* Rim: outer lip, then the opening */}
      <ellipse cx="100" cy="42" rx="54" ry="11" fill="#fff3b0" stroke="#b9781a" strokeWidth="2" />
      <ellipse cx="100" cy="43" rx="45" ry="7" fill="#4a2c08" opacity=".85" />
      <ellipse cx="100" cy="44.5" rx="45" ry="4" fill="#ffd96a" opacity=".35" />

      {/* Top sparkle */}
      <path d="M100 56l2.6 5.2 5.8.8-4.2 4 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.2-4 5.8-.8Z" fill="#fff8ce" opacity=".9" />
    </svg>
  );
}
