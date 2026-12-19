import "./modes.css";
import { buildModeTiles, type ModeTileId, type PlayableModeId } from "../features/modes/modeTiles";
import { ModeIcon } from "../components/ModeIcon";
import { CosmosStars } from "../components/CosmosStars";

export type ModesScreenProps = {
  campaignCompleted: number;
  campaignTotal: number;
  onSelect: (mode: PlayableModeId) => void;
  onBack: () => void;
};

const iconFor = (id: ModeTileId): "solo" | "cpu" | "users" | "timer" =>
  id === "play-with-computer" ? "cpu" : id === "play-with-friend" || id === "friend-link" ? "users" : id === "timer" ? "timer" : "solo";

export function ModesScreen({ campaignCompleted, campaignTotal, onSelect, onBack }: ModesScreenProps) {
  const tiles = buildModeTiles({ campaignCompleted, campaignTotal });

  return (
    <section className="modes" aria-labelledby="modes-title">
      <CosmosStars />
      <header className="modes-header">
        <button type="button" className="modes-back" aria-label="Back to home" onClick={onBack}><ModeIcon id="back" size={23} /></button>
        <div><span className="modes-kicker">WORD CONNECT</span><h2 id="modes-title">Choose your mode</h2></div>
      </header>

      <div className="mode-stack">
        {tiles.map((tile) => tile.playable ? (
          <button key={tile.id} type="button" className="mode-tile computer-tile" onClick={() => onSelect(tile.id as PlayableModeId)}>
            <span className="tile-icon"><ModeIcon id={iconFor(tile.id)} size={24} /></span>
            <span className="tile-copy"><strong>{tile.title}</strong><small>{tile.caption}</small></span>
            <span className="tile-arrow" aria-hidden="true">→</span>
          </button>
        ) : (
          <button key={tile.id} type="button" className="mode-tile computer-tile is-soon" disabled aria-label={`${tile.title}, coming soon`}>
            <span className="soon-ribbon" aria-hidden="true">COMING SOON</span>
            <span className="tile-icon"><ModeIcon id={iconFor(tile.id)} size={24} /></span>
            <span className="tile-copy"><strong>{tile.title}</strong><small>{tile.caption}</small></span>
          </button>
        ))}
      </div>
    </section>
  );
}
