import React from 'react';
import { View } from 'react-native';
import { useGame, useRun } from '../state/GameContext';
import { buyUpgrade, reroll, rerollCost, priceOf, goToBets, fmt, devBoost } from '../engine/game';
import { TopBar, UpgradeCard, Inventory } from '../ui/bits';
import { Btn, Title, Txt, Row } from '../ui/kit';
import { C } from '../ui/theme';
import { CONFIG } from '../engine/config';

export function ShopScreen() {
  const run = useRun();
  const { act } = useGame();
  const locked = (['crypto', 'stocks'] as const).filter((m) => !run.unlocked.includes(m));
  return (
    <View>
      <TopBar run={run} />
      <Title>☀️ Sunday Shop</Title>
      <Txt style={{ color: C.muted, marginBottom: 10 }}>
        Upgrades cost cash, and cash is your score. Spend wisely!
      </Txt>
      {run.shop.offers.map((o, i) => (
        <UpgradeCard key={`${o.id}${i}`} id={o.id} sold={o.sold} price={priceOf(run, o.id)} onBuy={() => act((s) => buyUpgrade(s, i))} />
      ))}
      <Row style={{ gap: 10, marginBottom: 14 }}>
        <Btn style={{ flex: 1 }} label={`🎲 Reroll · ${fmt(rerollCost(run))}`} color={C.blue} onPress={() => act(reroll)} />
      </Row>
      <Inventory run={run} allowSell />
      {locked.length > 0 && (
        <Txt style={{ color: C.muted, textAlign: 'center', marginBottom: 10 }}>
          {locked.map((m) => `🔒 ${m === 'crypto' ? 'Crypto' : 'Stocks'} unlocks at ${fmt(CONFIG.unlock[m])}`).join('   ')}
        </Txt>
      )}
      <Btn label="Place your bets →" color={C.green} onPress={() => act(goToBets)} />
      {__DEV__ && (
        <Btn style={{ marginTop: 10 }} small label="🧪 Dev only: +$500 & unlock" color={C.locked} onPress={() => act((s) => devBoost(s))} />
      )}
    </View>
  );
}
