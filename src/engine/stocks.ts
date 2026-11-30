/**
 * Stocks: four sectors, each moved by the week's headlines. Positive
 * headlines make a sector more LIKELY to rise, never certain. Some headlines
 * are just rumors with no real effect.
 */
import { Rng, normal, pick, sample, randInt } from './rng';
import { CONFIG } from './config';
import { sentimentToDrift } from './resolve';

export type SectorId = 'tech' | 'energy' | 'health' | 'retail';

export const SECTORS: Record<SectorId, { name: string; emoji: string; color: string; tickers: { symbol: string; name: string }[] }> = {
  tech: { name: 'Tech', emoji: '💻', color: '#4cc9f0', tickers: [{ symbol: 'BYTE', name: 'ByteBox' }, { symbol: 'CHIPZ', name: 'Chipz Inc' }] },
  energy: { name: 'Energy', emoji: '⚡', color: '#ffd166', tickers: [{ symbol: 'WATT', name: 'Wattson Power' }, { symbol: 'OYL', name: 'Oyl & Co' }] },
  health: { name: 'Health', emoji: '💊', color: '#ef476f', tickers: [{ symbol: 'PILL', name: 'PillPal' }, { symbol: 'DOCC', name: 'DocCo' }] },
  retail: { name: 'Retail', emoji: '🛍️', color: '#06d6a0', tickers: [{ symbol: 'MALL', name: 'MegaMall' }, { symbol: 'SNAK', name: 'Snakville Foods' }] },
};
export const SECTOR_IDS = Object.keys(SECTORS) as SectorId[];
export const ALL_TICKERS = SECTOR_IDS.flatMap((s) => SECTORS[s].tickers.map((t) => ({ ...t, sector: s })));

/** {S} = sector name, {T} = a company in it. Sentiment from -2 (awful) to +2 (amazing). */
const TEMPLATES: { text: string; s: number }[] = [
  { text: '{T} SMASHES earnings, raises guidance 🚀', s: 2 },
  { text: 'Government announces giant {S} subsidy package', s: 2 },
  { text: '{T} CEO teases "game-changing" product', s: 1 },
  { text: 'Analysts upgrade the whole {S} sector', s: 1 },
  { text: 'Consumers say they love {S} right now', s: 1 },
  { text: '{T} hires new CFO', s: 0 },
  { text: '{S} stocks "fairly valued", says sleepy analyst', s: 0 },
  { text: '{T} misses earnings by a mile', s: -2 },
  { text: 'New regulations target the {S} sector', s: -2 },
  { text: '{T} recalls products after embarrassing glitch', s: -1 },
  { text: 'Supply chain hiccups hit {S} companies', s: -1 },
  { text: 'Big investor dumps {S} shares', s: -1 },
];

export interface Headline {
  text: string;
  sector: SectorId;
  sentiment: number;
  /** Hidden: rumors have no real effect. */
  rumor: boolean;
}

export interface StockWeek {
  headlines: Headline[];
  /** Hidden: each sector's real weekly drift. */
  sectorDrift: Record<SectorId, number>;
  /** Hidden: each ticker's real weekly return. */
  returns: Record<string, number>;
  /** Hidden: each ticker's price path, index 0 = Sunday close, then Mon..Sat. */
  paths: Record<string, number[]>;
}

export function generateStockWeek(rng: Rng): StockWeek {
  const { headlinesPerWeek, rumorChance, stockNoise } = CONFIG.stocks;
  const headlines: Headline[] = Array.from({ length: headlinesPerWeek }, () => {
    const sector = pick(rng, SECTOR_IDS);
    const tpl = pick(rng, TEMPLATES);
    const company = pick(rng, SECTORS[sector].tickers);
    return {
      text: tpl.text.replace('{S}', SECTORS[sector].name).replace('{T}', company.name),
      sector,
      sentiment: tpl.s,
      rumor: rng() < rumorChance,
    };
  });
  const sectorDrift = {} as Record<SectorId, number>;
  for (const s of SECTOR_IDS) {
    const total = headlines.filter((h) => h.sector === s && !h.rumor).reduce((a, h) => a + h.sentiment, 0);
    sectorDrift[s] = sentimentToDrift(total, rng);
  }
  const returns: Record<string, number> = {};
  const paths: Record<string, number[]> = {};
  for (const t of ALL_TICKERS) {
    const R = sectorDrift[t.sector] + normal(rng, 0, stockNoise);
    returns[t.symbol] = R;
    paths[t.symbol] = pricePath(rng, randInt(rng, 20, 180), R, CONFIG.days.length);
  }
  return { headlines, sectorDrift, returns, paths };
}

/** A wiggly daily path that ends exactly at start * (1 + R). */
function pricePath(rng: Rng, start: number, R: number, days: number): number[] {
  const total = Math.log(1 + Math.max(R, -0.95));
  const steps = Array.from({ length: days }, () => normal(rng, 0, 0.02));
  const mean = steps.reduce((a, b) => a + b, 0) / days;
  let logP = Math.log(start);
  const path = [start];
  for (const st of steps) {
    logP += st - mean + total / days;
    path.push(Math.round(Math.exp(logP) * 100) / 100);
  }
  return path;
}
