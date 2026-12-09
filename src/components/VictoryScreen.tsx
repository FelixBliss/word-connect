import { memo } from "react";

export type VictoryScreenProps = {
  kicker: string;
  /** 1 to 3 stars earned. The copy and the lit stars follow this rating. */
  stars: 1 | 2 | 3;
  ratingLabel: string;
  /** Coins shown in the stats row (already animated by the caller). */
  coins: number;
  points: number;
  bonusCount: number;
  requiredFound: number;
  requiredTotal: number;
  primaryLabel: string;
  onPrimary: () => void;
};

const COPY: Record<1 | 2 | 3, { title: string; note: string }> = {
  3: { title: "Congratulations!", note: "Every word found, plus bonus words" },
  2: { title: "Good job!", note: "Every required word found" },
  1: { title: "Well done!", note: "Level complete" },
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
}: VictoryScreenProps) {
  const copy = COPY[stars];
  return (
    <div className="victory" role="dialog" aria-modal="true" aria-labelledby="victory-title">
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
        <button className="victory-primary" onClick={onPrimary}>{primaryLabel}</button>
      </div>
    </div>
  );
});

function Trophy() {
  return (
    <svg className="victory-trophy" viewBox="0 0 220 230" role="img" aria-label="Golden trophy" focusable="false">
      <defs>
        <linearGradient id="victoryGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff5b8" />
          <stop offset=".3" stopColor="#ffd45f" />
          <stop offset=".65" stopColor="#d88a20" />
          <stop offset=".85" stopColor="#fff0a0" />
          <stop offset="1" stopColor="#c57a18" />
        </linearGradient>
        <linearGradient id="victoryStem" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9c5818" />
          <stop offset=".45" stopColor="#ffe38a" />
          <stop offset="1" stopColor="#b66a19" />
        </linearGradient>
      </defs>
      <ellipse cx="110" cy="207" rx="57" ry="9" fill="#000" opacity=".35" />
      <path d="M58 33H24v25c0 34 19 51 48 54l9-17C59 89 47 76 47 57h18zM162 33h34v25c0 34-19 51-48 54l-9-17c22-6 34-19 34-38h-18z" fill="url(#victoryGold)" stroke="#fff0a2" strokeWidth="3" />
      <path d="M54 24h112v52c0 44-22 71-56 71S54 120 54 76z" fill="url(#victoryGold)" stroke="#fff1a6" strokeWidth="3" />
      <path d="M69 37h82v34c0 31-14 49-41 49S69 102 69 71z" fill="#fffbd7" opacity=".28" />
      <path d="M99 144h22v27H99z" fill="url(#victoryStem)" />
      <path d="M80 169h60l14 19H66z" fill="url(#victoryGold)" stroke="#ffe7a0" strokeWidth="2" />
      <path d="M65 190h90v13H65z" fill="url(#victoryStem)" stroke="#ffdf80" strokeWidth="2" />
      <path d="m110 43 7 14 15 2-11 10 3 15-14-8-14 8 3-15-11-10 15-2z" fill="#fff8ce" stroke="#d38b20" strokeWidth="2" />
      <path d="M68 27c10-9 25-13 42-13" fill="none" stroke="#fffbdc" strokeWidth="5" strokeLinecap="round" opacity=".8" />
    </svg>
  );
}
