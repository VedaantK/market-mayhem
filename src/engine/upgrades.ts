/**
 * Upgrades work like Balatro jokers. Each PASSIVE upgrade is a small function
 * that edits a shared Modifiers object; the engine folds every owned passive
 * over the defaults in the order you bought them. ACTIVE upgrades are one-use
 * items you spend on a specific bet or day.
 */
export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary';
export type MarketId = 'sports' | 'crypto' | 'stocks';

export interface Modifiers {
  /** Multiplier on PROFIT (not stake) from winning sports bets. */
  sportsProfitMult: number;
  /** Extra profit multiplier for underdog bets (odds >= 2.2). */
  underdogProfitMult: number;
  /** Added to the true win chance of every sports pick. */
  sportsWinBonus: number;
  /** Show a scout's estimate of the real win chance. */
  scoutReport: boolean;
  /** Bonus cash if every sports bet in a week wins. */
  parlayBonus: number;
  /** Fraction of cash added at week end. */
  interestRate: number;
  /** Flat cash per week (multiplied by week number). */
  weeklyAllowance: number;
  /** Shop price multiplier. */
  shopDiscount: number;
  /** Number of cards in the shop. */
  shopSize: number;
  /** Worst daily crypto loss you can take (e.g. -0.1). null = no cap. */
  cryptoLossCap: number | null;
  /** Multiplier on crypto gains on up days. */
  cryptoGainMult: number;
  /** Multiplier on the noise in the fear/greed meter (lower = more accurate). */
  hintNoise: number;
  /** Whale alerts are never fake. */
  trueWhales: boolean;
  /** Show rumor flags and headline strength. */
  analystCoverage: boolean;
  /** Refund of your worst stock loss. */
  stockLossRefund: number;
  /** Highest leverage allowed on stocks. */
  maxLeverage: number;
  /** Survive one failed week. */
  bailout: boolean;
  /** Percent of crypto value paid if its never sold */
  holdBonus: number;
}

export const DEFAULT_MODIFIERS: Modifiers = {
  sportsProfitMult: 1,
  underdogProfitMult: 1,
  sportsWinBonus: 0,
  scoutReport: false,
  parlayBonus: 0,
  interestRate: 0,
  weeklyAllowance: 0,
  shopDiscount: 1,
  shopSize: 3,
  cryptoLossCap: null,
  cryptoGainMult: 1,
  hintNoise: 1,
  trueWhales: false,
  analystCoverage: false,
  stockLossRefund: 0,
  maxLeverage: 3,
  bailout: false,
  holdBonus: 0
};

export interface UpgradeDef {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  rarity: Rarity;
  kind: 'passive' | 'active';
  /** Price in week 1; grows each week. */
  basePrice: number;
  /** Which market it helps ('any' = always offered). */
  market: MarketId | 'any';
  /** Passive effect. */
  apply?: (m: Modifiers) => Modifiers;
}

