import type { ConstellationLayout } from "./constellation";

type Props = {
  layout: ConstellationLayout | null;
  foundWords: readonly string[];
};

export function ConstellationBoard({ layout, foundWords }: Props) {
  if (!layout) {
    return (
      <section className="constellation-panel" aria-label="Word constellation">
        <div className="constellation-heading">
          <span>WORD CONSTELLATION</span>
          <small>CONNECT THE HIDDEN PATHS</small>
        </div>
        <p className="constellation-fallback">Your word paths are ready below. Keep solving to reveal them.</p>
      </section>
    );
  }

  const found = new Set(foundWords);
  const solvedRouteIds = new Set(layout.routes.filter((route) => found.has(route.word)).map((route) => route.id));
  const revealedTileIds = new Set(
    layout.tiles
      .filter((tile) => tile.wordIds.some((routeId) => solvedRouteIds.has(routeId)))
      .map((tile) => tile.id),
  );

  return (
    <section className="constellation-panel" aria-label="Word constellation progress">
      <div className="constellation-heading">
        <span>WORD CONSTELLATION</span>
        <small>{solvedRouteIds.size}/{layout.routes.length} PATHS LIT</small>
      </div>
      <div className="constellation-stage">
        <svg className="constellation-wires" viewBox="0 0 100 100" role="img" aria-label="A constellation showing the required word paths. Solved paths glow gold.">
          <defs>
            <linearGradient id="constellation-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff0b4" />
              <stop offset="55%" stopColor="#ffc75e" />
              <stop offset="100%" stopColor="#f09a43" />
            </linearGradient>
          </defs>
          {layout.routes.map((route) => {
            const points = route.tileIds
              .map((tileId) => layout.tiles.find((tile) => tile.id === tileId))
              .filter((tile): tile is NonNullable<typeof tile> => Boolean(tile))
              .map((tile) => `${tile.x},${tile.y}`)
              .join(" ");
            const solved = solvedRouteIds.has(route.id);
            return (
              <polyline
                key={route.id}
                className={`constellation-route ${solved ? "is-solved" : ""}`}
                points={points}
                fill="none"
                stroke={solved ? "url(#constellation-gold)" : "#62749a"}
                strokeWidth={solved ? 2.6 : 1.15}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={solved ? "none" : "2 3"}
              />
            );
          })}
        </svg>
        {layout.tiles.map((tile) => {
          const revealed = revealedTileIds.has(tile.id);
          const junction = tile.wordIds.length > 1;
          return (
            <div
              key={tile.id}
              className={`constellation-node ${revealed ? "is-revealed" : ""} ${junction ? "is-junction" : ""}`}
              style={{ left: `${tile.x}%`, top: `${tile.y}%` }}
              aria-label={revealed ? `Letter ${tile.letter}` : "Hidden letter node"}
            >
              {revealed ? tile.letter : <span />}
            </div>
          );
        })}
      </div>
      <div className="constellation-legend">
        <span><i className="legend-node" /> HIDDEN PATH</span>
        <span><i className="legend-node solved" /> DISCOVERED</span>
      </div>
    </section>
  );
}
