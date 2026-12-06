import "./modes.css";
import { buildModeTiles, isPlayableMode, type ModeTile, type PlayableModeId } from "../features/modes/modeTiles";
import { ModeIcon } from "../components/ModeIcon";

export type ModesScreenProps = {
  campaignCompleted: number;
  campaignTotal: number;
  dailyDone: boolean;
  endlessBest?: number;
  onSelect: (mode: PlayableModeId) => void;
  onBack: () => void;
};

const iconFor = (tile: ModeTile) => tile.id === "play-with-computer" ? "cpu" : tile.id === "play-with-friend" ? "users" : tile.id;

export function ModesScreen({ campaignCompleted, campaignTotal, dailyDone, endlessBest, onSelect, onBack }: ModesScreenProps) {
  const tiles = buildModeTiles({ campaignCompleted, campaignTotal, dailyDone, endlessBest });
  const campaign = tiles.find((tile) => tile.id === "campaign")!;
  const modes = tiles.filter((tile) => ["endless", "daily", "custom", "random"].includes(tile.id));
  const soon = tiles.filter((tile) => !tile.playable);

  return (
    <section className="modes" aria-labelledby="modes-title">
      <header className="modes-header">
        <button type="button" className="modes-back" aria-label="Back to home" onClick={onBack}><ModeIcon id="back" size={23} /></button>
        <div><span className="modes-kicker">WORD CONNECT</span><h2 id="modes-title">Choose your mode</h2></div>
      </header>

      <button type="button" className="campaign-stage" onClick={() => onSelect("campaign")}>
        <span className="campaign-art" aria-hidden="true"><ModeIcon id="campaign" size={48} /></span>
        <span className="campaign-copy">
          <span className="mode-eyebrow">THE MAIN ADVENTURE</span>
          <strong>Campaign</strong>
          <span className="campaign-progress">{campaign.caption}</span>
          <span className="campaign-track"><i style={{ width: `${campaignTotal > 0 ? Math.min(100, campaignCompleted / campaignTotal * 100) : 0}%` }} /></span>
        </span>
        <span className="campaign-play" aria-hidden="true">PLAY <b>→</b></span>
        <span className="campaign-spark spark-one" /><span className="campaign-spark spark-two" />
      </button>

      <div className="mode-grid" aria-label="Other game modes">
        {modes.map((tile) => (
          <button key={tile.id} type="button" className={`mode-tile mode-${tile.id}`} aria-label={tile.id === "random" ? "Random Play" : undefined} onClick={() => isPlayableMode(tile.id) && onSelect(tile.id)}>
            <span className="tile-icon"><ModeIcon id={tile.id as PlayableModeId} size={31} /></span>
            <span className="tile-copy"><strong>{tile.title}</strong><small>{tile.caption}</small></span>
            <span className="tile-arrow" aria-hidden="true">↗</span>
            {tile.id === "daily" && !dailyDone && <span className="daily-new">NEW</span>}
          </button>
        ))}
      </div>

      <div className="coming-soon">
        <span className="coming-title">ON THE WAY</span>
        {soon.map((tile) => (
          <div key={tile.id} className="coming-mode" aria-label={`${tile.title}, coming soon`}>
            <ModeIcon id={iconFor(tile) as "cpu" | "users"} size={19} />
            <span>{tile.title}</span><small>COMING SOON</small>
          </div>
        ))}
      </div>
    </section>
  );
}
