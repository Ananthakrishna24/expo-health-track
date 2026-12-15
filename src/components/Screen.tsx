import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '../theme';

export function Screen({ children, scroll = true, topInset = true }: { children: React.ReactNode; scroll?: boolean; topInset?: boolean }) {
  const insets = useSafeAreaInsets();
  const pad = { paddingTop: topInset ? insets.top + spacing.sm : spacing.md, paddingHorizontal: spacing.lg };
  if (!scroll) return <View style={[styles.root, pad]}>{children}</View>;
  return (
    <ScrollView style={styles.root} contentContainerStyle={[pad, { paddingBottom: spacing.xxl }]}>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.bg } });
