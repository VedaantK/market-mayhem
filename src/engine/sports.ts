/** Prediction markets: made-up teams, fake-but-meaningful stats, and odds. */
import { Rng, normal, sample, clamp, randInt } from './rng';
import { CONFIG } from './config';
import { winProbability, marketOdds } from './resolve';

export interface Team { name: string; emoji: string; color: string }

export const TEAMS: Team[] = [
  { name: 'Rocket Raccoons', emoji: '🦝', color: '#ff8fab' },
  { name: 'Tidal Turtles', emoji: '🐢', color: '#56cfe1' },
  { name: 'Thunder Ducks', emoji: '🦆', color: '#ffd166' },
  { name: 'Lava Llamas', emoji: '🦙', color: '#f4845f' },
  { name: 'Cosmic Cats', emoji: '🐱', color: '#c77dff' },
  { name: 'Grizzly Gang', emoji: '🐻', color: '#b08968' },
  { name: 'Pickle Pirates', emoji: '🥒', color: '#80ed99' },
  { name: 'Waffle Wolves', emoji: '🐺', color: '#adb5bd' },
  { name: 'Disco Dinos', emoji: '🦖', color: '#06d6a0' },
  { name: 'Banana Bandits', emoji: '🍌', color: '#ffe066' },
  { name: 'Frosty Foxes', emoji: '🦊', color: '#fb8500' },
  { name: 'Mighty Moose', emoji: '🫎', color: '#9c6644' },
  { name: 'Turbo Toads', emoji: '🐸', color: '#57cc99' },
  { name: 'Neon Narwhals', emoji: '🐳', color: '#4cc9f0' },
];

export interface TeamSide {
  team: Team;
  /** Last 5 results, most recent last. */
  form: ('W' | 'L')[];
  injuries: number;
  /** Points per game, a noisy reflection of strength. */
  ppg: number;
}

export interface Matchup {
  id: string;
  home: TeamSide;
  away: TeamSide;
  /** Hidden: the real chance the HOME team wins. */
  trueHomeP: number;
  /** Shown: decimal odds for [home, away]. */
  odds: [number, number];
  /** Scout's (slightly noisy) estimate of the home win chance. */
  scoutHomeP: number;
  /** Day index (0 = Mon) the game is played. */
  day: number;
}

function makeSide(team: Team, rating: number, injuries: number, rng: Rng): TeamSide {
  const strength = winProbability(rating, 1500);
  const form = Array.from({ length: 5 }, () => (rng() < strength ? 'W' : 'L') as 'W' | 'L');
  const ppg = Math.round((20 + (rating - 1500) / 12 + normal(rng, 0, 2)) * 10) / 10;
  return { team, form, injuries, ppg };
}

export function generateMatchups(rng: Rng, week: number): Matchup[] {
  const { matchesPerWeek, homeAdvantage, marketNoise } = CONFIG.sports;
  const teams = sample(rng, TEAMS, matchesPerWeek * 2);
  return Array.from({ length: matchesPerWeek }, (_, i) => {
    const [h, a] = [teams[2 * i], teams[2 * i + 1]];
    const rh = normal(rng, 1500, 110);
    const ra = normal(rng, 1500, 110);
    const ih = randInt(rng, 0, 2);
    const ia = randInt(rng, 0, 2);
    const effH = rh + homeAdvantage - 35 * ih;
    const effA = ra - 35 * ia;
    const trueHomeP = winProbability(effH, effA);
    // The market's guess is close to the truth but not exact: that gap is your edge.
    const q = clamp(trueHomeP + normal(rng, 0, marketNoise), 0.08, 0.92);
    return {
      id: `w${week}m${i}`,
      home: makeSide(h, rh, ih, rng),
      away: makeSide(a, ra, ia, rng),
      trueHomeP,
      odds: marketOdds(q),
      scoutHomeP: clamp(trueHomeP + normal(rng, 0, 0.03), 0.02, 0.98),
      day: CONFIG.gameDays[i % CONFIG.gameDays.length],
    };
  });
}
