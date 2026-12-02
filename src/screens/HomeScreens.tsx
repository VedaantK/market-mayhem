import React, { useCallback, useEffect, useState } from 'react';
import { Alert, View, useWindowDimensions } from 'react-native';
import { useGame } from '../state/GameContext';
import { Btn, Panel, Row, Title, Txt, Bounce } from '../ui/kit';
import { LineChart, BarChart } from '../ui/charts';
import { C, F } from '../ui/theme';
import { fmt } from '../engine/game';
import { signed } from '../ui/bits';
import { CONFIG } from '../engine/config';
import * as DB from '../db/db';

export function HomeScreen() {
  const { hasSave, run, startNewRun, continueRun, setScreen } = useGame();
  return (
    <View style={{ alignItems: 'stretch', paddingTop: 30 }}>
      <Bounce>
        {/* Long-press the emoji for a demo run: crypto unlocked + HOLD Bonus in the first shop. */}
        <Txt
          style={{ fontSize: 90, textAlign: 'center' }}
          onLongPress={() => {
            if (hasSave)
              Alert.alert('Demo run?', 'Starts with crypto unlocked and HOLD Bonus in the shop. Your current run will be lost.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Demo run', style: 'destructive', onPress: () => startNewRun(true) },
              ]);
            else startNewRun(true);
          }}
        >
          🤑
        </Txt>
        <Title style={{ fontSize: 50, textAlign: 'center', color: C.red, lineHeight: 54 }}>MARKET</Title>
        <Title style={{ fontSize: 50, textAlign: 'center', color: C.purple, lineHeight: 54 }}>MAYHEM</Title>
      </Bounce>
      <Txt style={{ textAlign: 'center', fontFamily: F.semi, fontSize: 17, marginBottom: 30 }}>
        Bet. Trade. Upgrade. Survive the week.
      </Txt>
      {hasSave && run && (
        <Btn style={{ marginBottom: 12 }} label={`Continue · Week ${run.week} · ${fmt(run.cash)}`} color={C.yellow} onPress={continueRun} />
      )}
      <Btn
        style={{ marginBottom: 12 }}
        label="New run 🎲"
        color={C.green}
        onPress={() => {
          if (hasSave)
            Alert.alert('Start over?', 'Your current run will be lost.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'New run', style: 'destructive', onPress: () => startNewRun() },
            ]);
          else startNewRun();
        }}
      />
      <Btn style={{ marginBottom: 12 }} label="Stats 📊" color={C.blue} onPress={() => setScreen('stats')} />
      <Btn label="How to play ❓" color={C.paper} onPress={() => setScreen('help')} />
    </View>
  );
}

export function HelpScreen() {
  const { setScreen } = useGame();
  const items: [string, string][] = [
    ['☀️ Sunday', 'Buy upgrades in the shop. Passives work all the time. Items (one-use) are spent on a bet or a day. Upgrades cost cash, and cash is your score!'],
    ['🎯 The goal', `Every week has a cash goal you must hit by Saturday. It starts small and grows faster every week. Miss it and the run is over.`],
    ['🏛️ Taxes', `Every Saturday you pay capital gains tax on the week's trading profit. It starts at 0% and goes up ${Math.round(CONFIG.tax.ramp * 100)}% a week (max ${Math.round(CONFIG.tax.max * 100)}%), so one lucky week can't carry you forever. Losing weeks pay no tax.`],
    ['🏈 Sports', 'Pick a team and a stake. The odds are what the market thinks, but the stats (form, injuries, home field) tell you who is really better.'],
    ['🪙 Crypto', `Unlocks at ${fmt(CONFIG.unlock.crypto)}. A hidden mood (bull, chop or bear) moves the coin. The Fear & Greed meter and whale alerts hint at it. Buy and sell each day.`],
    ['📈 Stocks', `Unlocks at ${fmt(CONFIG.unlock.stocks)}. Headlines push sectors up or down, but not always! Go long if you think a stock rises, short if it falls. Leverage multiplies everything.`],
    ['🍀 Luck', 'Nothing is ever certain. Good info tilts the odds in your favour. Spread your bets and stack upgrades that work together.'],
  ];
  return (
    <View>
      <Title style={{ marginBottom: 10 }}>❓ How to play</Title>
      {items.map(([h, b]) => (
        <Panel key={h}>
          <Txt style={{ fontFamily: F.bold, fontSize: 17 }}>{h}</Txt>
          <Txt>{b}</Txt>
        </Panel>
      ))}
      <Btn label="Got it!" color={C.green} onPress={() => setScreen('home')} />
    </View>
  );
}