export const UPGRADES: UpgradeDef[] = [
  // ---------- passives: sports ----------
  { id: 'underdog_fan', name: 'Underdog Fan', emoji: '🐶', rarity: 'common', kind: 'passive', basePrice: 25, market: 'sports',
    desc: '+30% profit on underdog bets (odds 2.20+).', apply: (m) => ({ ...m, underdogProfitMult: m.underdogProfitMult * 1.3 }) },
  { id: 'scout_report', name: 'Scout Report', emoji: '🔭', rarity: 'uncommon', kind: 'passive', basePrice: 45, market: 'sports',
    desc: "Shows the scout's estimate of each team's real win chance.", apply: (m) => ({ ...m, scoutReport: true }) },
  { id: 'superfan', name: 'Superfan', emoji: '📣', rarity: 'rare', kind: 'passive', basePrice: 80, market: 'sports',
    desc: 'Your cheering helps: +5% win chance on every pick.', apply: (m) => ({ ...m, sportsWinBonus: m.sportsWinBonus + 0.05 }) },
  { id: 'parlay_brain', name: 'Parlay Brain', emoji: '🧠', rarity: 'uncommon', kind: 'passive', basePrice: 35, market: 'sports',
    desc: 'If all your sports bets win (min 2), +$25 x week.', apply: (m) => ({ ...m, parlayBonus: m.parlayBonus + 25 }) },
  { id: 'hot_hand', name: 'Hot Hand', emoji: '🔥', rarity: 'common', kind: 'passive', basePrice: 30, market: 'sports',
    desc: '+15% profit on every winning sports bet.', apply: (m) => ({ ...m, sportsProfitMult: m.sportsProfitMult * 1.15 }) },
  // ---------- passives: economy ----------
  { id: 'piggy_bank', name: 'Piggy Bank', emoji: '🐷', rarity: 'common', kind: 'passive', basePrice: 30, market: 'any',
    desc: '+4% interest on your cash at the end of each week.', apply: (m) => ({ ...m, interestRate: m.interestRate + 0.04 }) },
  { id: 'lucky_penny', name: 'Lucky Penny', emoji: '🪙', rarity: 'common', kind: 'passive', basePrice: 20, market: 'any',
    desc: '+$6 x week number at the end of each week.', apply: (m) => ({ ...m, weeklyAllowance: m.weeklyAllowance + 6 }) },
  { id: 'coupon_clipper', name: 'Coupon Clipper', emoji: '✂️', rarity: 'common', kind: 'passive', basePrice: 20, market: 'any',
    desc: 'Shop prices and rerolls are 25% cheaper.', apply: (m) => ({ ...m, shopDiscount: m.shopDiscount * 0.75 }) },
  { id: 'extra_shelf', name: 'Extra Shelf', emoji: '🗄️', rarity: 'uncommon', kind: 'passive', basePrice: 40, market: 'any',
    desc: 'The shop shows 4 cards instead of 3.', apply: (m) => ({ ...m, shopSize: Math.max(m.shopSize, 4) }) },
  { id: 'golden_goose', name: 'Golden Goose', emoji: '🪿', rarity: 'legendary', kind: 'passive', basePrice: 150, market: 'any',
    desc: '+10% interest on your cash every week.', apply: (m) => ({ ...m, interestRate: m.interestRate + 0.1 }) },
  { id: 'bailout', name: 'Government Bailout', emoji: '🏛️', rarity: 'rare', kind: 'passive', basePrice: 90, market: 'any',
    desc: 'Survive ONE failed week (then it disappears).', apply: (m) => ({ ...m, bailout: true }) },
  // ---------- passives: crypto ----------
  { id: 'diamond_hands', name: 'Diamond Hands', emoji: '💎', rarity: 'uncommon', kind: 'passive', basePrice: 60, market: 'crypto',
    desc: 'Your crypto can never lose more than 10% in a day.', apply: (m) => ({ ...m, cryptoLossCap: Math.max(m.cryptoLossCap ?? -1, -0.1) }) },
  { id: 'whale_watcher', name: 'Whale Watcher', emoji: '🐋', rarity: 'uncommon', kind: 'passive', basePrice: 50, market: 'crypto',
    desc: 'Fear/Greed meter is twice as accurate and whale alerts are never fake.', apply: (m) => ({ ...m, hintNoise: m.hintNoise * 0.5, trueWhales: true }) },
  { id: 'moon_boots', name: 'Moon Boots', emoji: '🚀', rarity: 'rare', kind: 'passive', basePrice: 110, market: 'crypto',
    desc: 'Crypto gains on green days are 30% bigger.', apply: (m) => ({ ...m, cryptoGainMult: m.cryptoGainMult * 1.3 }) },
  { id: 'hold_bonus', name: 'HOLD Bonus', emoji: '✋', rarity: 'uncommon', kind: 'passive', basePrice: 60, market: 'crypto',
    desc: 'If you put money in crypto and never sell all week, get a bonus of 5% of its final value.', apply: (m) => ({ ...m, holdBonus: m.holdBonus + 0.05 }) },
  // ---------- passives: stocks ----------
  { id: 'analyst_coverage', name: 'Analyst Coverage', emoji: '🧐', rarity: 'uncommon', kind: 'passive', basePrice: 60, market: 'stocks',
    desc: 'Flags rumors and shows how strong each headline is.', apply: (m) => ({ ...m, analystCoverage: true }) },
  { id: 'hedge_intern', name: 'Hedge Fund Intern', emoji: '🧑‍💼', rarity: 'common', kind: 'passive', basePrice: 40, market: 'stocks',
    desc: 'Refunds 30% of your worst stock loss each week.', apply: (m) => ({ ...m, stockLossRefund: Math.max(m.stockLossRefund, 0.3) }) },
  { id: 'margin_account', name: 'Margin Account', emoji: '🏦', rarity: 'rare', kind: 'passive', basePrice: 100, market: 'stocks',
    desc: 'Unlocks 5x leverage on stocks. Big wins... or big losses.', apply: (m) => ({ ...m, maxLeverage: 5 }) },
  // ---------- actives (one use) ----------
  { id: 'rigged_ref', name: 'Rigged Ref', emoji: '🦓', rarity: 'common', kind: 'active', basePrice: 20, market: 'sports',
    desc: 'Use on a sports bet: +15% win chance.' },
  { id: 'double_down', name: 'Double Down', emoji: '✌️', rarity: 'uncommon', kind: 'active', basePrice: 30, market: 'sports',
    desc: 'Use on a sports bet: if it wins, profit x2.' },
  { id: 'mulligan', name: 'Mulligan', emoji: '🔁', rarity: 'uncommon', kind: 'active', basePrice: 30, market: 'sports',
    desc: 'Use on a sports bet: if it loses, the game is replayed once.' },
  { id: 'rug_shield', name: 'Rug Shield', emoji: '🛡️', rarity: 'common', kind: 'active', basePrice: 25, market: 'crypto',
    desc: 'Arm during the week: the next crypto day worse than -10% becomes 0%.' },
  { id: 'insider_tip', name: 'Insider Tip', emoji: '🤫', rarity: 'common', kind: 'active', basePrice: 20, market: 'crypto',
    desc: "Use during the week: reveals the market's true mood for tomorrow." },
  { id: 'earnings_leak', name: 'Earnings Leak', emoji: '📄', rarity: 'uncommon', kind: 'active', basePrice: 30, market: 'stocks',
    desc: "Use on Sunday: reveals one sector's true direction this week." },
];

export const UPGRADE_BY_ID: Record<string, UpgradeDef> = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#8ecae6',
  uncommon: '#90e39a',
  rare: '#c77dff',
  legendary: '#ffb703',
};

/** Fold every owned passive over the defaults, in purchase order. */
export function computeModifiers(passiveIds: readonly string[]): Modifiers {
  return passiveIds.reduce((m, id) => UPGRADE_BY_ID[id]?.apply?.(m) ?? m, { ...DEFAULT_MODIFIERS });
}

/** Price of an upgrade in a given week, after discounts. */
export function upgradePrice(def: UpgradeDef, week: number, discount: number, priceGrowth: number): number {
  return Math.max(1, Math.round(def.basePrice * Math.pow(priceGrowth, week - 1) * discount));
}
