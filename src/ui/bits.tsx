/** Game-specific pieces shared by several screens. */
import React from 'react';
import { Alert, Pressable, View } from 'react-native';
import { C, F } from './theme';
import { Panel, ProgressBar, Row, Txt, Btn } from './kit';
import { RunState, fmt, targetFor, sellUpgrade } from '../engine/game';
import { UPGRADE_BY_ID, RARITY_COLORS, upgradePrice } from '../engine/upgrades';
import { CONFIG } from '../engine/config';
import { useGame } from '../state/GameContext';

export function TopBar({ run }: { run: RunState }) {
  const target = targetFor(run);
  return (
    <Panel color={C.yellow} style={{ marginBottom: 10 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt style={{ fontFamily: F.title, fontSize: 22 }}>WEEK {run.week}</Txt>
        <Txt style={{ fontFamily: F.bold, fontSize: 22 }}>💵 {fmt(run.cash)}</Txt>
      </Row>
      <Row style={{ justifyContent: 'space-between', marginTop: 4, marginBottom: 6 }}>
        <Txt style={{ fontFamily: F.semi }}>🎯 Goal by Saturday: {fmt(target)}</Txt>
        <Txt style={{ fontFamily: F.semi, color: run.cash >= target ? C.greenDark : C.red }}>
          {run.cash >= target ? 'On track!' : `${fmt(target - run.cash)} to go`}
        </Txt>
      </Row>
      <ProgressBar value={run.cash} max={target} color={run.cash >= target ? C.green : C.orange} />
    </Panel>
  );
}

export function UpgradeCard({
  id, price, onBuy, sold,
}: { id: string; price?: number; onBuy?: () => void; sold?: boolean }) {
  const u = UPGRADE_BY_ID[id];
  return (
    <Panel color={sold ? C.locked : C.paper} style={{ flex: 1 }}>
      <View style={{ alignSelf: 'flex-start', backgroundColor: RARITY_COLORS[u.rarity], borderRadius: 8, borderWidth: 2, borderColor: C.ink, paddingHorizontal: 6 }}>
        <Txt style={{ fontSize: 11, fontFamily: F.bold }}>{u.rarity.toUpperCase()} · {u.kind === 'passive' ? 'PASSIVE' : 'ONE-USE'}</Txt>
      </View>
      <Row style={{ marginTop: 6 }}>
        <Txt style={{ fontSize: 34 }}>{u.emoji}</Txt>
        <View style={{ flex: 1, marginLeft: 8 }}>
          <Txt style={{ fontFamily: F.bold, fontSize: 17 }}>{u.name}</Txt>
          <Txt style={{ fontSize: 13, color: C.muted }}>{u.desc}</Txt>
        </View>
      </Row>
      {onBuy && (
        <Btn
          small
          style={{ marginTop: 8 }}
          label={sold ? 'SOLD' : `Buy · ${fmt(price ?? 0)}`}
          color={C.green}
          disabled={sold}
          onPress={onBuy}
        />
      )}
    </Panel>
  );
}

/** Your owned upgrades. Tap one to see it / sell it. */
export function Inventory({ run, allowSell }: { run: RunState; allowSell: boolean }) {
  const { act } = useGame();
  const slot = (kind: 'passive' | 'active', id: string | undefined, i: number) => {
    const u = id ? UPGRADE_BY_ID[id] : null;
    return (
      <Pressable
        key={`${kind}${i}`}
        onPress={() => {
          if (!u) return;
          const refund = Math.floor(upgradePrice(u, run.week, 1, CONFIG.priceGrowth) / 2);
          const buttons: any[] = [{ text: 'Keep', style: 'cancel' }];
          if (allowSell) buttons.push({ text: `Sell for ${fmt(refund)}`, style: 'destructive', onPress: () => act((s) => sellUpgrade(s, kind, i)) });
          Alert.alert(`${u.emoji} ${u.name}`, u.desc, buttons);
        }}
        style={{
          width: 40, height: 40, borderRadius: 10, borderWidth: 2.5, borderColor: C.ink,
          backgroundColor: u ? RARITY_COLORS[u.rarity] : '#f3ead8', alignItems: 'center', justifyContent: 'center', marginRight: 4,
          borderStyle: u ? 'solid' : 'dashed',
        }}
      >
        <Txt style={{ fontSize: 20 }}>{u?.emoji ?? ''}</Txt>
      </Pressable>
    );
  };
  return (
    <Panel>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt style={{ fontFamily: F.bold }}>Passives</Txt>
        <Txt style={{ fontFamily: F.bold }}>Items</Txt>
      </Row>
      <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
        <Row>{Array.from({ length: CONFIG.passiveSlots }, (_, i) => slot('passive', run.passives[i], i))}</Row>
        <Row>{Array.from({ length: CONFIG.activeSlots }, (_, i) => slot('active', run.actives[i], i))}</Row>
      </Row>
      <Txt style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>Tap an upgrade to see what it does{allowSell ? ' or sell it' : ''}.</Txt>
    </Panel>
  );
}

export function FormBadges({ form }: { form: ('W' | 'L')[] }) {
  return (
    <Row style={{ gap: 3 }}>
      {form.map((r, i) => (
        <View key={i} style={{ width: 18, height: 18, borderRadius: 5, borderWidth: 1.5, borderColor: C.ink, backgroundColor: r === 'W' ? C.green : C.red, alignItems: 'center', justifyContent: 'center' }}>
          <Txt style={{ fontSize: 10, fontFamily: F.bold, color: 'white' }}>{r}</Txt>
        </View>
      ))}
    </Row>
  );
}

export const pct = (x: number) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`;
export const signed = (x: number) => `${x >= 0 ? '+' : '-'}${fmt(Math.abs(x))}`;
