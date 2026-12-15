import React from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radius, spacing } from '../theme';

type Props = {
  title?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
};

export function Card({ title, right, children, onPress, style }: Props) {
  const body = (
    <View style={[styles.card, style]}>
      {title || right ? (
        <View style={styles.header}>
          {title ? <Text style={styles.title}>{title}</Text> : <View />}
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      {body}
    </Pressable>
  );
}

export function Stat({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, color ? { color } : null]}>{value}</Text>
      {sub ? <Text style={styles.statSub}>{sub}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  title: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, color: colors.textSecondary, textTransform: 'uppercase' },
  statLabel: { fontSize: 11, color: colors.textMuted, fontWeight: '600', marginBottom: 4 },
  statValue: { fontSize: 20, color: colors.text, fontWeight: '700' },
  statSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
});
