/**
 * The whole run as one plain object, plus pure functions that move it
 * forward: Sunday shop -> place bets -> simulate Mon..Sat -> pass or bust.
 * No React in here, so every rule can be unit tested.
 */
import { CONFIG, targetForWeek, taxRate } from './config';
import { rngFor, weightedPick, Rng } from './rng';
import { pickWinner, positionValue, Regime } from './resolve';
import { generateMatchups, Matchup } from './sports';
import { generateCryptoWeek, CryptoWeek } from './crypto';
import { generateStockWeek, StockWeek, SectorId, ALL_TICKERS } from './stocks';
import { UPGRADES, UPGRADE_BY_ID, computeModifiers, upgradePrice, MarketId, Modifiers } from './upgrades';

export class GameError extends Error {}

export type SportsBoost = 'rigged_ref' | 'double_down' | 'mulligan';
export interface SportsBet { matchId: string; side: 'home' | 'away'; stake: number; boost?: SportsBoost }
export interface StockPos { symbol: string; side: 1 | -1; stake: number; leverage: number }
export interface ShopOffer { id: string; sold: boolean }

export interface GameResult { matchId: string; homeWon: boolean; bet?: SportsBet; profit: number; replayed: boolean }

export interface SimState {
  /** Days finished so far (0..6). */
  day: number;
  cryptoValue: number;
  cryptoIn: number;
  cryptoOut: number;
  /** Coin prices revealed so far (starts with Sunday's close). */
  cryptoPrices: number[];
  rugShieldArmed: boolean;
  /** Day index whose mood the Insider Tip revealed. */
  insiderDay: number | null;
  games: GameResult[];
  feed: string[];
  sportsPnl: number;
}

export interface WeekLog {
  week: number;
  startCash: number;
  endCash: number;
  target: number;
  sports: number;
  crypto: number;
  stocks: number;
  bonus: number;
  /** Capital gains tax paid (0 or positive). */
  tax: number;
  /** Cash spent (negative) or earned selling in the shop. */
  shop: number;
  passed: boolean;
  bailedOut: boolean;
  newlyUnlocked: MarketId[];
}

