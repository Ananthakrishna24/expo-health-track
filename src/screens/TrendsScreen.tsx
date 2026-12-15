import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Screen } from '../components/Screen';
import { Card } from '../components/Card';
import { Chart, ChartSpec } from '../components/Chart';
import { Segmented } from '../components/Bits';
import { useHealth } from '../data/HealthContext';
import { avg } from '../data/helpers';
import { ScoredDay } from '../scoring/scores';
import { colors, spacing } from '../theme';

type Range = '1W' | '1M' | '3M' | '6M';
const RANGE_DAYS: Record<Range, number> = { '1W': 7, '1M': 30, '3M': 91, '6M': 182 };

type Metric = {
  key: string;
  title: string;
  unit: string;
  color: string;
  get: (d: ScoredDay) => number | null;
  higherIsBetter: boolean;
  chart: 'bar' | 'line';
  colorBy?: 'recovery';
  digits?: number;
};

export const METRICS: Metric[] = [
  { key: 'recovery', title: 'Recovery', unit: '%', color: colors.green, get: (d) => d.scores.recovery, higherIsBetter: true, chart: 'bar', colorBy: 'recovery' },
  { key: 'hrv', title: 'Heart rate variability', unit: 'ms', color: colors.hrv, get: (d) => d.hrv, higherIsBetter: true, chart: 'line' },
  { key: 'rhr', title: 'Resting heart rate', unit: 'bpm', color: colors.rhr, get: (d) => d.restingHR, higherIsBetter: false, chart: 'line' },
  { key: 'strain', title: 'Strain', unit: '', color: colors.strain, get: (d) => d.scores.strain, higherIsBetter: true, chart: 'bar', digits: 1 },
  { key: 'sleep', title: 'Hours of sleep', unit: 'h', color: colors.sleep, get: (d) => d.scores.sleepMin / 60, higherIsBetter: true, chart: 'bar', digits: 1 },
  { key: 'steps', title: 'Steps', unit: '', color: colors.steps, get: (d) => d.steps, higherIsBetter: true, chart: 'bar' },
];

/** Group days into weeks (by the Monday that starts each week). */
function weekly(days: ScoredDay[], get: (d: ScoredDay) => number | null) {
  const groups = new Map<string, (number | null)[]>();
  for (const d of days) {
    const [y, m, dd] = d.date.split('-').map(Number);
    const dt = new Date(y, m - 1, dd);
    const monday = new Date(dt);
    monday.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
    const key = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(get(d));
  }
  return [...groups.entries()].map(([x, vals]) => {
    const a = avg(vals);
    return { x, y: a == null ? null : Math.round(a * 10) / 10 };
  });
}

function fmt(v: number | null, digits = 0) {
  if (v == null) return '--';
  return digits ? v.toFixed(digits) : Math.round(v).toLocaleString();
}

export function TrendsScreen() {
  const { days } = useHealth();
  const [range, setRange] = useState<Range>('1M');
  const n = RANGE_DAYS[range];
  const current = useMemo(() => days.slice(-n), [days, n]);
  const previous = useMemo(() => days.slice(-2 * n, -n), [days, n]);

  return (
    <Screen>
      <Text style={styles.title}>Trends</Text>
      <Segmented options={['1W', '1M', '3M', '6M'] as Range[]} value={range} onChange={setRange} />
      {METRICS.map((m) => {
        const now = avg(current.map(m.get));
        const before = avg(previous.map(m.get));
        const delta = now != null && before != null ? now - before : null;
        const good = delta == null ? null : m.higherIsBetter ? delta >= 0 : delta <= 0;
        const points = n > 31 ? weekly(current, m.get) : current.map((d) => ({ x: d.date, y: m.get(d) == null ? null : Math.round(m.get(d)! * 10) / 10 }));
        const spec: ChartSpec = {
          type: m.chart,
          colorBy: m.colorBy,
          yMin: m.key === 'recovery' ? 0 : undefined,
          yMax: m.key === 'recovery' ? 100 : m.key === 'strain' ? 21 : undefined,
          series: [{ name: m.title, color: m.color, points }],
        };
        return (
          <Card key={m.key} title={m.title}>
            <View style={styles.summary}>
              <Text style={[styles.big, { color: m.color }]}>
                {fmt(now, m.digits)}
                <Text style={styles.unit}> {m.unit}</Text>
              </Text>
              <Text style={styles.avgLabel}>{n > 31 ? 'daily average, shown by week' : 'daily average'}</Text>
              {delta != null ? (
                <Text style={[styles.delta, { color: good ? colors.green : colors.red }]}>
                  {delta >= 0 ? '▲' : '▼'} {fmt(Math.abs(delta), m.digits || (Math.abs(delta) < 10 ? 1 : 0))} vs previous period
                </Text>
              ) : null}
            </View>
            <Chart spec={spec} height={150} />
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 28, fontWeight: '800', marginBottom: spacing.md },
  summary: { marginBottom: spacing.sm },
  big: { fontSize: 26, fontWeight: '800' },
  unit: { fontSize: 14, color: colors.textSecondary, fontWeight: '600' },
  avgLabel: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  delta: { fontSize: 12, fontWeight: '700', marginTop: 4 },
});
