import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Workout } from '../data/types';
import { colors, spacing } from '../theme';

export function Segmented<T extends string>({ options, value, onChange }: { options: T[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.seg}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onChange(o)} style={[styles.segItem, o === value && styles.segActive]}>
          <Text style={[styles.segText, o === value && { color: colors.text }]}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const WORKOUT_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  Running: 'walk',
  Walking: 'walk',
  Cycling: 'bicycle',
  Strength: 'barbell',
  Swimming: 'water',
  Yoga: 'body',
  HIIT: 'flame',
};

export function WorkoutRow({ w }: { w: Workout }) {
  const t = new Date(w.start);
  return (
    <View style={styles.wrow}>
      <View style={styles.wicon}>
        <Ionicons name={WORKOUT_ICON[w.type] ?? 'fitness'} size={18} color={colors.strain} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.wtitle}>{w.type}</Text>
        <Text style={styles.wsub}>
          {t.getHours()}:{String(t.getMinutes()).padStart(2, '0')} · {w.durationMin} min
          {w.distanceKm ? ` · ${w.distanceKm} km` : ''}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {w.avgHR ? <Text style={styles.wtitle}>{w.avgHR} bpm</Text> : null}
        {w.calories ? <Text style={styles.wsub}>{w.calories} kcal</Text> : null}
      </View>
    </View>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return <Text style={styles.section}>{children}</Text>;
}

const styles = StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 10, padding: 3, marginBottom: spacing.md },
  segItem: { flex: 1, paddingVertical: 7, alignItems: 'center', borderRadius: 8 },
  segActive: { backgroundColor: colors.cardRaised },
  segText: { color: colors.textSecondary, fontWeight: '700', fontSize: 13 },
  wrow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  wicon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.cardRaised,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  wtitle: { color: colors.text, fontWeight: '600', fontSize: 14 },
  wsub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  section: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
});
