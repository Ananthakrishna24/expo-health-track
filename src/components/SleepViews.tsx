import React, { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { SleepRecord } from '../data/types';
import { colors } from '../theme';
import { formatMinutes } from '../scoring/scores';

const STAGE_ROWS = ['awake', 'rem', 'light', 'deep'] as const;
const STAGE_COLOR: Record<string, string> = {
  awake: colors.awake,
  rem: colors.rem,
  light: colors.light,
  deep: colors.deep,
};
const STAGE_NAME: Record<string, string> = { awake: 'Awake', rem: 'REM', light: 'Light', deep: 'Deep' };

/** Timeline of sleep stages through the night. */
export function Hypnogram({ sleep }: { sleep: SleepRecord }) {
  const [w, setW] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);
  const stages = sleep.stages ?? [];
  const total = stages.reduce((a, s) => a + s.minutes, 0) || 1;
  const labelW = 48;
  const rowH = 22;
  const H = rowH * STAGE_ROWS.length;
  let t = 0;
  const fmt = (iso: string) => {
    const d = new Date(iso);
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  return (
    <View onLayout={onLayout}>
      {w > 0 && stages.length > 0 ? (
        <Svg width={w} height={H + 18}>
          {STAGE_ROWS.map((s, i) => (
            <SvgText key={s} x={0} y={i * rowH + 15} fontSize={11} fill={colors.textSecondary}>
              {STAGE_NAME[s]}
            </SvgText>
          ))}
          {stages.map((s, i) => {
            const x = labelW + (t / total) * (w - labelW);
            const width = Math.max(1, (s.minutes / total) * (w - labelW));
            t += s.minutes;
            const row = STAGE_ROWS.indexOf(s.stage);
            return <Rect key={i} x={x} y={row * rowH + 4} width={width} height={rowH - 8} rx={3} fill={STAGE_COLOR[s.stage]} />;
          })}
          <SvgText x={labelW} y={H + 14} fontSize={10} fill={colors.textMuted}>
            {fmt(sleep.start)}
          </SvgText>
          <SvgText x={w} y={H + 14} fontSize={10} fill={colors.textMuted} textAnchor="end">
            {fmt(sleep.end)}
          </SvgText>
        </Svg>
      ) : stages.length === 0 ? (
        <Text style={{ color: colors.textMuted }}>No stage timeline for this night.</Text>
      ) : (
        <View style={{ height: H + 18 }} />
      )}
    </View>
  );
}

/** Stacked bar plus a line per stage with time and share of the night. */
export function StageBreakdown({ sleep }: { sleep: SleepRecord }) {
  const parts = [
    { key: 'awake', min: sleep.awakeMin },
    { key: 'light', min: sleep.lightMin },
    { key: 'deep', min: sleep.deepMin },
    { key: 'rem', min: sleep.remMin },
  ];
  const total = parts.reduce((a, p) => a + p.min, 0) || 1;
  return (
    <View>
      <View style={styles.bar}>
        {parts.map((p) => (
          <View key={p.key} style={{ flex: p.min || 0.0001, backgroundColor: STAGE_COLOR[p.key] }} />
        ))}
      </View>
      {parts.map((p) => (
        <View key={p.key} style={styles.row}>
          <View style={[styles.dot, { backgroundColor: STAGE_COLOR[p.key] }]} />
          <Text style={styles.name}>{STAGE_NAME[p.key]}</Text>
          <Text style={styles.time}>{formatMinutes(p.min)}</Text>
          <Text style={styles.pct}>{Math.round((p.min / total) * 100)}%</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 10 },
  name: { flex: 1, color: colors.text, fontSize: 14 },
  time: { color: colors.text, fontSize: 14, fontWeight: '600', width: 60, textAlign: 'right' },
  pct: { color: colors.textSecondary, fontSize: 13, width: 48, textAlign: 'right' },
});
