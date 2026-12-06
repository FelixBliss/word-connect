import "./modes.css";
import { CAMPAIGN_LEVELS, levelState } from "../features/modes/levels";
import { ModeIcon } from "../components/ModeIcon";
import { CosmosStars } from "../components/CosmosStars";

export type LevelsScreenProps = {
  /** The next level the player has to beat. Levels below it are done; levels above it are locked. */
  current: number;
  starsByLevel: Record<string, number>;
  onBack: () => void;
  onPlay: (level: number) => void;
};

export function LevelsScreen({ current, starsByLevel, onBack, onPlay }: LevelsScreenProps) {
  const finished = current > CAMPAIGN_LEVELS;
  const levels = Array.from({ length: CAMPAIGN_LEVELS }, (_, index) => {
    const level = index + 1;
    const row = Math.floor(index / 6);
    const offset = index % 6;
    const column = row % 2 === 0 ? offset : 5 - offset;
    return { level, row, column, state: levelState(level, current), stars: starsByLevel[String(level)] ?? 1 };
  });
  const path = levels.map(({ row, column }) => `${50 + column * 100},${50 + row * 100}`).join(" ");

  return (
    <section className="modes levels" aria-labelledby="levels-title">
      <CosmosStars />
      <header className="modes-header">
        <button type="button" className="modes-back" aria-label="Back to modes" onClick={onBack}><ModeIcon id="back" size={23} /></button>
        <div><span className="modes-kicker">SOLO CAMPAIGN</span><h2 id="levels-title">Level journey</h2></div>
      </header>

      <p className="levels-summary">{finished ? `All ${CAMPAIGN_LEVELS} levels complete` : `Next up: level ${current} of ${CAMPAIGN_LEVELS}`}</p>

      <div className="level-map" aria-label="One continuous path through all 48 levels">
        <svg className="level-route" viewBox="0 0 600 800" preserveAspectRatio="none" aria-hidden="true">
          <polyline className="level-route-shadow" points={path} />
          <polyline className="level-route-line" points={path} />
        </svg>
        <div className="level-grid">
          {levels.map(({ level, row, column, state, stars }) => {
            const label = state === "done" ? `completed with ${stars} stars, replay for more` : state === "current" ? "next" : "locked";
            return (
              <button
                key={level}
                type="button"
                className={`level-node is-${state}`}
                style={{ gridColumn: column + 1, gridRow: row + 1 }}
                disabled={state === "locked"}
                aria-label={`Level ${level}, ${label}`}
                onClick={() => onPlay(level)}
              >
                {state === "done" ? <><strong>{level}</strong><small aria-hidden="true">{ "★".repeat(Math.max(1, Math.min(3, stars))) }</small></> : state === "locked" ? <ModeIcon id="lock" size={14} /> : level}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
