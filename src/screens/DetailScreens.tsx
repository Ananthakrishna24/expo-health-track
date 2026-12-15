import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen } from '../components/Screen';
import { Card, Stat } from '../components/Card';
import { ScoreRing } from '../components/ScoreRing';
import { Chart } from '../components/Chart';
import { SectionTitle, WorkoutRow } from '../components/Bits';
import { Hypnogram, StageBreakdown } from '../components/SleepViews';
import { useHealth } from '../data/HealthContext';
import { dayByDate, daysEnding, prettyDate } from '../data/helpers';
import { formatMinutes, strainTarget, ZONES } from '../scoring/scores';
import { colors, recoveryColor, spacing } from '../theme';
import type { RootStackParams } from '../navigation/types';

const RECOVERY_BANDS = [
  { from: 0, to: 34, color: colors.red },
  { from: 34, to: 67, color: colors.yellow },
  { from: 67, to: 100, color: colors.green },
];

function Contributor({ label, value, detail, score }: { label: string; value: string; detail: string; score: number | null }) {
  const c = score == null ? colors.textMuted : recoveryColor(score);
  return (
    <View style={styles.contrib}>
      <View style={{ flex: 1 }}>
        <Text style={styles.contribLabel}>{label}</Text>
        <Text style={styles.contribDetail}>{detail}</Text>
      </View>
      <Text style={[styles.contribValue, { color: c }]}>{value}</Text>
    </View>
  );
}

function Header({ date }: { date: string }) {
  return <Text style={styles.header}>{prettyDate(date)}</Text>;
}

export function RecoveryScreen({ route }: NativeStackScreenProps<RootStackParams, 'Recovery'>) {
  const { days } = useHealth();
  const day = dayByDate(days, route.params?.date);
  if (!day) return null;
  const s = day.scores;
  const month = daysEnding(days, day.date, 30);
  const diff = (v: number | null, base: number | null, unit: string) =>
    v == null || base == null ? 'No baseline yet' : `${v - base >= 0 ? '+' : ''}${v - base} ${unit} vs your usual ${base}`;

  return (
    <Screen topInset={false}>
      <Header date={day.date} />
      <View style={styles.hero}>
        <ScoreRing
          size={170}
          stroke={14}
          progress={(s.recovery ?? 0) / 100}
          color={s.recovery != null ? recoveryColor(s.recovery) : colors.textMuted}
          value={s.recovery != null ? String(s.recovery) : '--'}
          unit="%"
          label="Recovery"
        />
      </View>

      <Card title="What drove it">
        <Contributor label="Heart rate variability" value={day.hrv != null ? `${day.hrv} ms` : '--'} detail={diff(day.hrv, s.hrvBaseline, 'ms')} score={s.recoveryParts?.hrv ?? null} />
        <Contributor label="Resting heart rate" value={day.restingHR != null ? `${day.restingHR} bpm` : '--'} detail={diff(day.restingHR, s.rhrBaseline, 'bpm')} score={s.recoveryParts?.rhr ?? null} />
        <Contributor label="Sleep" value={s.sleepScore != null ? `${s.sleepScore}%` : '--'} detail={`${formatMinutes(s.sleepMin)} of ${formatMinutes(s.sleepNeedMin)} needed`} score={s.sleepScore} />
        <Contributor label="Respiratory rate" value={day.respiratoryRate != null ? `${day.respiratoryRate}` : '--'} detail="Breaths per minute while asleep" score={null} />
      </Card>

      <SectionTitle>Recovery, last 30 days</SectionTitle>
      <Card>
        <Chart spec={{ type: 'bar', colorBy: 'recovery', yMin: 0, yMax: 100, series: [{ name: 'Recovery', points: month.map((d) => ({ x: d.date, y: d.scores.recovery })) }] }} />
      </Card>

      <SectionTitle>HRV and its baseline</SectionTitle>
      <Card>
        <Chart
          spec={{
            type: 'line',
            unit: 'ms',
            series: [
              { name: 'HRV', color: colors.hrv, points: month.map((d) => ({ x: d.date, y: d.hrv })) },
              { name: '30-day baseline', color: colors.textMuted, points: month.map((d) => ({ x: d.date, y: d.scores.hrvBaseline })) },
            ],
          }}
        />
      </Card>

      <SectionTitle>Resting heart rate</SectionTitle>
      <Card>
        <Chart spec={{ type: 'line', unit: 'bpm', series: [{ name: 'Resting HR', color: colors.rhr, points: month.map((d) => ({ x: d.date, y: d.restingHR })) }] }} />
      </Card>
    </Screen>
  );
}

