import "./modes.css";
import { ModeIcon } from "../components/ModeIcon";
import { CosmosStars } from "../components/CosmosStars";

export type RewardBadge = { id: string; title: string; description: string; creditReward: 1 | 2 | 3; earned: boolean };

export type RewardsScreenProps = {
  stars: number;
  credits: number;
  badges: RewardBadge[];
  onBack: () => void;
};

/** Earned badges are medals of their own; locked ones show what unlocks them. */
export function RewardsScreen({ stars, credits, badges, onBack }: RewardsScreenProps) {
  const earnedCount = badges.filter((badge) => badge.earned).length;
  return (
    <section className="modes rewards" aria-labelledby="rewards-title">
      <CosmosStars />
      <header className="modes-header">
        <button type="button" className="modes-back" aria-label="Back to home" onClick={onBack}><ModeIcon id="back" size={23} /></button>
        <div><span className="modes-kicker">YOUR TROPHIES</span><h2 id="rewards-title">Rewards</h2></div>
      </header>

      <div className="rewards-totals" aria-label={`${stars} stars and ${credits} credits`}>
        <span><b>{stars}</b><small>STARS</small></span>
        <span><b>{credits}</b><small>CREDITS</small></span>
        <span><b>{earnedCount}/{badges.length}</b><small>BADGES</small></span>
      </div>

      <ul className="medal-grid">
        {badges.map((badge) => (
          <li key={badge.id} className={"medal-item" + (badge.earned ? " earned" : " locked")}>
            <span className="medal" aria-hidden="true">
              <span className="medal-disc">{badge.earned ? "✦" : <ModeIcon id="lock" size={20} />}</span>
              <span className="medal-ribbon medal-ribbon-left" />
              <span className="medal-ribbon medal-ribbon-right" />
            </span>
            <strong>{badge.title}</strong>
            <small>{badge.earned ? `Earned · +${badge.creditReward} credit${badge.creditReward === 1 ? "" : "s"}` : badge.description}</small><em className="medal-reward">+{badge.creditReward} CREDIT{badge.creditReward === 1 ? "" : "S"}</em>
          </li>
        ))}
      </ul>
    </section>
  );
}
