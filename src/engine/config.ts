/** All the tunable numbers in one place, so balancing is easy. */
export const CONFIG = {
  startingCash: 100,
  /** Flat cash every Saturday, like Balatro's round money. Matters early, not late. */
  paycheck: 8,
  /**
   * Week n's goal grows by (startGrowth + growthRamp * n) each week, capped at
   * maxGrowth: gentle early on, brutal later (like Balatro's blinds).
   */
  targetBase: 100,
  startGrowth: 1.03,
  growthRamp: 0.01,
  maxGrowth: 1.3,
  /** Peak cash needed to unlock each market. */
  unlock: { sports: 0, crypto: 150, stocks: 450 },
  passiveSlots: 5,
  activeSlots: 2,
  shopSize: 3,
  rerollBase: 5,
  /** Upgrade prices grow each week so they stay meaningful. */
  priceGrowth: 1.22,
  rarityWeights: { common: 60, uncommon: 30, rare: 9, legendary: 1 },
  sports: { matchesPerWeek: 4, vig: 0.05, marketNoise: 0.12, homeAdvantage: 40 },
  crypto: { stayChance: 0.72, crashChance: 0.05, moonChance: 0.04, historyDays: 5 },
  stocks: { headlinesPerWeek: 4, rumorChance: 0.25, driftPerSentiment: 0.04, sectorNoise: 0.05, stockNoise: 0.04 },
  days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const,
  /** Sports games are played on these day indexes (0 = Mon). */
  gameDays: [1, 2, 4, 5],
};

export function weeklyGrowth(week: number): number {
  return Math.min(CONFIG.maxGrowth, CONFIG.startGrowth + CONFIG.growthRamp * week);
}

export function targetForWeek(week: number): number {
  let t = CONFIG.targetBase;
  for (let w = 1; w <= week; w++) t *= weeklyGrowth(w);
  return Math.round(t);
}
