import "./modes.css";
import { buildModeTiles, isPlayableMode, type ModeTile, type ModeTileId, type PlayableModeId } from "../features/modes/modeTiles";
import { ModeIcon } from "../components/ModeIcon";
import { CosmosStars } from "../components/CosmosStars";

export type ModesScreenProps = {
  campaignCompleted: number;
  campaignTotal: number;
  onSelect: (mode: PlayableModeId) => void;
  onBack: () => void;
};

const iconFor = (id: ModeTileId): "solo" | "random" | "cpu" | "users" =>
  id === "play-with-computer" ? "cpu" : id === "play-with-friend" ? "users" : id;

export function ModesScreen({ campaignCompleted, campaignTotal, onSelect, onBack }: ModesScreenProps) {
  const tiles = buildModeTiles({ campaignCompleted, campaignTotal });
  const solo = tiles.find((tile) => tile.featured)!;
  const modes = tiles.filter((tile) => tile.playable && !tile.featured);
  const soon = tiles.filter((tile) => !tile.playable);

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

      <div className="mode-grid" aria-label="Other game modes">
        {modes.map((tile: ModeTile) => (
          <button key={tile.id} type="button" className={`mode-tile mode-${tile.id}`} onClick={() => isPlayableMode(tile.id) && onSelect(tile.id)}>
            <span className="tile-icon"><ModeIcon id={iconFor(tile.id)} size={31} /></span>
            <span className="tile-copy"><strong>{tile.title}</strong><small>{tile.caption}</small></span>
            <span className="tile-arrow" aria-hidden="true">↗</span>
          </button>
        ))}
      </div>

      <div className="coming-soon">
        <span className="coming-title">ON THE WAY</span>
        {soon.map((tile) => (
          <div key={tile.id} className="coming-mode" aria-label={`${tile.title}, coming soon`}>
            <ModeIcon id={iconFor(tile.id)} size={19} />
            <span>{tile.title}</span><small>COMING SOON</small>
          </div>
        ))}
      </div>
    </section>
  );
}
