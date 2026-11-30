import React, { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { useGame, useRun } from '../state/GameContext';
import {
  RunState, fmt, totalStaked, setSportsBet, removeSportsBet, setCryptoStake, setStockPos, removeStockPos,
  startSim, useEarningsLeak, mods, SportsBoost,
} from '../engine/game';
import { Matchup } from '../engine/sports';
import { fearGreed, fearGreedLabel } from '../engine/crypto';
import { SECTORS, SECTOR_IDS, SectorId } from '../engine/stocks';
import { UPGRADE_BY_ID } from '../engine/upgrades';
import { CONFIG } from '../engine/config';
import { TopBar, FormBadges, Inventory, pct } from '../ui/bits';
import { Btn, Chip, Panel, Row, StakePicker, Title, Txt } from '../ui/kit';
import { LineChart } from '../ui/charts';
import { C, F } from '../ui/theme';

type Tab = 'sports' | 'crypto' | 'stocks';

export function BetsScreen() {
  const run = useRun();
  const { act } = useGame();
  const [tab, setTab] = useState<Tab>('sports');
  const staked = totalStaked(run);
  const tabs: { id: Tab; label: string }[] = [
    { id: 'sports', label: '🏈 Sports' },
    { id: 'crypto', label: '🪙 Crypto' },
    { id: 'stocks', label: '📈 Stocks' },
  ];
  return (
    <View>
      <TopBar run={run} />
      <Title>🎯 Place your bets</Title>
      <Row style={{ gap: 6, marginVertical: 10 }}>
        {tabs.map((t) => {
          const isLocked = !run.unlocked.includes(t.id);
          return (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              style={{
                flex: 1, paddingVertical: 8, borderRadius: 14, borderWidth: 3, borderColor: C.ink, alignItems: 'center',
                backgroundColor: tab === t.id ? C.pink : isLocked ? C.locked : C.paper,
              }}
            >
              <Txt style={{ fontFamily: F.bold, fontSize: 14 }}>{isLocked ? '🔒 ' + t.label.slice(3) : t.label}</Txt>
            </Pressable>
          );
        })}
      </Row>
      {!run.unlocked.includes(tab) ? (
        <Panel color={C.locked}>
          <Txt style={{ fontFamily: F.bold, fontSize: 18, textAlign: 'center' }}>🔒 Locked</Txt>
          <Txt style={{ textAlign: 'center', marginTop: 6 }}>
            Reach {fmt(CONFIG.unlock[tab])} at the end of a week to unlock {tab}.
          </Txt>
        </Panel>
      ) : tab === 'sports' ? (
        <SportsTab run={run} />
      ) : tab === 'crypto' ? (
        <CryptoTab run={run} />
      ) : (
        <StocksTab run={run} />
      )}
      <Panel color={C.yellow}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt style={{ fontFamily: F.bold }}>Total bet: {fmt(staked)}</Txt>
          <Txt style={{ fontFamily: F.bold }}>Kept as cash: {fmt(run.cash - staked)}</Txt>
        </Row>
      </Panel>
      <Inventory run={run} allowSell={false} />
      <Btn label="Start the week ▶" color={C.green} onPress={() => act(startSim)} />
    </View>
  );
}

// ------------------------------------------------------------------ sports

function SportsTab({ run }: { run: RunState }) {
  return (
    <View>
      <Txt style={{ color: C.muted, marginBottom: 8 }}>
        Odds show what the market thinks. Use the stats to find teams the market got wrong. Bigger odds = bigger payout, smaller chance.
      </Txt>
      {run.content.sports.map((m) => (
        <MatchCard key={m.id} run={run} match={m} />
      ))}
    </View>
  );
}

function MatchCard({ run, match }: { run: RunState; match: Matchup }) {
  const { act } = useGame();
  const bet = run.bets.sports.find((b) => b.matchId === match.id);
  const [side, setSide] = useState<'home' | 'away' | null>(bet?.side ?? null);
  const [stake, setStake] = useState(bet?.stake ?? Math.max(1, Math.floor(run.cash * 0.1)));
  const [boost, setBoost] = useState<SportsBoost | undefined>(bet?.boost);
  const m = mods(run);
  const available = run.cash - totalStaked(run) + (bet?.stake ?? 0);
  const boostIds = (['rigged_ref', 'double_down', 'mulligan'] as SportsBoost[]).filter((b) => run.actives.includes(b));

  const sideRow = (which: 'home' | 'away') => {
    const s = match[which];
    const odds = which === 'home' ? match.odds[0] : match.odds[1];
    const scoutP = which === 'home' ? match.scoutHomeP : 1 - match.scoutHomeP;
    const selected = side === which;
    return (
      <Pressable
        onPress={() => setSide(which)}
        style={{
          borderWidth: 3, borderColor: C.ink, borderRadius: 14, padding: 10, marginBottom: 6,
          backgroundColor: selected ? s.team.color + '88' : '#fffaf0',
        }}
      >
        <Row style={{ justifyContent: 'space-between' }}>
          <Row style={{ flex: 1 }}>
            <Txt style={{ fontSize: 28 }}>{s.team.emoji}</Txt>
            <View style={{ marginLeft: 8, flex: 1 }}>
              <Txt style={{ fontFamily: F.bold, fontSize: 16 }}>
                {s.team.name} {which === 'home' ? '🏠' : '✈️'}
              </Txt>
              <Row style={{ gap: 8, marginTop: 2 }}>
                <FormBadges form={s.form} />
                <Txt style={{ fontSize: 12 }}>{s.ppg} pts/g</Txt>
                <Txt style={{ fontSize: 12 }}>{s.injuries > 0 ? '🤕'.repeat(s.injuries) : '💪'}</Txt>
              </Row>
              {m.scoutReport && <Txt style={{ fontSize: 12, color: C.purple, fontFamily: F.semi }}>🔭 Scout: {Math.round(scoutP * 100)}% to win</Txt>}
            </View>
          </Row>
          <View style={{ alignItems: 'flex-end' }}>
            <Txt style={{ fontFamily: F.bold, fontSize: 20 }}>{odds.toFixed(2)}x</Txt>
            <Txt style={{ fontSize: 11, color: C.muted }}>market: {Math.round(100 / odds / 1.0)}%</Txt>
          </View>
        </Row>
      </Pressable>
    );
  };

  return (
    <Panel>
      <Txt style={{ fontFamily: F.semi, color: C.muted, marginBottom: 6 }}>{CONFIG.days[match.day]}'s game</Txt>
      {sideRow('home')}
      {sideRow('away')}
      {side && (
        <View style={{ marginTop: 6 }}>
          <StakePicker value={Math.min(stake, available)} max={available} onChange={setStake} />
          {boostIds.length > 0 && (
            <Row style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              <Txt style={{ fontSize: 13 }}>Use item:</Txt>
              {boostIds.map((b) => (
                <Chip key={b} label={`${UPGRADE_BY_ID[b].emoji} ${UPGRADE_BY_ID[b].name}`} active={boost === b} color={C.purple} onPress={() => setBoost(boost === b ? undefined : b)} />
              ))}
            </Row>
          )}
          <Row style={{ gap: 8, marginTop: 8 }}>
            <Btn
              small
              style={{ flex: 1 }}
              color={C.green}
              label={bet ? 'Update bet' : 'Lock in bet'}
              onPress={() => act((s) => setSportsBet(s, { matchId: match.id, side, stake: Math.min(stake, available), boost }))}
            />
            {bet && <Btn small color={C.red} label="Cancel" onPress={() => { setSide(null); act((s) => removeSportsBet(s, match.id)); }} />}
          </Row>
          {bet && (
            <Txt style={{ textAlign: 'center', marginTop: 6, fontFamily: F.semi, color: C.greenDark }}>
              ✅ {fmt(bet.stake)} on {match[bet.side].team.name}
              {bet.boost ? ` + ${UPGRADE_BY_ID[bet.boost].emoji}` : ''} → wins {fmt(bet.stake * (bet.side === 'home' ? match.odds[0] : match.odds[1]))}
            </Txt>
          )}
        </View>
      )}
    </Panel>
  );
}

// ------------------------------------------------------------------ crypto

function CryptoTab({ run }: { run: RunState }) {
  const { act } = useGame();
  const { width } = useWindowDimensions();
  const c = run.content.crypto!;
  const m = mods(run);
  const available = run.cash - totalStaked(run) + run.bets.cryptoStake;
  const [stake, setStake] = useState(run.bets.cryptoStake || Math.floor(available * 0.25));
  const fg = fearGreed(c.days[0], m.hintNoise);
  const whale = c.days[0].whale && (c.days[0].whale === 'real' || !m.trueWhales);
  const change = c.history[c.history.length - 1] / c.history[0] - 1;
  return (
    <View>
      <Panel>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt style={{ fontFamily: F.title, fontSize: 24 }}>{c.coin.emoji} ${c.coin.symbol}</Txt>
          <Txt style={{ fontFamily: F.bold, color: change >= 0 ? C.greenDark : C.red }}>{pct(change)} last 5 days</Txt>
        </Row>
        <LineChart width={width - 72} series={[{ values: c.history, color: c.coin.color }]} slots={c.history.length + CONFIG.days.length} />
        <FearGreedMeter value={fg} />
        {whale && <Txt style={{ marginTop: 6, fontFamily: F.semi }}>🐋 Whale alert! Someone big is moving coins... the mood may be shifting.</Txt>}
      </Panel>
      <Panel>
        <Txt style={{ fontFamily: F.bold, marginBottom: 4 }}>Monday buy-in</Txt>
        <Txt style={{ fontSize: 13, color: C.muted, marginBottom: 8 }}>
          The coin moves every day. During the week you can buy more or sell whenever you want. Anything left is sold Saturday.
        </Txt>
        <StakePicker value={Math.min(stake, available)} max={available} onChange={setStake} />
        <Btn small style={{ marginTop: 8 }} color={C.green} label={run.bets.cryptoStake ? `Buy-in set: ${fmt(run.bets.cryptoStake)} (update)` : 'Set buy-in'} onPress={() => act((s) => setCryptoStake(s, Math.min(stake, available)))} />
      </Panel>
    </View>
  );
}

export function FearGreedMeter({ value }: { value: number }) {
  const color = value < 45 ? C.red : value <= 55 ? C.yellow : C.green;
  return (
    <View style={{ marginTop: 8 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt style={{ fontFamily: F.semi }}>😱 Fear & Greed 🤑</Txt>
        <Txt style={{ fontFamily: F.bold }}>{value} · {fearGreedLabel(value)}</Txt>
      </Row>
      <View style={{ height: 16, borderWidth: 2, borderColor: C.ink, borderRadius: 9, overflow: 'hidden', backgroundColor: '#fffaf0', marginTop: 4 }}>
        <View style={{ width: `${value}%`, height: '100%', backgroundColor: color }} />
      </View>
      <Txt style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>A hint about tomorrow's mood. It's noisy, so don't trust it blindly!</Txt>
    </View>
  );
}

// ------------------------------------------------------------------ stocks

function StocksTab({ run }: { run: RunState }) {
  const { act } = useGame();
  const st = run.content.stocks!;
  const m = mods(run);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <View>
      <Panel color="#fffaf0">
        <Txt style={{ fontFamily: F.title, fontSize: 20, marginBottom: 6 }}>📰 This week's headlines</Txt>
        {st.headlines.map((h, i) => (
          <View key={i} style={{ marginBottom: 8, borderBottomWidth: 1.5, borderColor: '#eee3cf', paddingBottom: 6 }}>
            <Txt style={{ fontFamily: F.semi }}>
              {SECTORS[h.sector].emoji} {h.text}
            </Txt>
            {m.analystCoverage && (
              <Txt style={{ fontSize: 12, color: h.rumor ? C.muted : h.sentiment > 0 ? C.greenDark : h.sentiment < 0 ? C.red : C.muted }}>
                🧐 {h.rumor ? 'Just a rumor, ignore it' : `Impact: ${h.sentiment > 0 ? '▲'.repeat(h.sentiment) : h.sentiment < 0 ? '▼'.repeat(-h.sentiment) : 'none'}`}
              </Txt>
            )}
          </View>
        ))}
      </Panel>
      {run.actives.includes('earnings_leak') && !run.leakedSector && (
        <Panel color={C.purple}>
          <Txt style={{ fontFamily: F.bold, color: 'white', marginBottom: 6 }}>📄 Use Earnings Leak on a sector:</Txt>
          <Row style={{ gap: 6, flexWrap: 'wrap' }}>
            {SECTOR_IDS.map((s) => (
              <Chip key={s} label={`${SECTORS[s].emoji} ${SECTORS[s].name}`} onPress={() => act((x) => useEarningsLeak(x, s))} />
            ))}
          </Row>
        </Panel>
      )}
      {SECTOR_IDS.map((sid) => (
        <SectorCard key={sid} run={run} sector={sid} open={open} setOpen={setOpen} />
      ))}
    </View>
  );
}

function SectorCard({ run, sector, open, setOpen }: { run: RunState; sector: SectorId; open: string | null; setOpen: (s: string | null) => void }) {
  const sec = SECTORS[sector];
  const st = run.content.stocks!;
  const leaked = run.leakedSector === sector;
  return (
    <Panel>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt style={{ fontFamily: F.bold, fontSize: 17 }}>{sec.emoji} {sec.name}</Txt>
        {leaked && (
          <Txt style={{ fontFamily: F.bold, color: st.sectorDrift[sector] >= 0 ? C.greenDark : C.red }}>
            📄 Leak: {st.sectorDrift[sector] >= 0 ? 'UP' : 'DOWN'} ~{pct(st.sectorDrift[sector])}
          </Txt>
        )}
      </Row>
      {sec.tickers.map((t) => (
        <TickerRow key={t.symbol} run={run} symbol={t.symbol} name={t.name} isOpen={open === t.symbol} toggle={() => setOpen(open === t.symbol ? null : t.symbol)} />
      ))}
    </Panel>
  );
}

function TickerRow({ run, symbol, name, isOpen, toggle }: { run: RunState; symbol: string; name: string; isOpen: boolean; toggle: () => void }) {
  const { act } = useGame();
  const pos = run.bets.stocks.find((p) => p.symbol === symbol);
  const maxLev = mods(run).maxLeverage;
  const available = run.cash - totalStaked(run) + (pos?.stake ?? 0);
  const [side, setSide] = useState<1 | -1>(pos?.side ?? 1);
  const [lev, setLev] = useState(pos?.leverage ?? 1);
  const [stake, setStake] = useState(pos?.stake ?? Math.floor(available * 0.1));
  const price = run.content.stocks!.paths[symbol][0];
  return (
    <View style={{ marginTop: 8 }}>
      <Pressable onPress={toggle} style={{ borderWidth: 2.5, borderColor: C.ink, borderRadius: 12, padding: 8, backgroundColor: pos ? (pos.side === 1 ? '#c7f9cc' : '#ffd6d6') : '#fffaf0' }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt style={{ fontFamily: F.bold }}>{symbol} <Txt style={{ fontSize: 12, color: C.muted }}>{name}</Txt></Txt>
          <Txt style={{ fontFamily: F.semi }}>
            ${price.toFixed(2)} {pos ? `· ${pos.side === 1 ? 'LONG' : 'SHORT'} ${fmt(pos.stake)} ${pos.leverage}x` : '›'}
          </Txt>
        </Row>
      </Pressable>
      {isOpen && (
        <View style={{ padding: 8 }}>
          <Row style={{ gap: 6, marginBottom: 8 }}>
            <Chip label="📈 Long (bet up)" active={side === 1} color={C.green} onPress={() => setSide(1)} />
            <Chip label="📉 Short (bet down)" active={side === -1} color={C.red} onPress={() => setSide(-1)} />
          </Row>
          <Row style={{ gap: 6, marginBottom: 8 }}>
            <Txt style={{ fontSize: 13 }}>Leverage:</Txt>
            {[1, 2, 3, 5].filter((l) => l <= maxLev).map((l) => (
              <Chip key={l} label={`${l}x`} active={lev === l} color={C.orange} onPress={() => setLev(l)} />
            ))}
          </Row>
          <StakePicker value={Math.min(stake, available)} max={available} onChange={setStake} />
          <Row style={{ gap: 8, marginTop: 8 }}>
            <Btn small style={{ flex: 1 }} color={C.green} label={pos ? 'Update position' : 'Open position'}
              onPress={() => act((s) => setStockPos(s, { symbol, side, leverage: lev, stake: Math.min(stake, available) }))} />
            {pos && <Btn small color={C.red} label="Close" onPress={() => act((s) => removeStockPos(s, symbol))} />}
          </Row>
          <Txt style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
            {lev}x leverage: a 10% move = {lev * 10}% for you. Lose it all if it goes {Math.round(100 / lev)}% the wrong way.
          </Txt>
        </View>
      )}
    </View>
  );
}
