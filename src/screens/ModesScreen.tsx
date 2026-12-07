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

const iconFor = (id: ModeTileId): "solo" | "cpu" | "users" =>
  id === "play-with-computer" ? "cpu" : id === "play-with-friend" ? "users" : "solo";

export function ModesScreen({ campaignCompleted, campaignTotal, onSelect, onBack }: ModesScreenProps) {
  const tiles = buildModeTiles({ campaignCompleted, campaignTotal });
  const solo = tiles.find((tile) => tile.featured)!;
  const computer = tiles.find((tile) => tile.id === "play-with-computer")!;

  return (
    <section className="modes" aria-labelledby="modes-title">
      <CosmosStars />
      <header className="modes-header">
        <button type="button" className="modes-back" aria-label="Back to home" onClick={onBack}><ModeIcon id="back" size={23} /></button>
        <div><span className="modes-kicker">WORD CONNECT</span><h2 id="modes-title">Choose your mode</h2></div>
      </header>

      <div className="mode-stack">
        <button type="button" className="mode-tile computer-tile" onClick={() => onSelect("solo")}>
          <span className="tile-icon"><ModeIcon id={iconFor(solo.id)} size={24} /></span>
          <span className="tile-copy"><strong>{solo.title}</strong><small>{solo.caption}</small></span>
          <span className="tile-arrow" aria-hidden="true">→</span>
        </button>
        <button type="button" className="mode-tile computer-tile" onClick={() => onSelect("play-with-computer")}>
          <span className="tile-icon"><ModeIcon id={iconFor(computer.id)} size={24} /></span>
          <span className="tile-copy"><strong>{computer.title}</strong><small>{computer.caption}</small></span>
          <span className="tile-arrow" aria-hidden="true">→</span>
        </button>
      </div>

      <div className="coming-soon">
        <span className="coming-title">COMING SOON</span>
        <div className="coming-mode" aria-label="Play with Friend, coming soon">
          <ModeIcon id="users" size={19} />
          <span>Play with Friend</span><small>COMING SOON</small>
        </div>
      </div>
    </section>
  );
}
