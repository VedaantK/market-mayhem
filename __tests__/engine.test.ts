import { mulberry32, rngFor } from '../src/engine/rng';
import { marketOdds, oddsToPayout, sentimentToDrift, pickWinner } from '../src/engine/resolve';
import { computeModifiers } from '../src/engine/upgrades';
import { newRun, startSim, advanceDay, setSportsBet, RunState, GameError, buyUpgrade } from '../src/engine/game';
import { CONFIG, taxRate, targetForWeek } from '../src/engine/config';

describe('seeded randomness', () => {
  it('same seed gives the same numbers and the same week', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(newRun(7).content).toEqual(newRun(7).content);
    expect(newRun(7).content).not.toEqual(newRun(8).content);
  });
});

describe('odds and payouts', () => {
  it('a 50/50 market pays a bit under 2x because of the vig', () => {
    const [home, away] = marketOdds(0.5, 0.05);
    expect(home).toBeCloseTo(1.9, 2);
    expect(away).toBeCloseTo(1.9, 2);
    expect(oddsToPayout(10, 2.5)).toBe(25);
  });

  it('pickWinner wins about p of the time', () => {
    const rng = rngFor('pick-test');
    let wins = 0;
    for (let i = 0; i < 20000; i++) if (pickWinner(0.7, rng)) wins++;
    expect(wins / 20000).toBeGreaterThan(0.68);
    expect(wins / 20000).toBeLessThan(0.72);
  });
});

describe('headlines move stocks, but only on average', () => {
  it('good news raises the average return, yet some good-news weeks still lose', () => {
    const rng = rngFor('drift-test');
    const n = 10000;
    let goodSum = 0, badSum = 0, goodLosses = 0;
    for (let i = 0; i < n; i++) {
      const g = sentimentToDrift(2, rng);
      goodSum += g;
      if (g < 0) goodLosses++;
      badSum += sentimentToDrift(-2, rng);
    }
    expect(goodSum / n).toBeGreaterThan(0.05);
    expect(badSum / n).toBeLessThan(-0.05);
    expect(goodLosses).toBeGreaterThan(0); // luck always matters
  });
});

describe('upgrades stack like jokers', () => {
  it('multipliers multiply and additive bonuses add', () => {
    const m = computeModifiers(['hot_hand', 'underdog_fan', 'piggy_bank', 'golden_goose']);
    expect(m.sportsProfitMult).toBeCloseTo(1.15);
    expect(m.underdogProfitMult).toBeCloseTo(1.3);
    expect(m.interestRate).toBeCloseTo(0.14);
    expect(computeModifiers([]).interestRate).toBe(0);
  });
});

describe('the weekly loop', () => {
  const playWeek = (s: RunState) => {
    s = startSim(s);
    for (let d = 0; d < CONFIG.days.length; d++) s = advanceDay(s);
    return s;
  };

  it('doing nothing is fine in week 1 (paycheck) but busts you by week 10', () => {
    expect(playWeek(newRun(1)).phase).toBe('result');
    const s = playWeek({ ...newRun(1), week: 10 });
    expect(s.phase).toBe('gameover');
    expect(s.lastResult?.passed).toBe(false);
  });

  it('reaching the cash goal unlocks crypto', () => {
    let s = newRun(1);
    s = { ...s, cash: 1000 };
    s = playWeek(s);
    expect(s.phase).toBe('result');
    expect(s.unlocked).toContain('crypto');
    expect(s.lastResult?.newlyUnlocked).toContain('crypto');
  });

  it('rejects bets you cannot afford and upgrades you cannot buy', () => {
    const s = newRun(3);
    const match = s.content.sports[0];
    expect(() => setSportsBet(s, { matchId: match.id, side: 'home', stake: 500 })).toThrow(GameError);
    expect(() => setSportsBet(s, { matchId: match.id, side: 'home', stake: 0 })).toThrow(GameError);
    expect(() => buyUpgrade({ ...s, cash: 0 }, 0)).toThrow(GameError);
  });
});

describe('late-game scaling', () => {
  it('tax starts at 0%, climbs each week and caps; the goal growth speeds up', () => {
    expect(taxRate(1)).toBe(0);
    expect(taxRate(5)).toBeGreaterThan(taxRate(3));
    expect(taxRate(100)).toBe(CONFIG.tax.max);
    const step = (w: number) => targetForWeek(w + 1) / targetForWeek(w);
    expect(step(12)).toBeGreaterThan(step(4));
  });

  it('a winning week pays tax on the profit, and the result screen adds up', () => {
    const play = (seed: number) => {
      let s: RunState = { ...newRun(seed), week: 6, cash: 2000, weekStartCash: 2000, phase: 'bets' };
      for (const m of s.content.sports) s = setSportsBet(s, { matchId: m.id, side: 'home', stake: 100 });
      s = startSim(s);
      for (let d = 0; d < CONFIG.days.length; d++) s = advanceDay(s);
      return s.lastResult!;
    };
    // find a (seeded, so always the same) week where the bets made money
    const log = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(play).find((l) => l.sports > 0)!;
    expect(log).toBeDefined();
    expect(log.tax).toBeGreaterThan(0);
    expect(log.tax).toBeCloseTo(log.sports * taxRate(6), 1);
    expect(log.startCash + log.sports + log.crypto + log.stocks + log.bonus - log.tax + log.shop).toBeCloseTo(log.endCash, 1);
  });
});
