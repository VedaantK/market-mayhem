/** Tiny hand-rolled SVG charts (react-native-svg). */
import React from 'react';
import { View } from 'react-native';
import Svg, { Polyline, Line, Circle, Rect, Text as SvgText } from 'react-native-svg';
import { C, F } from './theme';

interface Series { values: number[]; color: string; dashed?: boolean }

/** Line chart for prices or bankroll. `slots` reserves room for future points. */
export function LineChart({
  series, height = 140, width = 300, slots, markerIndex,
}: { series: Series[]; height?: number; width?: number; slots?: number; markerIndex?: number }) {
  const all = series.flatMap((s) => s.values);
  if (all.length === 0) return <View style={{ height }} />;
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const pad = (hi - lo) * 0.12 || hi * 0.05 || 1;
  const yMin = lo - pad;
  const yMax = hi + pad;
  const n = Math.max(slots ?? 0, ...series.map((s) => s.values.length));
  const x = (i: number) => 8 + (i / Math.max(1, n - 1)) * (width - 16);
  const y = (v: number) => 6 + (1 - (v - yMin) / (yMax - yMin)) * (height - 12);
  return (
    <Svg width={width} height={height}>
      <Rect x={0} y={0} width={width} height={height} rx={12} fill="#fffaf0" />
      {[0.25, 0.5, 0.75].map((f) => (
        <Line key={f} x1={0} x2={width} y1={height * f} y2={height * f} stroke="#eee3cf" strokeWidth={1} />
      ))}
      {markerIndex !== undefined && (
        <Line x1={x(markerIndex)} x2={x(markerIndex)} y1={0} y2={height} stroke={C.muted} strokeDasharray="4,4" strokeWidth={1.5} />
      )}
      {series.map((s, k) => (
        <React.Fragment key={k}>
          <Polyline
            points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
            fill="none"
            stroke={s.color}
            strokeWidth={s.dashed ? 2 : 4}
            strokeDasharray={s.dashed ? '6,5' : undefined}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {!s.dashed && s.values.length > 0 && (
            <Circle cx={x(s.values.length - 1)} cy={y(s.values[s.values.length - 1])} r={6} fill={s.color} stroke={C.ink} strokeWidth={2} />
          )}
        </React.Fragment>
      ))}
    </Svg>
  );
}

/** Simple vertical bar chart; negative bars go below the zero line. */
export function BarChart({
  bars, height = 150, width = 300,
}: { bars: { label: string; value: number; color: string }[]; height?: number; width?: number }) {
  const maxAbs = Math.max(1, ...bars.map((b) => Math.abs(b.value)));
  const hasNeg = bars.some((b) => b.value < 0);
  const labelH = 18;
  const plotH = height - labelH;
  const zeroY = hasNeg ? plotH / 2 : plotH - 2;
  const scale = (hasNeg ? plotH / 2 - 14 : plotH - 16) / maxAbs;
  const bw = Math.min(46, (width - 10) / bars.length - 10);
  return (
    <Svg width={width} height={height}>
      <Line x1={0} x2={width} y1={zeroY} y2={zeroY} stroke={C.ink} strokeWidth={2} />
      {bars.map((b, i) => {
        const cx = 5 + ((i + 0.5) * (width - 10)) / bars.length;
        const h = Math.abs(b.value) * scale;
        const top = b.value >= 0 ? zeroY - h : zeroY;
        return (
          <React.Fragment key={i}>
            <Rect x={cx - bw / 2} y={top} width={bw} height={Math.max(1, h)} rx={6} fill={b.color} stroke={C.ink} strokeWidth={2} />
            <SvgText x={cx} y={height - 4} fontSize={11} fontFamily={F.semi} fill={C.ink} textAnchor="middle">{b.label}</SvgText>
          </React.Fragment>
        );
      })}
    </Svg>
  );
}
