import React, { useEffect, useRef } from 'react';
import { Animated, ScrollView, View, useWindowDimensions } from 'react-native';
import { useGame, useRun } from '../state/GameContext';
import { advanceDay, cryptoBuy, cryptoSell, armRugShield, useInsiderTip, revealedMood, mods, fmt, RunState } from '../engine/game';
import { fearGreed } from '../engine/crypto';
import { ALL_TICKERS } from '../engine/stocks';
import { positionValue } from '../engine/resolve';
import { CONFIG } from '../engine/config';
import { TopBar, signed } from '../ui/bits';
import { Btn, Panel, Row, Title, Txt, Chip } from '../ui/kit';
import { LineChart } from '../ui/charts';
import { FearGreedMeter } from './BetsScreen';
import { C, F } from '../ui/theme';

const MOOD_LABEL = { bull: '🐂 BULL (likely up)', chop: '🦀 CHOP (sideways)', bear: '🐻 BEAR (likely down)' };

export function SimScreen() {
  const run = useRun();
  const { act } = useGame();
  const sim = run.sim!;
  const lastDay = sim.day === CONFIG.days.length - 1;
  return (
    <View>
      <TopBar run={run} />
      <Title>📅 The week</Title>
      <DayTimeline day={sim.day} />
      {run.content.crypto && <CryptoLive run={run} />}
      {run.bets.stocks.length > 0 && <StocksLive run={run} />}
      <SportsLive run={run} />
      <Feed lines={sim.feed} />
      <Btn
        label={lastDay ? 'Saturday close: settle up 🏁' : `Play ${CONFIG.days[sim.day]} ▶`}
        color={C.green}
        onPress={() => act(advanceDay)}
      />
    </View>
  );
}

function DayTimeline({ day }: { day: number }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginVertical: 10 }}>
      {CONFIG.days.map((d, i) => (
        <View key={d} style={{
          width: 46, paddingVertical: 6, borderRadius: 12, borderWidth: 2.5, borderColor: C.ink, alignItems: 'center',
          backgroundColor: i < day ? C.green : i === day ? C.yellow : C.paper,
        }}>
          <Txt style={{ fontFamily: F.bold, fontSize: 13 }}>{d}</Txt>
          <Txt style={{ fontSize: 11 }}>{i < day ? '✓' : CONFIG.gameDays.includes(i) ? '🏈' : ' '}</Txt>
        </View>
      ))}
    </Row>
  );
}

