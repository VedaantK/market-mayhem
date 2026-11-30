/**
 * Crypto: a hidden market "mood" (bull / chop / bear) drives the coin.
 * You never see the mood directly, only noisy hints: a Fear & Greed meter
 * and the occasional whale alert. The skill is reading the hints and timing
 * when to hold, buy more, or sell.
 */
import { Rng, normal, pick, clamp } from './rng';
import { CONFIG } from './config';
import { Regime, REGIMES, regimeStep, cryptoDayReturn } from './resolve';

export const COINS = [
  { symbol: 'DOGGO', emoji: '🐕', color: '#f4a261' },
  { symbol: 'MOONCAT', emoji: '🐈', color: '#c77dff' },
  { symbol: 'BANANA', emoji: '🍌', color: '#ffd166' },
  { symbol: 'FROG', emoji: '🐸', color: '#57cc99' },
  { symbol: 'YOLO', emoji: '🎲', color: '#ef476f' },
] as const;

export interface CryptoDay {
  regime: Regime;
  r: number;
  event: 'crash' | 'moon' | null;
  /** Raw noise for the fear/greed meter (scaled by upgrades when shown). */
  hintZ: number;
  /** A whale alert shows up before this day (true = real regime change). */
  whale: 'real' | 'fake' | null;
}

export interface CryptoWeek {
  coin: (typeof COINS)[number];
  /** Past prices shown on Sunday so the chart has context. */
  history: number[];
  /** Hidden: the 6 days Mon..Sat. */
  days: CryptoDay[];
}

export function generateCryptoWeek(rng: Rng): CryptoWeek {
  const coin = pick(rng, COINS);
  let regime: Regime = pick(rng, ['bull', 'chop', 'bear'] as Regime[]);
  let price = 100;
  const history = [price];
  for (let i = 0; i < CONFIG.crypto.historyDays; i++) {
    regime = regimeStep(regime, rng);
    price *= 1 + cryptoDayReturn(regime, rng).r;
    history.push(Math.round(price * 100) / 100);
  }
  const days: CryptoDay[] = [];
  for (let d = 0; d < CONFIG.days.length; d++) {
    const next = regimeStep(regime, rng);
    const changed = next !== regime;
    let whale: CryptoDay['whale'] = null;
    if (changed && rng() < 0.6) whale = 'real';
    else if (!changed && rng() < 0.12) whale = 'fake';
    regime = next;
    const { r, event } = cryptoDayReturn(regime, rng);
    days.push({ regime, r, event, hintZ: normal(rng), whale });
  }
  return { coin, history, days };
}

/** Fear & Greed reading (0 = extreme fear, 100 = extreme greed) about the NEXT day. */
export function fearGreed(day: CryptoDay, hintNoise: number): number {
  return Math.round(clamp(50 + 25 * REGIMES[day.regime].signal + day.hintZ * 18 * hintNoise, 1, 99));
}

export function fearGreedLabel(v: number): string {
  if (v < 25) return 'Extreme Fear';
  if (v < 45) return 'Fear';
  if (v <= 55) return 'Meh';
  if (v <= 75) return 'Greed';
  return 'Extreme Greed';
}
