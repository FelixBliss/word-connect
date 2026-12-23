import { useState } from "react";
import { CosmosStars } from "../components/CosmosStars";
import { ModeIcon } from "../components/ModeIcon";
import { HouseRewardedAd } from "../components/TemporaryAds";
import {
  ECONOMY_RULES,
  STORE_TEST_MODE,
  type EconomyResult,
  type EconomyState,
} from "../features/economy/economy";
import "./modes.css";
import "./store-redesign.css";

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
  { id: "solar", name: "Solar Flare", description: "Warm gold tones", swatch: "solar" },
  { id: "aurora", name: "Aurora Drift", description: "Cool blue and violet", swatch: "aurora" },
];

function CoinMark({ size = 22 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="store-coin" cx="38%" cy="32%" r="72%"><stop offset="0" stopColor="#fff6c2"/><stop offset=".5" stopColor="#ffc83a"/><stop offset="1" stopColor="#c46d08"/></radialGradient></defs><circle cx="32" cy="36" r="26" fill="#8a4a05"/><circle cx="32" cy="32" r="26" fill="url(#store-coin)" stroke="#fff3a0" strokeWidth="2"/><circle cx="32" cy="32" r="18" fill="none" stroke="#d98414" strokeWidth="3"/></svg>;
}
function StarMark({ size = 24 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6l8 17 18 2-14 12 4 18-16-9-16 9 4-18L6 25l18-2z" fill="#f3b020" stroke="#8a4a05" strokeWidth="2" strokeLinejoin="round"/></svg>;
}
function GemMark({ size = 28 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 64 56" aria-hidden="true"><polygon points="32,4 56,20 32,52 8,20" fill="#20c7f0" stroke="#0b4a8a" strokeWidth="2" strokeLinejoin="round"/><path d="M8 20h48M32 4l-10 16 10 32 10-32z" fill="none" stroke="#e6fbff" strokeWidth="1.5" opacity=".7"/></svg>;
}
function ChestMark() {
  return <svg viewBox="0 0 96 80" role="img" aria-label="Treasure chest"><ellipse cx="48" cy="76" rx="38" ry="4" fill="#000" opacity=".3"/><path d="M10 40Q10 12 48 12Q86 12 86 40Z" fill="#9c4b25" stroke="#3a1608" strokeWidth="2"/><rect x="8" y="38" width="80" height="36" rx="5" fill="#8d3d1d" stroke="#3a1608" strokeWidth="2"/><rect x="8" y="36" width="80" height="6" fill="#f3b020" stroke="#8a4a05"/><rect x="20" y="12" width="7" height="62" fill="#f3b020"/><rect x="69" y="12" width="7" height="62" fill="#f3b020"/><rect x="42" y="40" width="12" height="14" rx="2" fill="#f3b020" stroke="#8a4a05"/><circle cx="48" cy="44" r="3" fill="#5a2a05"/></svg>;
}
function Price({ amount }: { amount: string }) {
  return <>{STORE_TEST_MODE ? "FREE · TEST" : <>{amount}<CoinMark size={18}/></>}</>;
}

export function StoreScreen({
  economy, credits, today, onBack, onBuyStar, onBuyCredits, onBuyBooster,
  onBuyCosmetic, onEquipCosmetic, onClaimDailyLogin, rewardedAdsAvailable, onClaimRewardedAd,
}: StoreScreenProps) {
  const [notice, setNotice] = useState("");
  const dailyClaimed = economy.loginClaimedDates.includes(today);
  const yesterday = new Date(`${today}T00:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const nextLoginDay = economy.loginLastClaimDate === yesterday.toISOString().slice(0, 10)
    ? economy.loginCycleDay % 7 + 1 : 1;
  const dailyAmount = ECONOMY_RULES.dailyLoginCoins[nextLoginDay - 1];
  const collectedDays = dailyClaimed ? nextLoginDay : nextLoginDay - 1;
  const boosterCount = economy.boosterInventory["automatic-required-answer"] ?? 0;
  const starsTowardNextCredit = Math.max(0, economy.unclaimedStars - economy.starCreditsClaimed * 50);
  const starProgress = Math.min(50, starsTowardNextCredit);
  const canClaimStarCredit = starsTowardNextCredit >= 50;

  const resultMessage = (result: EconomyResult, success: string) => {
    setNotice(result.ok ? success : result.reason === "insufficient-coins"
      ? "You need more coins for this purchase."
      : result.reason === "insufficient-stars"
        ? "Earn 50 more stars to unlock your next credit."
        : result.reason === "already-owned"
          ? "You already own this item."
          : result.reason === "already-purchased-this-session"
            ? "You can buy this booster only once per game session."
            : "That action is not available right now.");
  };

  return (
    <section className="modes store-screen cosmic-store" aria-labelledby="store-title">
      <CosmosStars />
      <header className="cosmic-store-header">
        <button type="button" className="cosmic-store-back" aria-label="Back to home" onClick={onBack}><ModeIcon id="back" size={22}/></button>
        <h2 id="store-title">Store</h2>
      </header>

      <section className="cosmic-wallet" aria-label={`${economy.coins} coins, ${economy.unclaimedStars} stars and ${credits} credits`}>
        <div className="cosmic-wallet-pill"><CoinMark/><strong>{economy.coins.toLocaleString()}</strong></div>
        <div className="cosmic-wallet-pill"><StarMark/><strong>{economy.unclaimedStars.toLocaleString()}</strong></div>
        <div className="cosmic-wallet-pill"><GemMark/><strong>{credits.toLocaleString()}</strong></div>
      </section>

      <section className="cosmic-store-card daily-card">
        <div className="daily-top">
          <div className="daily-copy"><strong>Daily login</strong><small>{dailyClaimed ? "Today's reward collected" : `Day ${nextLoginDay} reward: ${dailyAmount} coins`}</small></div>
          <div className="chest-art"><ChestMark/></div>
        </div>
        <div className="login-days" aria-label={`Login cycle: ${collectedDays} of 7 days collected`}>
          {ECONOMY_RULES.dailyLoginCoins.map((amount, index) => {
            const day = index + 1;
            const state = day <= collectedDays ? "done" : day === nextLoginDay ? "on" : "";
            return <div key={day} className={`login-day ${state}`}><b>D{day}</b><span>{amount}</span></div>;
          })}
        </div>
        <button type="button" className="cosmic-green full" disabled={dailyClaimed} onClick={() => resultMessage(onClaimDailyLogin(), `+${dailyAmount} coins collected`)}>
          {dailyClaimed ? "Collected" : `Collect ${dailyAmount}`} <CoinMark size={20}/>
        </button>
      </section>

      <section className="cosmic-store-card ad-reward-wrap">
        <div className="ad-reward-symbol"><CoinMark size={38}/></div>
        <div className="ad-reward-copy"><strong>Earn 500 coins</strong><small>Watch a short spotlight.</small></div>
        <HouseRewardedAd available={rewardedAdsAvailable} onComplete={onClaimRewardedAd}/>
      </section>

      <div className="cosmic-section-title"><h3>Boosters</h3></div>
      <section className="cosmic-store-card cosmic-product featured-product">
        <div className="product-art orb-art"><span>ϟ</span></div>
        <strong>Auto word reveal</strong>
        <small>Reveals one answer in a Solo puzzle. Owned: {boosterCount}</small>
        <button type="button" className="cosmic-green full" onClick={() => resultMessage(onBuyBooster(), "Booster added to your inventory.")}><Price amount="10,000"/></button>
      </section>

      <div className="cosmic-section-title"><h3>Credits</h3><span>1 credit = 1,000 coins</span></div>
      <div className="cosmic-product-grid">
        <section className="cosmic-store-card cosmic-product">
          <div className="product-art gem-art"><GemMark size={52}/></div>
          <strong>1 credit</strong><small>Hint, Reshuffle, Word Meaning</small>
          <button type="button" className="cosmic-green full" onClick={() => resultMessage(onBuyCredits(1), "1 credit added.")}><Price amount="1,000"/></button>
        </section>
        <section className="cosmic-store-card cosmic-product">
          <span className="bundle-ribbon">BUNDLE</span>
          <div className="product-art coin-stack"><CoinMark size={50}/><CoinMark size={42}/></div>
          <strong>5 credits</strong><small>Bundle for more gameplay</small>
          <button type="button" className="cosmic-green full" onClick={() => resultMessage(onBuyCredits(5), "5 credits added.")}><Price amount="5,000"/></button>
        </section>
      </div>

      <div className="cosmic-section-title"><h3>Convert stars</h3><span>50 stars = 1 credit</span></div>
      <section className="cosmic-store-card cosmic-product star-exchange">
        <div className="product-art star-art"><StarMark size={52}/></div>
        <strong>Claim 1 credit</strong>
        <small>{starProgress} of 50 stars toward your next credit · stars are never spent</small>
        <div className="cosmic-progress" role="progressbar" aria-valuemin={0} aria-valuemax={50} aria-valuenow={starProgress}><i style={{width: `${(starProgress / 50) * 100}%`}}/></div>
        <button type="button" className="cosmic-green full" disabled={!canClaimStarCredit} onClick={() => resultMessage(onBuyStar(), "1 credit claimed. Your stars remain yours.")}>Claim</button>
      </section>

      <div className="cosmic-section-title"><h3>Themes</h3><span>5,000 coins each</span></div>
      <div className="cosmic-product-grid themes-grid">
        {COSMETICS.map((item) => {
          const owned = economy.ownedCosmetics.includes(item.id);
          const equipped = economy.equippedCosmetic === item.id;
          return <section className="cosmic-store-card theme-product" key={item.id}>
            <div className={`theme-swatch ${item.swatch}`}/>
            <strong>{item.name}</strong><small>{item.description}</small>
            {equipped
              ? <span className="theme-equipped"><ModeIcon id="check" size={15}/> Equipped</span>
              : owned
                ? <button type="button" className="cosmic-green full" onClick={() => { onEquipCosmetic(item.id); setNotice(item.name + " equipped."); }}>Equip</button>
                : <button type="button" className="cosmic-green full" onClick={() => resultMessage(onBuyCosmetic(item.id), item.name + " unlocked. Equip it to apply the look.")}><Price amount="5,000"/></button>}
          </section>;
        })}
        <section className="cosmic-store-card theme-product">
          <div className="theme-swatch nebula"/>
          <strong>Cosmic Original</strong><small>The classic look</small>
          {economy.equippedCosmetic === "nebula"
            ? <span className="theme-equipped"><ModeIcon id="check" size={15}/> Equipped</span>
            : <button type="button" className="cosmic-green full" onClick={() => { onEquipCosmetic("nebula"); setNotice("Original cosmic look restored."); }}>Equip</button>}
        </section>
      </div>

      {notice && <p className="cosmic-store-notice" role="status">{notice}</p>}
      <p className="cosmic-store-foot">Coins, credits and earned stars are saved on this device. Earned stars are permanent.</p>
    </section>
  );
}
