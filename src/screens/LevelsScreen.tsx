import "./modes.css";
import { CAMPAIGN_LEVELS, levelState, type CampaignPlanet } from "../features/modes/levels";
import { ModeIcon } from "../components/ModeIcon";
import { CosmosStars } from "../components/CosmosStars";
import { HouseBanner } from "../components/TemporaryAds";

export type LevelsScreenProps = {
  /** Current genuine campaign progression; QA access does not change this value. */
  current: number;
  starsByLevel: Record<string, number>;
  availableStars: number;
  onBack: () => void;
  onPlay: (level: number) => void;
};

type Point = { x: number; y: number };

const PLANETS: { planet: CampaignPlanet; start: number; end: number; difficulty: string; wheel: string; description: string }[] = [
  { planet: "Mercury", start: 1, end: 20, difficulty: "BEGINNER", wheel: "3-LETTER ANSWERS · 3/4 TILES", description: "Your journey begins with the first letter challenges." },
  { planet: "Venus", start: 21, end: 40, difficulty: "INTERMEDIATE", wheel: "4-LETTER WHEEL", description: "Build longer words and sharpen your connections." },
  { planet: "Earth", start: 41, end: 60, difficulty: "ADVANCED", wheel: "5-LETTER WHEEL", description: "Explore more combinations across a wider wheel." },
  { planet: "Mars", start: 61, end: 80, difficulty: "EXPERT", wheel: "6-LETTER WHEEL", description: "Take on the most demanding campaign puzzles." },
];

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

export function LevelsScreen({ current, starsByLevel, availableStars, onBack, onPlay }: LevelsScreenProps) {
  const finished = current > CAMPAIGN_LEVELS;

  return (
    <section className="modes levels" aria-labelledby="levels-title">
      <CosmosStars />
      <header className="modes-header">
        <button type="button" className="modes-back" aria-label="Back to modes" onClick={onBack}><ModeIcon id="back" size={23} /></button>
        <div><span className="modes-kicker">SOLO CAMPAIGN · 4 PLANETS</span><h2 id="levels-title">Choose your planet</h2></div>
      </header>

      <div className="levels-overview">
        <p className="levels-summary">{finished ? "All 80 campaign levels completed" : "Campaign progress · Level " + Math.min(current, CAMPAIGN_LEVELS) + " of " + CAMPAIGN_LEVELS}</p>
        <span className="levels-star-total" aria-label={availableStars + " available stars"}>★ {availableStars}</span>
      </div>
      <p className="levels-test-note">Complete each level to unlock the next. Cleared levels remain available to replay.</p>

      <div className="planet-chapters">
        {PLANETS.map(({ planet, start, end, difficulty, wheel, description }) => {
          const chapterLevels = Array.from({ length: end - start + 1 }, (_, index) => {
            const level = start + index;
            const row = Math.floor(index / 5);
            const offset = index % 5;
            const column = row % 2 === 0 ? offset : 4 - offset;
            const stars = starsByLevel[String(level)] ?? 0;
            const state = level < current || stars > 0 ? "done" : levelState(level, current);
            return { level, row, column, state, stars };
          });
          const points = chapterLevels.map(({ row, column }) => ({ x: 50 + column * 100, y: 50 + row * 100 }));
          const path = smoothRoute(points);
          const completed = chapterLevels.filter(({ state }) => state === "done").length;

          return (
            <section className={"planet-chapter planet-" + planet.toLowerCase()} key={planet} aria-labelledby={"planet-" + planet.toLowerCase()}>
              <header className="planet-heading">
                <div className="planet-orb" aria-hidden="true"><span /></div>
                <div className="planet-title-group">
                  <span className="planet-kicker">{difficulty} · LEVELS {start}–{end}</span>
                  <h3 id={"planet-" + planet.toLowerCase()}>{planet}</h3>
                  <p>{description}</p>
                </div>
                <div className="planet-progress"><strong>{completed}/20</strong><small>cleared</small></div>
              </header>
              <div className="planet-meta"><span>{wheel}</span><span>{completed === 20 ? "CHAPTER COMPLETE" : "20 LEVELS"}</span></div>
              <div className="level-map" aria-label={planet + " chapter, levels " + start + " to " + end}>
                <svg className="level-route" viewBox="0 0 500 400" preserveAspectRatio="none" aria-hidden="true">
                  <path className="level-route-shadow" d={path} />
                  <path className="level-route-line" d={path} />
                  <path className="level-route-glow" d={path} />
                </svg>
                <div className="level-grid">
                  {chapterLevels.map(({ level, column, row, state, stars }) => {
                    const label = state === "done"
                      ? "completed; replay any time"
                      : state === "current" ? "current campaign level" : "locked; complete earlier levels to unlock";
                    return (
                      <div className="level-stop" key={level} style={{ gridColumn: column + 1, gridRow: row + 1 }}>
                        <button
                          type="button"
                          className={"level-node is-" + state}
                          aria-label={"Level " + level + ", " + label}
                          aria-current={state === "current" ? "step" : undefined}
                          disabled={state === "locked"}
                          onClick={() => { if (state !== "locked") onPlay(level); }}
                        >
                          {state === "locked" ? (
                            <svg className="level-lock-icon" viewBox="0 0 24 24" aria-hidden="true">
                              <rect x="5" y="10" width="14" height="11" rx="2.5" />
                              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                              <path d="M12 14v3" />
                            </svg>
                          ) : <strong>{level}</strong>}
                        </button>
                        {stars > 0 && <span className="level-stars" aria-label={stars + " stars earned"}>{"★".repeat(Math.min(3, stars))}</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })}
      </div>
      <HouseBanner placement="levels" />
    </section>
  );
}
