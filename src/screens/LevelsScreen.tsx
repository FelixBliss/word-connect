import "./modes.css";
import { CAMPAIGN_LEVELS, levelState } from "../features/modes/levels";
import { ModeIcon } from "../components/ModeIcon";
import { CosmosStars } from "../components/CosmosStars";

export type LevelsScreenProps = {
  /** Current genuine campaign progression; QA access does not change this value. */
  current: number;
  starsByLevel: Record<string, number>;
  onBack: () => void;
  onPlay: (level: number) => void;
};

type Point = { x: number; y: number };

function smoothRoute(points: Point[]): string {
  if (points.length < 2) return "";
  let path = "M " + points[0].x + " " + points[0].y;
  for (let index = 0; index < points.length - 1; index++) {
    const previous = points[Math.max(0, index - 1)];
    const current = points[index];
    const next = points[index + 1];
    const following = points[Math.min(points.length - 1, index + 2)];
    const c1x = current.x + (next.x - previous.x) / 6;
    const c1y = current.y + (next.y - previous.y) / 6;
    const c2x = next.x - (following.x - current.x) / 6;
    const c2y = next.y - (following.y - current.y) / 6;
    path += " C " + c1x + " " + c1y + ", " + c2x + " " + c2y + ", " + next.x + " " + next.y;
  }
  return path;
}

export function LevelsScreen({ current, starsByLevel, onBack, onPlay }: LevelsScreenProps) {
  const finished = current > CAMPAIGN_LEVELS;
  const levels = Array.from({ length: CAMPAIGN_LEVELS }, (_, index) => {
    const level = index + 1;
    const row = Math.floor(index / 5);
    const offset = index % 5;
    const column = row % 2 === 0 ? offset : 4 - offset;
    const stars = starsByLevel[String(level)] ?? 0;
    const state = level < current || stars > 0 ? "done" : levelState(level, current);
    return { level, row, column, state, stars };
  });
  const points = levels.map(({ row, column }) => ({ x: 50 + column * 100, y: 50 + row * 100 }));
  const path = smoothRoute(points);

  return (
    <section className="modes levels" aria-labelledby="levels-title">
      <CosmosStars />
      <header className="modes-header">
        <button type="button" className="modes-back" aria-label="Back to modes" onClick={onBack}><ModeIcon id="back" size={23} /></button>
        <div><span className="modes-kicker">SOLO CAMPAIGN · 4 CHAPTERS</span><h2 id="levels-title">Cosmic journey</h2></div>
      </header>

      <p className="levels-summary">{finished ? "All 80 campaign levels completed" : "Campaign progress · Level " + Math.min(current, CAMPAIGN_LEVELS) + " of " + CAMPAIGN_LEVELS}</p>
      <p className="levels-test-note">All 80 destinations are open for testing. Campaign progress is tracked separately.</p>

      <div className="level-map" aria-label="Cosmic path through all 80 campaign levels">
        <svg className="level-route" viewBox="0 0 500 1600" preserveAspectRatio="none" aria-hidden="true">
          <path className="level-route-shadow" d={path} />
          <path className="level-route-line" d={path} />
          <path className="level-route-glow" d={path} />
        </svg>
        <div className="level-grid">
          {levels.map(({ level, row, column, state, stars }) => {
            const label = state === "done"
              ? "completed; replay any time"
              : state === "current" ? "current campaign level" : "unlocked for testing";
            return (
              <div className="level-stop" key={level} style={{ gridColumn: column + 1, gridRow: row + 1 }}>
                <button
                  type="button"
                  className={"level-node is-" + state}
                  aria-label={"Level " + level + ", " + label}
                  onClick={() => onPlay(level)}
                >
                  <strong>{level}</strong>
                </button>
                {stars > 0 && <span className="level-stars" aria-label={stars + " stars earned"}>{"★".repeat(Math.min(3, stars))}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
