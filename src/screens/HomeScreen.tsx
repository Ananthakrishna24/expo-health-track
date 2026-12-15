import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Card, Stat } from '../components/Card';
import { ScoreRing } from '../components/ScoreRing';
import { Chart } from '../components/Chart';
import { SectionTitle, WorkoutRow } from '../components/Bits';
import { useHealth } from '../data/HealthContext';
import { daysEnding, prettyDate } from '../data/helpers';
import { formatMinutes, strainTarget } from '../scoring/scores';
import { colors, recoveryColor, recoveryZone, spacing } from '../theme';
import { useAppNavigation } from '../navigation/types';

const GUIDANCE = {
  green: 'Your body is well recovered. A good day to push hard.',
  yellow: 'You are partly recovered. Keep training steady and avoid going all out.',
  red: 'Your body is under strain. Take it easy and focus on sleep tonight.',
};

export function HomeScreen() {
  const navigation = useAppNavigation();
  const { days, loading, error, source } = useHealth();
  const [index, setIndex] = useState(days.length - 1);
  useEffect(() => setIndex(days.length - 1), [days.length]);

  if (loading) {
    return (
      <Screen scroll={false}>
        <ActivityIndicator color={colors.text} style={{ marginTop: 80 }} />
      </Screen>
    );
  }
  if (error || !days.length) {
    return (
      <Screen>
        <Text style={{ color: colors.red }}>{error ?? 'No data yet.'}</Text>
      </Screen>
    );
  }

  const day = days[Math.max(0, Math.min(index, days.length - 1))];
  const s = day.scores;
  const isToday = index === days.length - 1;
  const zone = s.recovery != null ? recoveryZone(s.recovery) : 'yellow';
  const [tLo, tHi] = strainTarget(s.recovery);
  const week = daysEnding(days, day.date, 7);

  return (
    <Screen>
      <View style={styles.topRow}>
        <Pressable hitSlop={12} onPress={() => setIndex((i) => Math.max(0, i - 1))}>
          <Ionicons name="chevron-back" size={22} color={colors.textSecondary} />
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.date}>{isToday ? 'Today' : prettyDate(day.date)}</Text>
          {source.kind === 'sample' ? <Text style={styles.badge}>Sample data</Text> : null}
        </View>
        <Pressable hitSlop={12} disabled={isToday} onPress={() => setIndex((i) => Math.min(days.length - 1, i + 1))}>
          <Ionicons name="chevron-forward" size={22} color={isToday ? colors.border : colors.textSecondary} />
        </Pressable>
      </View>

      <View style={styles.rings}>
        <Pressable onPress={() => navigation.navigate('Sleep', { date: day.date })}>
          <ScoreRing
            progress={(s.sleepScore ?? 0) / 100}
            color={colors.sleep}
            value={s.sleepScore != null ? String(s.sleepScore) : '--'}
            unit="%"
            label="Sleep"
            size={96}
          />
        </Pressable>
        <Pressable onPress={() => navigation.navigate('Recovery', { date: day.date })}>
          <ScoreRing
            progress={(s.recovery ?? 0) / 100}
            color={s.recovery != null ? recoveryColor(s.recovery) : colors.textMuted}
            value={s.recovery != null ? String(s.recovery) : '--'}
            unit="%"
            label="Recovery"
            size={124}
            stroke={11}
          />
        </Pressable>
        <Pressable onPress={() => navigation.navigate('Strain', { date: day.date })}>
          <ScoreRing progress={s.strain / 21} color={colors.strain} value={s.strain.toFixed(1)} label="Strain" size={96} />
        </Pressable>
      </View>

      <Card title={isToday ? "Today's outlook" : 'Outlook'}>
        <Text style={styles.guidance}>{s.recovery != null ? GUIDANCE[zone] : 'Not enough history yet to score recovery.'}</Text>
        <View style={styles.targetRow}>
          <Text style={styles.targetLabel}>Suggested strain</Text>
          <Text style={[styles.targetValue, { color: colors.strain }]}>
            {tLo} to {tHi}
          </Text>
        </View>
        <View style={styles.track}>
          <View style={[styles.trackTarget, { left: `${(tLo / 21) * 100}%`, width: `${((tHi - tLo) / 21) * 100}%` }]} />
          <View style={[styles.trackNow, { left: `${Math.min(98, (s.strain / 21) * 100)}%` }]} />
        </View>
        <Text style={styles.small}>The white mark shows the strain so far.</Text>
      </Card>

      <Card title="Key metrics" onPress={() => navigation.navigate('Recovery', { date: day.date })}>
        <View style={styles.statRow}>
          <Stat
            label="HRV"
            value={day.hrv != null ? `${day.hrv} ms` : '--'}
            sub={s.hrvBaseline ? `usual ${s.hrvBaseline}` : undefined}
            color={colors.hrv}
          />
          <Stat
            label="Resting HR"
            value={day.restingHR != null ? `${day.restingHR} bpm` : '--'}
            sub={s.rhrBaseline ? `usual ${s.rhrBaseline}` : undefined}
            color={colors.rhr}
          />
        </View>
        <View style={[styles.statRow, { marginTop: spacing.md }]}>
          <Stat label="Hours of sleep" value={formatMinutes(s.sleepMin)} sub={`needed ${formatMinutes(s.sleepNeedMin)}`} color={colors.sleep} />
          <Stat label="Steps" value={day.steps.toLocaleString()} sub={`${day.activeCalories} active kcal`} color={colors.steps} />
        </View>
      </Card>

      <SectionTitle>Activities</SectionTitle>
      <Card>
        {day.workouts.length ? (
          day.workouts.map((w, i) => <WorkoutRow key={i} w={w} />)
        ) : (
          <Text style={styles.small}>No workouts logged on this day.</Text>
        )}
      </Card>

      <SectionTitle>Last 7 days</SectionTitle>
      <Card onPress={() => navigation.navigate('Tabs', { screen: 'Trends' })}>
        <Chart
          height={140}
          spec={{
            type: 'bar',
            colorBy: 'recovery',
            yMin: 0,
            yMax: 100,
            series: [{ name: 'Recovery', points: week.map((d) => ({ x: d.date, y: d.scores.recovery })) }],
          }}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg },
  date: { color: colors.text, fontSize: 17, fontWeight: '700' },
  badge: { color: colors.yellow, fontSize: 11, fontWeight: '700', marginTop: 2 },
  rings: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xl },
  guidance: { color: colors.text, fontSize: 15, lineHeight: 21, marginBottom: spacing.md },
  targetRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  targetLabel: { color: colors.textSecondary, fontSize: 13 },
  targetValue: { fontSize: 14, fontWeight: '700' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.cardRaised, marginBottom: 8 },
  trackTarget: { position: 'absolute', top: 0, bottom: 0, backgroundColor: colors.strain, opacity: 0.45, borderRadius: 4 },
  trackNow: { position: 'absolute', top: -3, width: 3, height: 14, backgroundColor: colors.text, borderRadius: 2 },
  small: { color: colors.textSecondary, fontSize: 12 },
  statRow: { flexDirection: 'row' },
});
