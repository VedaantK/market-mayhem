import React from 'react';
import { View } from 'react-native';
import { useGame, useRun } from '../state/GameContext';
import { nextWeek, fmt, WeekLog } from '../engine/game';
import { targetForWeek, taxRate } from '../engine/config';
import { Btn, Panel, Row, Title, Txt, Confetti, Bounce } from '../ui/kit';
import { BarChart, LineChart } from '../ui/charts';
import { signed } from '../ui/bits';
import { C, F } from '../ui/theme';
import { useWindowDimensions } from 'react-native';

function Breakdown({ log }: { log: WeekLog }) {
  const { width } = useWindowDimensions();
  const rows: [string, number][] = [
    ['🏈 Sports', log.sports],
    ['🪙 Crypto', log.crypto],
    ['📈 Stocks', log.stocks],
    ['🎁 Bonuses', log.bonus],
    ['🏛️ Tax', -(log.tax ?? 0)],
    ['🛒 Shop', log.shop ?? 0],
  ];
  return (
    <Panel>
      {rows.map(([label, v]) => (
        <Row key={label} style={{ justifyContent: 'space-between', marginVertical: 2 }}>
          <Txt style={{ fontFamily: F.semi }}>{label}</Txt>
          <Txt style={{ fontFamily: F.bold, color: v >= 0 ? C.greenDark : C.red }}>{signed(v)}</Txt>
        </Row>
      ))}
      <View style={{ height: 2, backgroundColor: C.ink, marginVertical: 6 }} />
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt style={{ fontFamily: F.bold }}>Cash</Txt>
        <Txt style={{ fontFamily: F.bold }}>{fmt(log.startCash)} → {fmt(log.endCash)}</Txt>
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt style={{ fontFamily: F.bold }}>Goal</Txt>
        <Txt style={{ fontFamily: F.bold }}>{fmt(log.target)}</Txt>
      </Row>
      <View style={{ alignItems: 'center', marginTop: 8 }}>
        <BarChart
          width={width - 72}
          height={120}
          bars={rows.map(([label, v], i) => ({ label: label.split(' ')[1], value: v, color: [C.pink, C.yellow, C.blue, C.purple, C.orange][i] }))}
        />
      </View>
    </Panel>
  );
}

export function ResultScreen() {
  const run = useRun();
  const { act } = useGame();
  const log = run.lastResult!;
  return (
    <View>
      <Confetti />
      <Bounce>
        <Title style={{ fontSize: 40, textAlign: 'center', marginTop: 10, color: C.greenDark }}>WEEK {log.week} CLEARED!</Title>
      </Bounce>
      {log.bailedOut && (
        <Panel color={C.yellow}><Txt style={{ fontFamily: F.bold, textAlign: 'center' }}>🏛️ You missed the goal, but the Government Bailout saved you. It's gone now!</Txt></Panel>
      )}
      {log.newlyUnlocked.map((m) => (
        <Panel key={m} color={C.purple}>
          <Txt style={{ fontFamily: F.title, fontSize: 22, color: 'white', textAlign: 'center' }}>
            🔓 {m === 'crypto' ? 'CRYPTO' : 'STOCKS'} UNLOCKED!
          </Txt>
          <Txt style={{ color: 'white', textAlign: 'center' }}>
            {m === 'crypto' ? 'Trade a wild coin day by day. Read the Fear & Greed meter!' : 'Read the headlines, then go long or short.'}
          </Txt>
        </Panel>
      ))}
      <Breakdown log={log} />
      <Txt style={{ textAlign: 'center', fontFamily: F.semi, marginBottom: 10 }}>
        Next week's goal: {fmt(targetForWeek(run.week + 1))} · Tax: {Math.round(taxRate(run.week + 1) * 100)}% of profits
      </Txt>
      <Btn label="To the Sunday shop →" color={C.green} onPress={() => act(nextWeek)} />
    </View>
  );
}

export function GameOverScreen() {
  const run = useRun();
  const { startNewRun, setScreen } = useGame();
  const { width } = useWindowDimensions();
  const log = run.lastResult!;
  const cash = [run.history[0]?.startCash ?? 100, ...run.history.map((h) => h.endCash)];
  const targets = [cash[0], ...run.history.map((h) => h.target)];
  return (
    <View>
      <Confetti emojis={['💸', '📉', '😭', '🧾']} />
      <Bounce>
        <Title style={{ fontSize: 48, textAlign: 'center', marginTop: 10, color: C.red }}>BUSTED!</Title>
      </Bounce>
      <Txt style={{ textAlign: 'center', fontFamily: F.semi, marginBottom: 10 }}>
        You needed {fmt(log.target)} but ended week {log.week} with {fmt(log.endCash)}.
      </Txt>
      <Panel>
        <Row style={{ justifyContent: 'space-around' }}>
          <View style={{ alignItems: 'center' }}>
            <Txt style={{ fontFamily: F.title, fontSize: 30 }}>{log.week - 1}</Txt>
            <Txt>weeks survived</Txt>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Txt style={{ fontFamily: F.title, fontSize: 30 }}>{fmt(run.peak)}</Txt>
            <Txt>best cash</Txt>
          </View>
        </Row>
        <Txt style={{ fontFamily: F.semi, marginTop: 10 }}>Your cash (solid) vs the goal (dashed)</Txt>
        <LineChart width={width - 72} series={[{ values: targets, color: C.muted, dashed: true }, { values: cash, color: C.green }]} />
      </Panel>
      <Breakdown log={log} />
      <Btn label="Try again 🔁" color={C.green} onPress={() => startNewRun()} />
      <Btn style={{ marginTop: 8 }} label="Home" color={C.paper} onPress={() => setScreen('home')} />
    </View>
  );
}