export function StrainScreen({ route }: NativeStackScreenProps<RootStackParams, 'Strain'>) {
  const { days } = useHealth();
  const day = dayByDate(days, route.params?.date);
  if (!day) return null;
  const s = day.scores;
  const [lo, hi] = strainTarget(s.recovery);
  const month = daysEnding(days, day.date, 30);
  const maxZone = Math.max(1, ...s.zoneMinutes);
  const zoneColors = ['#5F6A73', colors.strain, colors.green, colors.yellow, colors.red];

  return (
    <Screen topInset={false}>
      <Header date={day.date} />
      <View style={styles.hero}>
        <ScoreRing size={170} stroke={14} progress={s.strain / 21} color={colors.strain} value={s.strain.toFixed(1)} label="Strain" />
        <Text style={styles.heroSub}>
          Suggested for this recovery: {lo} to {hi}
        </Text>
      </View>

      <Card title="Time in heart rate zones">
        {ZONES.map((z, i) => (
          <View key={z.name} style={styles.zoneRow}>
            <Text style={styles.zoneName}>
              {z.name} <Text style={styles.zonePct}>{Math.round(z.from * 100)}-{Math.min(100, Math.round(z.to * 100))}%</Text>
            </Text>
            <View style={styles.zoneTrack}>
              <View style={[styles.zoneFill, { width: `${(s.zoneMinutes[i] / maxZone) * 100}%`, backgroundColor: zoneColors[i] }]} />
            </View>
            <Text style={styles.zoneMin}>{s.zoneMinutes[i]} min</Text>
          </View>
        ))}
      </Card>

      <Card title="Activities">
        {day.workouts.length ? day.workouts.map((w, i) => <WorkoutRow key={i} w={w} />) : <Text style={styles.muted}>No workouts on this day.</Text>}
        <View style={[styles.row, { marginTop: spacing.md }]}>
          <Stat label="Steps" value={day.steps.toLocaleString()} />
          <Stat label="Active calories" value={`${day.activeCalories}`} />
        </View>
      </Card>

      <SectionTitle>Strain, last 30 days</SectionTitle>
      <Card>
        <Chart spec={{ type: 'bar', yMin: 0, yMax: 21, series: [{ name: 'Strain', color: colors.strain, points: month.map((d) => ({ x: d.date, y: d.scores.strain })) }] }} />
      </Card>
    </Screen>
  );
}

export function SleepScreen({ route }: NativeStackScreenProps<RootStackParams, 'Sleep'>) {
  const { days } = useHealth();
  const day = dayByDate(days, route.params?.date);
  if (!day) return null;
  const s = day.scores;
  const month = daysEnding(days, day.date, 30);

  return (
    <Screen topInset={false}>
      <Header date={day.date} />
      <View style={styles.hero}>
        <ScoreRing size={170} stroke={14} progress={(s.sleepScore ?? 0) / 100} color={colors.sleep} value={s.sleepScore != null ? String(s.sleepScore) : '--'} unit="%" label="Sleep" />
        <Text style={styles.heroSub}>
          {formatMinutes(s.sleepMin)} asleep of {formatMinutes(s.sleepNeedMin)} needed
        </Text>
      </View>

      {day.sleep ? (
        <>
          <Card title="Stages through the night">
            <Hypnogram sleep={day.sleep} />
          </Card>
          <Card title="Time in each stage">
            <StageBreakdown sleep={day.sleep} />
          </Card>
        </>
      ) : (
        <Card>
          <Text style={styles.muted}>No sleep recorded for this night.</Text>
        </Card>
      )}

      <Card title="Sleep health">
        <View style={styles.row}>
          <Stat label="Efficiency" value={s.sleepEfficiency != null ? `${s.sleepEfficiency}%` : '--'} sub="asleep while in bed" />
          <Stat label="Consistency" value={s.sleepConsistency != null ? `${s.sleepConsistency}%` : '--'} sub="regular bed and wake times" />
        </View>
        <View style={[styles.row, { marginTop: spacing.md }]}>
          <Stat label="Sleep debt" value={formatMinutes(s.sleepDebtMin)} sub="carried from recent nights" />
          <Stat label="Respiratory rate" value={day.respiratoryRate != null ? `${day.respiratoryRate}` : '--'} sub="breaths per minute" />
        </View>
      </Card>

      <SectionTitle>Hours of sleep vs need, last 30 days</SectionTitle>
      <Card>
        <Chart
          spec={{
            type: 'line',
            unit: 'h',
            series: [
              { name: 'Asleep', color: colors.sleep, points: month.map((d) => ({ x: d.date, y: Math.round((d.scores.sleepMin / 60) * 10) / 10 })) },
              { name: 'Needed', color: colors.textMuted, points: month.map((d) => ({ x: d.date, y: Math.round((d.scores.sleepNeedMin / 60) * 10) / 10 })) },
            ],
          }}
        />
      </Card>
    </Screen>
  );
}

export { RECOVERY_BANDS };

const styles = StyleSheet.create({
  header: { color: colors.textSecondary, textAlign: 'center', fontSize: 13, marginBottom: spacing.md },
  hero: { alignItems: 'center', marginBottom: spacing.xl },
  heroSub: { color: colors.textSecondary, marginTop: spacing.md, fontSize: 14 },
  contrib: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  contribLabel: { color: colors.text, fontSize: 15, fontWeight: '600' },
  contribDetail: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  contribValue: { fontSize: 16, fontWeight: '700' },
  zoneRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  zoneName: { color: colors.text, width: 112, fontSize: 13 },
  zonePct: { color: colors.textMuted, fontSize: 11 },
  zoneTrack: { flex: 1, height: 8, backgroundColor: colors.cardRaised, borderRadius: 4, overflow: 'hidden', marginHorizontal: 8 },
  zoneFill: { height: 8, borderRadius: 4 },
  zoneMin: { color: colors.textSecondary, width: 56, textAlign: 'right', fontSize: 12 },
  row: { flexDirection: 'row' },
  muted: { color: colors.textSecondary },
});
