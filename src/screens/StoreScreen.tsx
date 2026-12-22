import { useState } from "react";
import { CosmosStars } from "../components/CosmosStars";
import { ModeIcon } from "../components/ModeIcon";
import {
  ECONOMY_RULES,
  STORE_TEST_MODE,
  type EconomyResult,
  type EconomyState,
} from "../features/economy/economy";
import "./modes.css";
import { HouseBanner, HouseRewardedAd } from "../components/TemporaryAds";

type StoreScreenProps = {
  economy: EconomyState;
  credits: number;
  today: string;
  onBack: () => void;
  onBuyStar: () => EconomyResult;
  onBuyCredits: (count: number) => EconomyResult;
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

/** Price label with its coin icon kept outside the text, so the amount stays the button's name. */
function Price({ amount: _amount }: { amount: string }) {
  return <>{STORE_TEST_MODE ? "FREE · TEST" : <>{_amount}<ModeIcon id="coin" size={12} /></>}</>;
}

export function StoreScreen({
  economy,
  credits,
  today,
  onBack,
  onBuyStar,
  onBuyCredits,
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
  // Days of this 7-day cycle already collected: the cycle day when collected today, the day before next otherwise.
  const collectedDays = dailyClaimed ? nextLoginDay : nextLoginDay - 1;
  const boosterCount = economy.boosterInventory["automatic-required-answer"] ?? 0;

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

      <div className="store-wallet" aria-label={`${economy.coins} coins, ${credits} credits and ${economy.unclaimedStars} unclaimed stars`}>
        <div className="store-wallet-card coins"><span className="store-icon"><ModeIcon id="coin" size={22} /></span><strong>{economy.coins.toLocaleString()}</strong><small>COINS</small></div>
        <div className="store-wallet-card stars"><span className="store-icon"><ModeIcon id="star" size={22} /></span><strong>{economy.unclaimedStars.toLocaleString()}</strong><small>UNCLAIMED STARS</small></div>
        <div className="store-wallet-card credits"><span className="store-icon">C</span><strong>{credits.toLocaleString()}</strong><small>CREDITS</small></div>
      </div>

      <HouseBanner placement="store" onAction={() => setNotice("Browse the cosmetic and booster collections below.")} />
      <HouseRewardedAd available={rewardedAdsAvailable} onComplete={onClaimRewardedAd} />

      <article className="store-daily">
        <div className="store-daily-head">
          <span className="store-icon gift"><ModeIcon id="gift" size={22} /></span>
          <div>
            <span className="store-eyebrow">DAILY LOGIN</span>
            <strong>{dailyClaimed ? "Today's reward collected" : `Day ${nextLoginDay} reward`}</strong>
            <small>{dailyClaimed ? "Come back tomorrow for the next reward." : `Collect ${dailyAmount} coins. Your login streak is separate from Daily Challenge streaks.`}</small>
          </div>
          <button type="button" className="store-buy" disabled={dailyClaimed} onClick={() => resultMessage(onClaimDailyLogin(), `+${dailyAmount} coins collected`)}>{dailyClaimed ? "COLLECTED" : "COLLECT"}</button>
        </div>
        <ol className="store-pips" aria-label={`Login cycle: ${collectedDays} of 7 days collected`}>
          {ECONOMY_RULES.dailyLoginCoins.map((coins, index) => {
            const day = index + 1;
            const state = day <= collectedDays ? "done" : day === nextLoginDay ? "next" : "";
            return <li key={day} className={`store-pip ${state}`}>
              <span className="store-pip-day">D{day}</span>
              {state === "done" ? <ModeIcon id="check" size={12} /> : <span className="store-pip-coins">{coins}</span>}
            </li>;
          })}
        </ol>
      </article>

      <section className="store-section" aria-labelledby="booster-store-title">
        <div className="store-section-heading"><div><span className="store-eyebrow">POWER-UPS</span><h3 id="booster-store-title">Boosters</h3></div></div>
        <article className="store-item featured">
          <span className="store-item-art booster-art"><ModeIcon id="bolt" size={24} /></span>
          <div className="store-item-copy">
            <strong>Automatic word reveal</strong>
            <small>Stores one use. Activate during a Solo puzzle to reveal one required answer.</small>
            <small className="store-stock">IN INVENTORY: {boosterCount}</small>
          </div>
          <button type="button" className="store-buy" onClick={() => resultMessage(onBuyBooster(), "Booster added to your inventory.")}><Price amount="10,000" /></button>
        </article>
      </section>

      <section className="store-section" aria-labelledby="credit-store-title">
        <div className="store-section-heading"><div><span className="store-eyebrow">GAMEPLAY CURRENCY</span><h3 id="credit-store-title">Credits</h3></div><strong>{STORE_TEST_MODE ? "FREE DURING TESTING" : "1 credit = 1,000 coins"}</strong></div>
        <article className="store-item"><span className="store-item-art star-art">C</span><div className="store-item-copy"><strong>1 credit</strong><small>Hint, Reshuffle and Word Meaning after each action's free first use.</small></div><button type="button" className="store-buy" onClick={() => resultMessage(onBuyCredits(1), "1 credit added.")}><Price amount="1,000" /></button></article>
        <article className="store-item"><span className="store-item-art star-art">C×5</span><div className="store-item-copy"><strong>5 credits</strong><small>A bundle for more gameplay actions.</small></div><button type="button" className="store-buy" onClick={() => resultMessage(onBuyCredits(5), "5 credits added.")}><Price amount="5,000" /></button></article>
      </section>
      <section className="store-section" aria-labelledby="star-exchange-title">
        <div className="store-section-heading"><div><span className="store-eyebrow">STAR EXCHANGE</span><h3 id="star-exchange-title">Convert earned stars</h3></div><strong>50 stars = 1 credit</strong></div>
        <article className="store-item"><span className="store-item-art star-art"><ModeIcon id="star" size={24} /></span><div className="store-item-copy"><strong>Claim 1 credit</strong><small>Exchange 50 unclaimed stars. Lifetime stars and level ratings stay unchanged.</small></div><button type="button" className="store-buy" disabled={economy.unclaimedStars < 50} onClick={() => resultMessage(onBuyStar(), "50 stars exchanged for 1 credit.")}>CLAIM</button></article>
      </section>

      <section className="store-section" aria-labelledby="cosmetic-store-title">
        <div className="store-section-heading"><div><span className="store-eyebrow">COSMETICS</span><h3 id="cosmetic-store-title">Your visual style</h3></div><strong>{STORE_TEST_MODE ? "ALL FREE DURING TESTING" : "5,000 coins each"}</strong></div>
        <div className="store-grid">
          {COSMETICS.map((item) => {
            const owned = economy.ownedCosmetics.includes(item.id);
            const equipped = economy.equippedCosmetic === item.id;
            return <article className="store-tile" key={item.id}>
              <span className={`store-swatch ${item.id}`} aria-hidden="true" />
              <div className="store-item-copy"><strong>{item.name}</strong><small>{item.description}</small></div>
              {equipped
                ? <span className="store-owned"><ModeIcon id="check" size={11} /> EQUIPPED</span>
                : owned
                  ? <button type="button" className="store-buy secondary" onClick={() => { onEquipCosmetic(item.id); setNotice(item.name + " equipped."); }}>EQUIP</button>
                  : <button type="button" className="store-buy" onClick={() => resultMessage(onBuyCosmetic(item.id), item.name + " unlocked. Equip it to apply the look.")}><Price amount="5,000" /></button>}
            </article>;
          })}
          <article className="store-tile">
            <span className="store-swatch nebula" aria-hidden="true" />
            <div className="store-item-copy"><strong>Cosmic Original</strong><small>The original Word Connect look, always available.</small></div>
            {economy.equippedCosmetic === "nebula"
              ? <span className="store-owned"><ModeIcon id="check" size={11} /> EQUIPPED</span>
              : <button type="button" className="store-buy secondary" onClick={() => { onEquipCosmetic("nebula"); setNotice("Original cosmic look restored."); }}>EQUIP</button>}
          </article>
        </div>
      </section>

      {notice && <p className="store-notice" role="status">{notice}</p>}
      <p className="store-footnote">{STORE_TEST_MODE ? "TEST MODE: Store purchases are free and saved on this device. Normal coin prices will be restored after testing." : "Coins and stars are tracked separately. Store purchases are saved on this device. No ads are required to earn or spend coins."}</p>
    </section>
  );
}
