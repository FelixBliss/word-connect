import { useState } from "react";
import { CosmosStars } from "../components/CosmosStars";
import { ModeIcon } from "../components/ModeIcon";
import {
  ECONOMY_RULES,
  type EconomyResult,
  type EconomyState,
} from "../features/economy/economy";
import "./modes.css";
import { HouseBanner, HouseRewardedAd } from "../components/TemporaryAds";

type StoreScreenProps = {
  economy: EconomyState;
  today: string;
  onBack: () => void;
  onBuyStar: () => EconomyResult;
  onBuyBooster: () => EconomyResult;
  onBuyCosmetic: (id: string) => EconomyResult;
  onEquipCosmetic: (id: string) => void;
  onClaimDailyLogin: () => EconomyResult;
  rewardedAdsAvailable: boolean;
  onClaimRewardedAd: () => void;
};

const COSMETICS = [
  { id: "solar", name: "Solar Flare", description: "Warm gold and sunlit accents." },
  { id: "aurora", name: "Aurora Drift", description: "Cool blue and violet accents." },
];

export function StoreScreen({
  economy,
  today,
  onBack,
  onBuyStar,
  onBuyBooster,
  onBuyCosmetic,
  onEquipCosmetic,
  onClaimDailyLogin,
  rewardedAdsAvailable,
  onClaimRewardedAd,
}: StoreScreenProps) {
  const [notice, setNotice] = useState("");
  const dailyClaimed = economy.loginClaimedDates.includes(today);
  const yesterday = new Date(`${today}T00:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const nextLoginDay = economy.loginLastClaimDate === yesterday.toISOString().slice(0, 10)
    ? economy.loginCycleDay % 7 + 1
    : 1;
  const dailyAmount = ECONOMY_RULES.dailyLoginCoins[nextLoginDay - 1];
  const resultMessage = (result: EconomyResult, success: string) => {
    setNotice(result.ok ? success : result.reason === "insufficient-coins"
      ? "You need more coins for this purchase."
      : result.reason === "already-owned"
        ? "You already own this item."
        : result.reason === "already-purchased-this-session"
          ? "You can buy this booster only once per game session."
          : "That action is not available right now.");
  };

  return (
    <section className="modes store-screen" aria-labelledby="store-title">
      <CosmosStars />
      <header className="modes-header">
        <button type="button" className="modes-back" aria-label="Back to home" onClick={onBack}><ModeIcon id="back" size={23} /></button>
        <div><span className="modes-kicker">COIN EXCHANGE</span><h2 id="store-title">Store</h2></div>
      </header>

      <div className="store-wallet" aria-label={`${economy.coins} coins and ${economy.spendableStars} spendable stars`}>
        <div><span className="store-coin">◉</span><strong>{economy.coins.toLocaleString()}</strong><small>COINS</small></div>
        <div><span className="store-star">★</span><strong>{economy.spendableStars.toLocaleString()}</strong><small>SPENDABLE STARS</small></div>
      </div>

      <HouseBanner placement="store" onAction={() => setNotice("Browse the cosmetic and booster collections below.")} />
      <HouseRewardedAd available={rewardedAdsAvailable} onComplete={onClaimRewardedAd} />

      <article className="store-daily">
        <div><span className="store-eyebrow">DAILY LOGIN</span><strong>{dailyClaimed ? "Today's reward collected" : `Day ${nextLoginDay} reward`}</strong><small>{dailyClaimed ? "Come back tomorrow for the next reward." : `Collect ${dailyAmount} coins. Your login streak is separate from Daily Challenge streaks.`}</small></div>
        <button type="button" className="store-buy" disabled={dailyClaimed} onClick={() => resultMessage(onClaimDailyLogin(), `+${dailyAmount} coins collected`)}>{dailyClaimed ? "COLLECTED" : "COLLECT"}</button>
      </article>

      <section className="store-section" aria-labelledby="star-store-title">
        <div className="store-section-heading"><div><span className="store-eyebrow">STAR STORE</span><h3 id="star-store-title">Spendable stars</h3></div><strong>1 ★ = {ECONOMY_RULES.starCoinCost.toLocaleString()} coins</strong></div>
        <article className="store-item">
          <span className="store-item-art star-art">★</span>
          <div className="store-item-copy"><strong>One star</strong><small>Add one spendable star. Historical level ratings are not changed.</small></div>
          <button type="button" className="store-buy" disabled={economy.coins < ECONOMY_RULES.starCoinCost} onClick={() => resultMessage(onBuyStar(), "One spendable star added.")}>1,000 ◉</button>
        </article>
      </section>

      <section className="store-section" aria-labelledby="cosmetic-store-title">
        <div className="store-section-heading"><div><span className="store-eyebrow">COSMETIC STORE</span><h3 id="cosmetic-store-title">Your visual style</h3></div><strong>5,000 coins each</strong></div>
        {COSMETICS.map((item) => {
          const owned = economy.ownedCosmetics.includes(item.id);
          const equipped = economy.equippedCosmetic === item.id;
          return <article className="store-item" key={item.id}>
            <span className={`store-item-art cosmetic-art ${item.id}`}>✦</span>
            <div className="store-item-copy"><strong>{item.name}</strong><small>{item.description}</small></div>
            {equipped
              ? <span className="store-owned">EQUIPPED</span>
              : owned
                ? <button type="button" className="store-buy secondary" onClick={() => { onEquipCosmetic(item.id); setNotice(item.name + " equipped."); }}>EQUIP</button>
                : <button type="button" className="store-buy" disabled={economy.coins < ECONOMY_RULES.cosmeticCoinCost} onClick={() => resultMessage(onBuyCosmetic(item.id), item.name + " unlocked. Equip it to apply the look.")}>5,000 ◉</button>}
          </article>;
        })}
        <article className="store-item">
          <span className="store-item-art cosmetic-art">✧</span>
          <div className="store-item-copy"><strong>Cosmic Original</strong><small>The original Word Connect look, always available.</small></div>
          {economy.equippedCosmetic === "nebula"
            ? <span className="store-owned">EQUIPPED</span>
            : <button type="button" className="store-buy secondary" onClick={() => { onEquipCosmetic("nebula"); setNotice("Original cosmic look restored."); }}>EQUIP</button>}
        </article>
      </section>

      <section className="store-section" aria-labelledby="booster-store-title">
        <div className="store-section-heading"><div><span className="store-eyebrow">BOOSTER STORE</span><h3 id="booster-store-title">Power-ups</h3></div><strong>10,000 coins each</strong></div>
        <article className="store-item">
          <span className="store-item-art booster-art">✦</span>
          <div className="store-item-copy"><strong>Automatic word reveal</strong><small>Stores one use. Activate during a Solo puzzle to reveal one required answer.</small><small className="store-stock">IN INVENTORY: {economy.boosterInventory["automatic-required-answer"] ?? 0}</small></div>
          <button type="button" className="store-buy" disabled={economy.coins < ECONOMY_RULES.boosterCoinCost} onClick={() => resultMessage(onBuyBooster(), "Booster added to your inventory.")}>10,000 ◉</button>
        </article>
      </section>

      {notice && <p className="store-notice" role="status">{notice}</p>}
      <p className="store-footnote">Coins, gems, credits and stars are tracked separately. Store purchases are saved on this device. No ads are required to earn or spend coins.</p>
    </section>
  );
}
