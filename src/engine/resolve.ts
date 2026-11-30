/**
 * The core "luck" math of the game. Every outcome in all three markets
 * goes through one of these small functions.
 */
import { Rng, normal, clamp } from './rng';
import { CONFIG } from './config';

/** Elo-style win probability for team A vs team B. */
export function winProbability(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

/**
 * Turn the market's belief q (chance team A wins) into decimal odds for both
 * sides, with the house's cut (vig) baked in. Decimal odds of 2.50 means a
 * $10 bet returns $25 in total if it wins.
 */
export function marketOdds(q: number, vig = CONFIG.sports.vig): [number, number] {
  const qa = clamp(q, 0.05, 0.95);
  const round = (x: number) => Math.round(x * 100) / 100;
  return [round(1 / (qa * (1 + vig))), round(1 / ((1 - qa) * (1 + vig)))];
}

/** Total amount returned for a winning bet (stake included). */
export function oddsToPayout(stake: number, decimalOdds: number): number {
  return Math.round(stake * decimalOdds * 100) / 100;
}

/** Weighted coin flip: true with probability p. */
export function pickWinner(p: number, rng: Rng): boolean {
  return rng() < clamp(p, 0, 1);
}

/**
 * Headlines push a sector's weekly drift up or down, but there is always
 * noise, so good news can still lose money.
 */
export function sentimentToDrift(totalSentiment: number, rng: Rng): number {
  const { driftPerSentiment, sectorNoise } = CONFIG.stocks;
  return totalSentiment * driftPerSentiment + normal(rng, 0, sectorNoise);
}

export type Regime = 'bull' | 'chop' | 'bear';
export const REGIMES: Record<Regime, { mu: number; sd: number; signal: number }> = {
  bull: { mu: 0.045, sd: 0.06, signal: 1 },
  chop: { mu: 0, sd: 0.045, signal: 0 },
  bear: { mu: -0.045, sd: 0.07, signal: -1 },
};

/** Markov step: usually stay in the same mood, sometimes switch. */
export function regimeStep(current: Regime, rng: Rng): Regime {
  if (rng() < CONFIG.crypto.stayChance) return current;
  const others = (Object.keys(REGIMES) as Regime[]).filter((r) => r !== current);
  return others[Math.floor(rng() * others.length)];
}

/** One day of coin returns: regime drift + noise, plus rare crashes and moonshots. */
export function cryptoDayReturn(regime: Regime, rng: Rng): { r: number; event: 'crash' | 'moon' | null } {
  const roll = rng();
  if (roll < CONFIG.crypto.crashChance) return { r: -0.22 - rng() * 0.1, event: 'crash' };
  if (roll < CONFIG.crypto.crashChance + CONFIG.crypto.moonChance) return { r: 0.2 + rng() * 0.15, event: 'moon' };
  const { mu, sd } = REGIMES[regime];
  return { r: clamp(normal(rng, mu, sd), -0.3, 0.3), event: null };
}

/** What a stock position is worth at the end of the week. Can't go below 0. */
export function positionValue(stake: number, side: 1 | -1, leverage: number, weeklyReturn: number): number {
  return Math.max(0, stake * (1 + side * leverage * weeklyReturn));
}