type Stats = Awaited<ReturnType<typeof DB.getStats>>;

export function StatsScreen() {
  const { setScreen, notify } = useGame();
  const { width } = useWindowDimensions();
  const [stats, setStats] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    DB.getStats().then(setStats).catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  const finished = stats?.runs ?? [];
  const best = finished.reduce((a, r) => Math.max(a, r.weeks_survived), 0);
  const buckets = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const hist = buckets.map((b) => ({
    label: b === 9 ? '9+' : String(b),
    value: finished.filter((r) => (b === 9 ? r.weeks_survived >= 9 : r.weeks_survived === b)).length,
    color: C.blue,
  }));
  const bw = stats?.bestRunWeeks ?? [];

  return (
    <View>
      <Title style={{ marginBottom: 10 }}>📊 Your stats</Title>
      {failed && <Panel color={C.yellow}><Txt>Couldn't read your stats from this phone. Try again later.</Txt></Panel>}
      {!stats && !failed && <Txt>Loading…</Txt>}
      {stats && finished.length === 0 && (
        <Panel><Txt style={{ textAlign: 'center' }}>No runs yet. Go play one! 🤑</Txt></Panel>
      )}
      {stats && finished.length > 0 && (
        <>
          <Panel>
            <Row style={{ justifyContent: 'space-around' }}>
              <Big label="runs" value={String(finished.length)} />
              <Big label="best (weeks)" value={String(best)} />
              <Big label="best cash" value={fmt(finished.reduce((a, r) => Math.max(a, r.peak), 0))} />
            </Row>
          </Panel>
          {bw.length > 0 && (
            <Panel>
              <Txt style={{ fontFamily: F.bold, marginBottom: 4 }}>🏆 Best run: cash vs goal each week</Txt>
              <LineChart
                width={width - 72}
                series={[
                  { values: [bw[0].start_cash, ...bw.map((w) => w.target)], color: C.muted, dashed: true },
                  { values: [bw[0].start_cash, ...bw.map((w) => w.end_cash)], color: C.green },
                ]}
              />
            </Panel>
          )}
          <Panel>
            <Txt style={{ fontFamily: F.bold, marginBottom: 4 }}>How long your runs last</Txt>
            <BarChart width={width - 72} bars={hist} />
          </Panel>
          <Panel>
            <Txt style={{ fontFamily: F.bold, marginBottom: 4 }}>All-time profit by market</Txt>
            <BarChart
              width={width - 72}
              bars={[
                { label: 'Sports', value: stats.totals.sports, color: C.pink },
                { label: 'Crypto', value: stats.totals.crypto, color: C.yellow },
                { label: 'Stocks', value: stats.totals.stocks, color: C.blue },
              ]}
            />
            <Row style={{ justifyContent: 'space-around' }}>
              <Txt>{signed(stats.totals.sports)}</Txt>
              <Txt>{signed(stats.totals.crypto)}</Txt>
              <Txt>{signed(stats.totals.stocks)}</Txt>
            </Row>
          </Panel>
          <Btn
            style={{ marginBottom: 10 }}
            small
            label="Reset all stats"
            color={C.red}
            onPress={() =>
              Alert.alert('Reset everything?', 'This deletes all runs and your saved game.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => DB.resetAllData().then(load).catch(() => notify("Couldn't reset stats.")) },
              ])
            }
          />
        </>
      )}
      <Btn label="← Home" color={C.paper} onPress={() => setScreen('home')} />
    </View>
  );
}

function Big({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Txt style={{ fontFamily: F.title, fontSize: 26 }}>{value}</Txt>
      <Txt style={{ fontSize: 12 }}>{label}</Txt>
    </View>
  );
}
