import "./modes.css";
import { CAMPAIGN_LEVELS, levelSpec, levelState } from "../features/modes/levels";
import { ModeIcon } from "../components/ModeIcon";
import { CosmosStars } from "../components/CosmosStars";

export type LevelsScreenProps = {
  /** The next level the player has to beat. Levels below it are done; levels above it are locked. */
  current: number;
  onBack: () => void;
  onPlay: (level: number) => void;
};

export function LevelsScreen({ current, onBack, onPlay }: LevelsScreenProps) {
  const finished = current > CAMPAIGN_LEVELS;
  const bands: { difficulty: string; levels: number[] }[] = [];
  for (let level = 1; level <= CAMPAIGN_LEVELS; level++) {
    const difficulty = levelSpec(level).difficulty;
    const last = bands[bands.length - 1];
    if (last && last.difficulty === difficulty) last.levels.push(level);
    else bands.push({ difficulty, levels: [level] });
  }

  return (
    <section className="modes levels" aria-labelledby="levels-title">
      <CosmosStars />
      <header className="modes-header">
        <button type="button" className="modes-back" aria-label="Back to modes" onClick={onBack}><ModeIcon id="back" size={23} /></button>
        <div><span className="modes-kicker">SOLO</span><h2 id="levels-title">Choose a level</h2></div>
      </header>

      <p className="levels-summary">{finished ? `All ${CAMPAIGN_LEVELS} levels complete` : `Next up: level ${current} of ${CAMPAIGN_LEVELS}`}</p>

      {bands.map((band) => (
        <div className="level-band" key={band.levels[0]}>
          <span className="level-band-title">{band.difficulty}</span>
          <div className="level-grid">
            {band.levels.map((level) => {
              const state = levelState(level, current);
              const label = state === "done" ? "completed" : state === "current" ? "next" : "locked";
              return (
                <button
                  key={level}
                  type="button"
                  className={`level-node is-${state}`}
                  disabled={state !== "current"}
                  aria-label={`Level ${level}, ${label}`}
                  onClick={() => onPlay(level)}
                >
                  {state === "done" ? "✓" : state === "locked" ? <ModeIcon id="lock" size={14} /> : level}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