function CryptoLive({ run }: { run: RunState }) {
  const { act } = useGame();
  const { width } = useWindowDimensions();
  const c = run.content.crypto!;
  const sim = run.sim!;
  const m = mods(run);
  const next = c.days[sim.day];
  const mood = revealedMood(run);
  const showWhale = next.whale && (next.whale === 'real' || !m.trueWhales);
  const pnl = sim.cryptoOut + sim.cryptoValue - sim.cryptoIn;
  return (
    <Panel>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt style={{ fontFamily: F.title, fontSize: 22 }}>{c.coin.emoji} ${c.coin.symbol}</Txt>
        <Txt style={{ fontFamily: F.bold }}>${sim.cryptoPrices[sim.cryptoPrices.length - 1].toFixed(2)}</Txt>
      </Row>
      <LineChart
        width={width - 72}
        series={[{ values: [...c.history.slice(0, -1), ...sim.cryptoPrices], color: c.coin.color }]}
        slots={c.history.length + CONFIG.days.length}
        markerIndex={c.history.length - 1}
      />
      <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
        <Txt style={{ fontFamily: F.semi }}>Your coins: {fmt(sim.cryptoValue)}</Txt>
        <Txt style={{ fontFamily: F.bold, color: pnl >= 0 ? C.greenDark : C.red }}>{signed(pnl)}</Txt>
      </Row>
      <FearGreedMeter value={fearGreed(next, m.hintNoise)} />
      {showWhale && <Txt style={{ marginTop: 4, fontFamily: F.semi }}>🐋 Whale alert! The mood might be about to change.</Txt>}
      {mood && <Txt style={{ marginTop: 4, fontFamily: F.bold, color: C.purple }}>🤫 Insider: tomorrow is {MOOD_LABEL[mood]}</Txt>}
      {sim.rugShieldArmed && <Txt style={{ marginTop: 4, fontFamily: F.semi }}>🛡️ Rug Shield armed</Txt>}
      <Row style={{ gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
        <Chip label="Buy 25% of cash" color={C.green} active onPress={() => act((s) => cryptoBuy(s, Math.floor(s.cash * 0.25)))} />
        <Chip label="Sell half" color={C.orange} active onPress={() => act((s) => cryptoSell(s, 0.5))} />
        <Chip label="Sell all" color={C.red} active onPress={() => act((s) => cryptoSell(s, 1))} />
      </Row>
      <Row style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
        {run.actives.includes('rug_shield') && !sim.rugShieldArmed && <Chip label="🛡️ Arm Rug Shield" color={C.purple} active onPress={() => act(armRugShield)} />}
        {run.actives.includes('insider_tip') && !mood && <Chip label="🤫 Use Insider Tip" color={C.purple} active onPress={() => act(useInsiderTip)} />}
      </Row>
    </Panel>
  );
}

function StocksLive({ run }: { run: RunState }) {
  const st = run.content.stocks!;
  const day = run.sim!.day;
  return (
    <Panel>
      <Txt style={{ fontFamily: F.title, fontSize: 20, marginBottom: 4 }}>📈 Your stocks</Txt>
      {run.bets.stocks.map((p) => {
        const path = st.paths[p.symbol];
        const r = path[day] / path[0] - 1;
        const value = positionValue(p.stake, p.side, p.leverage, r);
        const t = ALL_TICKERS.find((x) => x.symbol === p.symbol)!;
        return (
          <Row key={p.symbol} style={{ justifyContent: 'space-between', marginVertical: 3 }}>
            <Txt style={{ fontFamily: F.semi }}>{p.side === 1 ? '📈' : '📉'} {t.symbol} {p.leverage}x</Txt>
            <Txt>${path[day].toFixed(2)}</Txt>
            <Txt style={{ fontFamily: F.bold, color: value >= p.stake ? C.greenDark : C.red }}>{fmt(value)} ({signed(value - p.stake)})</Txt>
          </Row>
        );
      })}
    </Panel>
  );
}

function SportsLive({ run }: { run: RunState }) {
  const sim = run.sim!;
  return (
    <Panel>
      <Txt style={{ fontFamily: F.title, fontSize: 20, marginBottom: 4 }}>🏈 Games</Txt>
      {run.content.sports.map((m) => {
        const res = sim.games.find((g) => g.matchId === m.id);
        const bet = run.bets.sports.find((b) => b.matchId === m.id);
        const winner = res ? (res.homeWon ? m.home : m.away) : null;
        return (
          <Row key={m.id} style={{ justifyContent: 'space-between', marginVertical: 3 }}>
            <Txt style={{ flex: 1 }}>
              {CONFIG.days[m.day]}: {m.home.team.emoji} vs {m.away.team.emoji}
              {bet ? `  (you: ${m[bet.side].team.emoji} ${fmt(bet.stake)})` : ''}
            </Txt>
            <Txt style={{ fontFamily: F.bold }}>
              {winner ? `${winner.team.emoji} wins` : '⏳'}
            </Txt>
          </Row>
        );
      })}
    </Panel>
  );
}

function Feed({ lines }: { lines: string[] }) {
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
  }, [lines.length]);
  const recent = lines.slice(-6).reverse();
  return (
    <Panel color="#fffaf0">
      <Txt style={{ fontFamily: F.title, fontSize: 18, marginBottom: 4 }}>📣 News feed</Txt>
      {recent.map((l, i) =>
        i === 0 ? (
          <Animated.View key={lines.length} style={{ opacity: fade }}>
            <Txt style={{ fontFamily: F.semi }}>{l}</Txt>
          </Animated.View>
        ) : (
          <Txt key={lines.length - i} style={{ color: C.muted }}>{l}</Txt>
        ),
      )}
    </Panel>
  );
}
