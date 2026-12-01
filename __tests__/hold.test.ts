import {
  newRun,
  startWeek,
  setCryptoStake,
  startSim,
  advanceDay,
} from '../src/engine/game';
import { CONFIG } from '../src/engine/config';

test('HOLD Bonus gives extra money for holding crypto all week', () => {
  let game = newRun(5);

  // Unlock crypto and give the player the HOLD Bonus
  game.unlocked = ['sports', 'crypto'];
  game.passives = ['hold_bonus'];
  game = startWeek(game);

  // Invest $50 and start the week
  game = setCryptoStake(game, 50);
  game = startSim(game);

  // Finish the week without selling
  for (let day = 0; day < CONFIG.days.length; day++) {
    game = advanceDay(game);
  }

  // The bonus should be more than the normal weekly paycheck
  expect(game.lastResult?.bonus).toBeGreaterThan(CONFIG.paycheck);
});