export interface RunState {
  seed: number;
  week: number;
  cash: number;
  peak: number;
  passives: string[];
  actives: string[];
  unlocked: MarketId[];
  phase: 'shop' | 'bets' | 'sim' | 'result' | 'gameover';
  shop: { offers: ShopOffer[]; rerolls: number };
  content: { sports: Matchup[]; crypto: CryptoWeek | null; stocks: StockWeek | null };
  bets: { sports: SportsBet[]; cryptoStake: number; stocks: StockPos[] };
  leakedSector: SectorId | null;
  weekStartCash: number;
  sim: SimState | null;
  lastResult: WeekLog | null;
  history: WeekLog[];
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const money = (x: number) => Math.round(x * 100) / 100;
export const fmt = (x: number) => `$${Math.round(x).toLocaleString('en-US')}`;

export function mods(s: RunState): Modifiers {
  return computeModifiers(s.passives);
}

export function unlockedFor(peak: number): MarketId[] {
  return (['sports', 'crypto', 'stocks'] as MarketId[]).filter((m) => peak >= CONFIG.unlock[m]);
}

// ---------------------------------------------------------------- run setup

/**
 * Demo mode (for the video): start with enough cash to unlock crypto and put
 * HOLD Bonus first in the week-1 shop, so it can be shown without grinding.
 */
export const DEMO = { cash: 160, upgradeId: 'hold_bonus' };

export function newRun(seed: number, demo = false): RunState {
  const cash = demo ? DEMO.cash : CONFIG.startingCash;
  const s: RunState = {
    seed,
    week: 1,
    cash,
    peak: cash,
    passives: [],
    actives: [],
    unlocked: unlockedFor(cash),
    phase: 'shop',
    shop: { offers: [], rerolls: 0 },
    content: { sports: [], crypto: null, stocks: null },
    bets: { sports: [], cryptoStake: 0, stocks: [] },
    leakedSector: null,
    weekStartCash: cash,
    sim: null,
    lastResult: null,
    history: [],
  };
  const first = startWeek(s);
  if (demo) {
    const rest = first.shop.offers.filter((o) => o.id !== DEMO.upgradeId);
    first.shop.offers = [{ id: DEMO.upgradeId, sold: false }, ...rest].slice(0, first.shop.offers.length);
  }
  return first;
}

export function startWeek(prev: RunState): RunState {
  const s = clone(prev);
  const rng = rngFor(s.seed, 'week', s.week);
  s.content = {
    sports: generateMatchups(rng, s.week),
    crypto: s.unlocked.includes('crypto') ? generateCryptoWeek(rng) : null,
    stocks: s.unlocked.includes('stocks') ? generateStockWeek(rng) : null,
  };
  s.bets = { sports: [], cryptoStake: 0, stocks: [] };
  s.leakedSector = null;
  s.sim = null;
  s.weekStartCash = s.cash;
  s.shop = { offers: rollShop(s, rngFor(s.seed, 'shop', s.week, 0)), rerolls: 0 };
  s.phase = 'shop';
  return s;
}

// ---------------------------------------------------------------- shop

export function targetFor(s: RunState) {
  return targetForWeek(s.week);
}

function rollShop(s: RunState, rng: Rng): ShopOffer[] {
  const m = mods(s);
  const pool = UPGRADES.filter(
    (u) => (u.market === 'any' || s.unlocked.includes(u.market)) && !(u.kind === 'passive' && s.passives.includes(u.id)),
  );
  const offers: ShopOffer[] = [];
  const taken = new Set<string>();
  for (let i = 0; i < m.shopSize && taken.size < pool.length; i++) {
    const rarity = weightedPick(rng, CONFIG.rarityWeights);
    let choices = pool.filter((u) => u.rarity === rarity && !taken.has(u.id));
    if (choices.length === 0) choices = pool.filter((u) => !taken.has(u.id));
    const u = choices[Math.floor(rng() * choices.length)];
    taken.add(u.id);
    offers.push({ id: u.id, sold: false });
  }
  return offers;
}

export function priceOf(s: RunState, id: string): number {
  return upgradePrice(UPGRADE_BY_ID[id], s.week, mods(s).shopDiscount, CONFIG.priceGrowth);
}

export function rerollCost(s: RunState): number {
  return Math.round(CONFIG.rerollBase * Math.pow(CONFIG.priceGrowth, s.week - 1) * (1 + s.shop.rerolls) * mods(s).shopDiscount);
}

export function buyUpgrade(prev: RunState, offerIndex: number): RunState {
  const s = clone(prev);
  const offer = s.shop.offers[offerIndex];
  if (!offer || offer.sold) throw new GameError('That card is already sold.');
  const def = UPGRADE_BY_ID[offer.id];
  const price = priceOf(s, def.id);
  if (price > s.cash) throw new GameError(`You need ${fmt(price)} for ${def.name}.`);
  if (def.kind === 'passive' && s.passives.length >= CONFIG.passiveSlots)
    throw new GameError('Passive slots are full. Sell one first (tap it).');
  if (def.kind === 'active' && s.actives.length >= CONFIG.activeSlots)
    throw new GameError('Item slots are full. Use or sell one first.');
  s.cash = money(s.cash - price);
  offer.sold = true;
  (def.kind === 'passive' ? s.passives : s.actives).push(def.id);
  return s;
}

/** Sell an owned upgrade back for half its current price. */
export function sellUpgrade(prev: RunState, kind: 'passive' | 'active', index: number): RunState {
  const s = clone(prev);
  const list = kind === 'passive' ? s.passives : s.actives;
  const id = list[index];
  if (!id) throw new GameError('Nothing to sell there.');
  const refund = Math.floor(upgradePrice(UPGRADE_BY_ID[id], s.week, 1, CONFIG.priceGrowth) / 2);
  list.splice(index, 1);
  s.cash = money(s.cash + refund);
  return s;
}

export function reroll(prev: RunState): RunState {
  const cost = rerollCost(prev);
  if (cost > prev.cash) throw new GameError(`A reroll costs ${fmt(cost)}.`);
  const s = clone(prev);
  s.cash = money(s.cash - cost);
  s.shop.rerolls += 1;
  s.shop.offers = rollShop(s, rngFor(s.seed, 'shop', s.week, s.shop.rerolls));
  return s;
}

export function goToBets(prev: RunState): RunState {
  return { ...prev, phase: 'bets' };
}

// ---------------------------------------------------------------- bets

export function totalStaked(s: RunState): number {
  return (
    s.bets.sports.reduce((a, b) => a + b.stake, 0) + s.bets.cryptoStake + s.bets.stocks.reduce((a, b) => a + b.stake, 0)
  );
}

function checkStake(stake: number) {
  if (!Number.isFinite(stake) || stake <= 0) throw new GameError('Bets must be more than $0.');
}

function ensureAffordable(s: RunState) {
  if (totalStaked(s) > s.cash + 1e-9) throw new GameError(`You only have ${fmt(s.cash)} to bet with.`);
}

function countActive(s: RunState, id: string) {
  return s.actives.filter((a) => a === id).length;
}

export function setSportsBet(prev: RunState, bet: SportsBet): RunState {
  checkStake(bet.stake);
  if (!prev.content.sports.some((m) => m.id === bet.matchId)) throw new GameError('That game does not exist.');
  const s = clone(prev);
  s.bets.sports = s.bets.sports.filter((b) => b.matchId !== bet.matchId);
  s.bets.sports.push({ ...bet, stake: money(bet.stake) });
  if (bet.boost) {
    const used = s.bets.sports.filter((b) => b.boost === bet.boost).length;
    if (used > countActive(s, bet.boost)) throw new GameError(`You don't have a spare ${UPGRADE_BY_ID[bet.boost].name}.`);
  }
  ensureAffordable(s);
  return s;
}

export function removeSportsBet(prev: RunState, matchId: string): RunState {
  const s = clone(prev);
  s.bets.sports = s.bets.sports.filter((b) => b.matchId !== matchId);
  return s;
}

export function setCryptoStake(prev: RunState, stake: number): RunState {
  if (!prev.content.crypto) throw new GameError('Crypto is still locked.');
  if (stake !== 0) checkStake(stake);
  const s = clone(prev);
  s.bets.cryptoStake = money(stake);
  ensureAffordable(s);
  return s;
}

export function setStockPos(prev: RunState, pos: StockPos): RunState {
  if (!prev.content.stocks) throw new GameError('Stocks are still locked.');
  checkStake(pos.stake);
  if (!ALL_TICKERS.some((t) => t.symbol === pos.symbol)) throw new GameError('Unknown ticker.');
  const max = mods(prev).maxLeverage;
  if (pos.leverage < 1 || pos.leverage > max) throw new GameError(`Max leverage is ${max}x.`);
  const s = clone(prev);
  s.bets.stocks = s.bets.stocks.filter((p) => p.symbol !== pos.symbol);
  s.bets.stocks.push({ ...pos, stake: money(pos.stake) });
  ensureAffordable(s);
  return s;
}

export function removeStockPos(prev: RunState, symbol: string): RunState {
  const s = clone(prev);
  s.bets.stocks = s.bets.stocks.filter((p) => p.symbol !== symbol);
  return s;
}

function consumeActive(s: RunState, id: string) {
  const i = s.actives.indexOf(id);
  if (i < 0) throw new GameError(`You don't have ${UPGRADE_BY_ID[id].name}.`);
  s.actives.splice(i, 1);
}

export function useEarningsLeak(prev: RunState, sector: SectorId): RunState {
  if (!prev.content.stocks) throw new GameError('Stocks are still locked.');
  const s = clone(prev);
  consumeActive(s, 'earnings_leak');
  s.leakedSector = sector;
  return s;
}

// ---------------------------------------------------------------- the week

export function startSim(prev: RunState): RunState {
  const s = clone(prev);
  ensureAffordable(s);
  for (const b of s.bets.sports) if (b.boost) consumeActive(s, b.boost);
  s.cash = money(s.cash - totalStaked(s));
  const c = s.content.crypto;
  s.sim = {
    day: 0,
    cryptoValue: s.bets.cryptoStake,
    cryptoIn: s.bets.cryptoStake,
    cryptoOut: 0,
    cryptoPrices: c ? [c.history[c.history.length - 1]] : [],
    rugShieldArmed: false,
    insiderDay: null,
    games: [],
    feed: ['🔔 Markets open! Good luck this week.'],
    sportsPnl: 0,
  };
  s.phase = 'sim';
  return s;
}

function needSim(s: RunState): SimState {
  if (!s.sim || s.phase !== 'sim') throw new GameError('The week is not running.');
  return s.sim;
}

export function cryptoBuy(prev: RunState, amount: number): RunState {
  const s = clone(prev);
  const sim = needSim(s);
  if (!s.content.crypto) throw new GameError('Crypto is still locked.');
  checkStake(amount);
  if (amount > s.cash + 1e-9) throw new GameError(`You only have ${fmt(s.cash)} in cash.`);
  s.cash = money(s.cash - amount);
  sim.cryptoValue = money(sim.cryptoValue + amount);
  sim.cryptoIn = money(sim.cryptoIn + amount);
  return s;
}

export function cryptoSell(prev: RunState, fraction: number): RunState {
  const s = clone(prev);
  const sim = needSim(s);
  if (sim.cryptoValue <= 0) throw new GameError('You have no crypto to sell.');
  const out = money(sim.cryptoValue * Math.min(1, Math.max(0, fraction)));
  sim.cryptoValue = money(sim.cryptoValue - out);
  sim.cryptoOut = money(sim.cryptoOut + out);
  s.cash = money(s.cash + out);
  return s;
}

export function armRugShield(prev: RunState): RunState {
  const s = clone(prev);
  const sim = needSim(s);
  if (sim.rugShieldArmed) throw new GameError('Rug Shield is already armed.');
  consumeActive(s, 'rug_shield');
  sim.rugShieldArmed = true;
  return s;
}

export function useInsiderTip(prev: RunState): RunState {
  const s = clone(prev);
  const sim = needSim(s);
  if (!s.content.crypto) throw new GameError('Crypto is still locked.');
  consumeActive(s, 'insider_tip');
  sim.insiderDay = sim.day;
  return s;
}

/** The real mood for the next day, if the Insider Tip revealed it. */
export function revealedMood(s: RunState): Regime | null {
  if (!s.sim || s.sim.insiderDay !== s.sim.day || !s.content.crypto) return null;
  return s.content.crypto.days[s.sim.day]?.regime ?? null;
}

/** Simulate one day (Mon..Sat). After Saturday the week is settled. */
export function advanceDay(prev: RunState): RunState {
  const s = clone(prev);
  const sim = needSim(s);
  const d = sim.day;
  const m = mods(s);
  const rng = rngFor(s.seed, 'sim', s.week, d);
  const dayName = CONFIG.days[d];

  // --- crypto
  const c = s.content.crypto;
  if (c) {
    const day = c.days[d];
    const last = sim.cryptoPrices[sim.cryptoPrices.length - 1];
    sim.cryptoPrices.push(Math.round(last * (1 + day.r) * 100) / 100);
    let r = day.r;
    if (sim.cryptoValue > 0) {
      if (day.event === 'crash') sim.feed.push(`💥 ${dayName}: $${c.coin.symbol} got rug-pulled! (${Math.round(day.r * 100)}%)`);
      if (day.event === 'moon') sim.feed.push(`🌕 ${dayName}: $${c.coin.symbol} is going to the moon! (+${Math.round(day.r * 100)}%)`);
      if (sim.rugShieldArmed && r < -0.1) {
        r = 0;
        sim.rugShieldArmed = false;
        sim.feed.push('🛡️ Rug Shield blocked the drop!');
      }
      if (r < 0 && m.cryptoLossCap !== null && r < m.cryptoLossCap) {
        r = m.cryptoLossCap;
        sim.feed.push('💎 Diamond Hands held strong.');
      }
      if (r > 0) r *= m.cryptoGainMult;
      sim.cryptoValue = money(sim.cryptoValue * (1 + r));
      if (!day.event) sim.feed.push(`${r >= 0 ? '🟢' : '🔴'} ${dayName}: your $${c.coin.symbol} ${r >= 0 ? '+' : ''}${Math.round(r * 100)}% → ${fmt(sim.cryptoValue)}`);
    }
  }

  // --- sports games played today
  for (const match of s.content.sports.filter((g) => g.day === d)) {
    const bet = s.bets.sports.find((b) => b.matchId === match.id);
    if (!bet) {
      sim.games.push({ matchId: match.id, homeWon: pickWinner(match.trueHomeP, rng), profit: 0, replayed: false });
      continue;
    }
    const baseP = bet.side === 'home' ? match.trueHomeP : 1 - match.trueHomeP;
    const p = baseP + m.sportsWinBonus + (bet.boost === 'rigged_ref' ? 0.15 : 0);
    let won = pickWinner(p, rng);
    let replayed = false;
    if (!won && bet.boost === 'mulligan') {
      replayed = true;
      won = pickWinner(p, rng);
    }
    const odds = bet.side === 'home' ? match.odds[0] : match.odds[1];
    let profit = -bet.stake;
    if (won) {
      const mult = m.sportsProfitMult * (odds >= 2.2 ? m.underdogProfitMult : 1) * (bet.boost === 'double_down' ? 2 : 1);
      profit = money(bet.stake * (odds - 1) * mult);
      s.cash = money(s.cash + bet.stake + profit);
    }
    sim.sportsPnl = money(sim.sportsPnl + profit);
    const picked = bet.side === 'home' ? match.home.team : match.away.team;
    sim.feed.push(
      `${won ? '✅' : '❌'} ${dayName}: ${picked.emoji} ${picked.name} ${won ? 'WON' : 'lost'}${replayed ? ' (after a Mulligan)' : ''} ${won ? '+' + fmt(profit) : '-' + fmt(bet.stake)}`,
    );
    sim.games.push({ matchId: match.id, homeWon: bet.side === 'home' ? won : !won, bet, profit, replayed });
  }

  sim.day += 1;
  if (sim.day >= CONFIG.days.length) return finishWeek(s);
  return s;
}

/** Saturday close: cash out everything, pay bonuses, check the target. */
export function finishWeek(prev: RunState): RunState {
  const s = clone(prev);
  const sim = needSim(s);
  const m = mods(s);
  const target = targetFor(s);
  let bonus = 0;

  // crypto auto-sells at the Saturday close
  const cryptoPnl = money(sim.cryptoOut + sim.cryptoValue - sim.cryptoIn);
  s.cash = money(s.cash + sim.cryptoValue);
  if (m.holdBonus > 0 && sim.cryptoIn > 0 && sim.cryptoOut === 0) {
    bonus += sim.cryptoValue * m.holdBonus;}
  sim.cryptoValue = 0;

  // stocks settle
  let stocksPnl = 0;
  let worstLoss = 0;
  for (const p of s.bets.stocks) {
    const value = positionValue(p.stake, p.side, p.leverage, s.content.stocks?.returns[p.symbol] ?? 0);
    s.cash = money(s.cash + value);
    stocksPnl += value - p.stake;
    worstLoss = Math.min(worstLoss, value - p.stake);
  }
  if (worstLoss < 0 && m.stockLossRefund > 0) bonus += -worstLoss * m.stockLossRefund;

  // sports parlay bonus
  const betGames = sim.games.filter((g) => g.bet);
  if (m.parlayBonus > 0 && betGames.length >= 2 && betGames.every((g) => g.profit > 0)) bonus += m.parlayBonus * s.week;

  // interest + allowance + the weekly paycheck
  bonus += (s.cash + bonus) * m.interestRate + m.weeklyAllowance * s.week + CONFIG.paycheck;
  bonus = money(bonus);
  s.cash = money(s.cash + bonus);

  // capital gains tax on this week's trading profit
  const gains = sim.sportsPnl + cryptoPnl + stocksPnl;
  const tax = gains > 0 ? money(gains * taxRate(s.week)) : 0;
  if (tax > 0) {
    s.cash = money(s.cash - tax);
    sim.feed.push(`🏛️ Capital gains tax (${Math.round(taxRate(s.week) * 100)}%): -${fmt(tax)}`);
  }

  let passed = s.cash >= target;
  let bailedOut = false;
  if (!passed && m.bailout) {
    passed = true;
    bailedOut = true;
    s.passives = s.passives.filter((id) => id !== 'bailout');
    s.cash = Math.max(s.cash, target);
  }

  s.peak = Math.max(s.peak, s.cash);
  const before = s.unlocked;
  s.unlocked = unlockedFor(s.peak);
  const log: WeekLog = {
    week: s.week,
    startCash: s.weekStartCash,
    endCash: s.cash,
    target,
    sports: sim.sportsPnl,
    crypto: cryptoPnl,
    stocks: money(stocksPnl),
    bonus,
    tax,
    shop: money(s.cash - s.weekStartCash - sim.sportsPnl - cryptoPnl - stocksPnl - bonus + tax),
    passed,
    bailedOut,
    newlyUnlocked: s.unlocked.filter((u) => !before.includes(u)),
  };
  s.lastResult = log;
  s.history.push(log);
  s.phase = passed ? 'result' : 'gameover';
  return s;
}

export function nextWeek(prev: RunState): RunState {
  if (prev.phase !== 'result') throw new GameError('Finish this week first.');
  return startWeek({ ...prev, week: prev.week + 1 });
}

/** Developer shortcut (only shown in dev builds): add cash and unlock markets. */
export function devBoost(prev: RunState, amount = 500): RunState {
  if (prev.phase !== 'shop') throw new GameError('Use this on Sunday.');
  const s = clone(prev);
  s.cash = money(s.cash + amount);
  s.peak = Math.max(s.peak, s.cash);
  s.unlocked = unlockedFor(s.peak);
  const offers = s.shop;
  const fresh = startWeek(s);
  fresh.shop = offers;
  fresh.weekStartCash = prev.weekStartCash + amount;
  return fresh;
}
