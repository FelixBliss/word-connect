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

      <button type="button" className="campaign-stage" onClick={() => onSelect("solo")}>
        <span className="campaign-art" aria-hidden="true"><ModeIcon id="solo" size={48} /></span>
        <span className="campaign-copy">
          <span className="mode-eyebrow">LEVEL BY LEVEL</span>
          <strong>{solo.title}</strong>
          <span className="campaign-progress">{solo.caption}</span>
          <span className="campaign-track"><i style={{ width: `${campaignTotal > 0 ? Math.min(100, campaignCompleted / campaignTotal * 100) : 0}%` }} /></span>
        </span>
        <span className="campaign-play" aria-hidden="true">PLAY <b>→</b></span>
        <span className="campaign-spark spark-one" /><span className="campaign-spark spark-two" />
      </button>

      <div className="mode-grid">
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
