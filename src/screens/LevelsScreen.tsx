import { useEffect, useRef, useState } from "react";
import "./modes.css";
import { CAMPAIGN_LEVELS, levelState } from "../features/modes/levels";
import { ModeIcon } from "../components/ModeIcon";
import { CosmosStars } from "../components/CosmosStars";

export type LevelsScreenProps = {
  current: number;
  starsByLevel: Record<string, number>;
  onBack: () => void;
  onPlay: (level: number) => void;
};

type Point = { x: number; y: number };
const CHAPTERS = [
  { name: "Mercury", title: "The Swift Frontier", subtitle: "Levels 01–20 · Three-letter wheels", theme: "mercury", wheel: "3 TILES" },
  { name: "Venus", title: "The Cloud Kingdom", subtitle: "Levels 21–40 · Four-letter wheels", theme: "venus", wheel: "4 TILES" },
  { name: "Earth", title: "The Living World", subtitle: "Levels 41–60 · Five-letter wheels", theme: "earth", wheel: "5 TILES" },
  { name: "Mars", title: "The Red Frontier", subtitle: "Levels 61–80 · Six-letter wheels", theme: "mars", wheel: "6 TILES" },
] as const;

function smoothRoute(points: Point[]): string {
  if (points.length < 2) return "";
  let path = "M " + points[0].x + " " + points[0].y;
  for (let index = 0; index < points.length - 1; index++) {
    const previous = points[Math.max(0, index - 1)];
    const current = points[index];
    const next = points[index + 1];
    const following = points[Math.min(points.length - 1, index + 2)];
    path += " C " + (current.x + (next.x - previous.x) / 6) + " " + (current.y + (next.y - previous.y) / 6)
      + ", " + (next.x - (following.x - current.x) / 6) + " " + (next.y - (following.y - current.y) / 6)
      + ", " + next.x + " " + next.y;
  }
  return path;
}

export function LevelsScreen({ current, starsByLevel, onBack, onPlay }: LevelsScreenProps) {
  const finished = current > CAMPAIGN_LEVELS;
  const [chapterIndex, setChapterIndex] = useState(Math.min(3, Math.max(0, Math.floor((Math.min(current, CAMPAIGN_LEVELS) - 1) / 20))));
  const mapScrollRef = useRef<HTMLDivElement>(null);
  const chapter = CHAPTERS[chapterIndex];
  const firstLevel = chapterIndex * 20 + 1;
  const levels = Array.from({ length: 20 }, (_, index) => {
    const level = firstLevel + index;
    const row = Math.floor(index / 2);
    const offset = index % 2;
    const column = row % 2 === 0 ? offset : 1 - offset;
    const stars = starsByLevel[String(level)] ?? 0;
    const state = level < current || stars > 0 ? "done" : levelState(level, current);
    return { level, row, column, state, stars };
  });
  const points = levels.map(({ row, column }) => ({
    x: (column === 0 ? 112 : 388) + (row % 3 === 1 ? (column === 0 ? 18 : -18) : row % 3 === 2 ? (column === 0 ? -12 : 12) : 0),
    y: 65 + row * 130,
  }));
  const path = smoothRoute(points);
  const focusLevel = current >= firstLevel && current < firstLevel + 20 ? current : firstLevel;

  useEffect(() => {
    const container = mapScrollRef.current;
    const target = container?.querySelector<HTMLElement>(`[data-level="${focusLevel}"]`);
    if (!container || !target) return;
    const containerBox = container.getBoundingClientRect();
    const targetBox = target.getBoundingClientRect();
    container.scrollTop += targetBox.top - containerBox.top - container.clientHeight * 0.38;
  }, [chapterIndex, focusLevel]);

  return (
    <section className={"modes levels chapter-" + chapter.theme} aria-labelledby="levels-title">
      <CosmosStars />
      <header className="modes-header">
        <button type="button" className="modes-back" aria-label="Back to modes" onClick={onBack}><ModeIcon id="back" size={23} /></button>
        <div><span className="modes-kicker">SOLO CAMPAIGN · INNER PLANETS</span><h2 id="levels-title">Cosmic journey</h2></div>
      </header>
      <p className="levels-summary">{finished ? "All 80 campaign levels completed" : "Campaign progress · Level " + Math.min(current, CAMPAIGN_LEVELS) + " of " + CAMPAIGN_LEVELS}</p>
      <div className="chapter-switcher" role="group" aria-label="Choose a planet chapter">
        <button type="button" className="chapter-arrow" aria-label="Previous chapter" disabled={chapterIndex === 0} onClick={() => setChapterIndex((value) => Math.max(0, value - 1))}>‹</button>
        <div className="chapter-tabs">
          {CHAPTERS.map((item, index) => (
            <button key={item.name} type="button" className={"chapter-tab" + (index === chapterIndex ? " active" : "")} aria-label={item.name + " chapter"} aria-pressed={index === chapterIndex} onClick={() => setChapterIndex(index)}>
              <span className={"chapter-mini-planet planet-" + item.theme} />
              <small>{item.name}</small>
            </button>
          ))}
        </div>
        <button type="button" className="chapter-arrow" aria-label="Next chapter" disabled={chapterIndex === CHAPTERS.length - 1} onClick={() => setChapterIndex((value) => Math.min(CHAPTERS.length - 1, value + 1))}>›</button>
      </div>
      <section className="chapter-world" aria-label={chapter.name + " chapter"}>
        <div className={"chapter-planet planet-" + chapter.theme} role="img" aria-label={chapter.name + " planet"} />
        <div className="chapter-copy">
          <span className="chapter-eyebrow">CHAPTER {chapterIndex + 1} · {chapter.wheel}</span>
          <h3>{chapter.name}</h3>
          <strong>{chapter.title}</strong>
          <p>{chapter.subtitle}</p>
        </div>
      </section>
      <p className="levels-test-note">Explore this world. All levels are open for testing; campaign progress is saved separately.</p>
      <div className="level-map-scroll" ref={mapScrollRef} role="region" aria-label="Scroll through the planetary level route" tabIndex={0}>
      <div className="level-map" aria-label={chapter.name + " planetary route, levels " + firstLevel + " to " + (firstLevel + 19)}>
        <svg className="level-route" viewBox="0 0 500 1360" preserveAspectRatio="none" aria-hidden="true">
          <path className="level-route-shadow" d={path} />
          <path className="level-route-line" d={path} />
          <path className="level-route-glow" d={path} />
        </svg>
        <div className="level-grid">
          {levels.map(({ level, row, column, state, stars }) => {
            const label = state === "done" ? "completed; replay any time" : state === "current" ? "current campaign level" : "unlocked for testing";
            return (
              <div className="level-stop" key={level} style={{ gridColumn: column + 1, gridRow: row + 1 }} data-level={level}>
                <button type="button" className={"level-node is-" + state + " planet-node-" + chapter.theme} aria-label={"Level " + level + ", " + label} onClick={() => onPlay(level)}>
                  <strong>{level}</strong>
                </button>
                {stars > 0 && <span className="level-stars" aria-label={stars + " stars earned"}>{"★".repeat(Math.min(3, stars))}</span>}
              </div>
            );
          })}
        </div>
      </div>
      </div>
    </section>
  );
}
