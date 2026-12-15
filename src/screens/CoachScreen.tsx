import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Chart } from '../components/Chart';
import { useHealth } from '../data/HealthContext';
import { ApiMessage, ChatItem, runCoachTurn } from '../agent/coach';
import { CoachSettings, loadCoachSettings } from '../agent/settings';
import { useAppNavigation } from '../navigation/types';
import { colors, radius, spacing } from '../theme';

const SUGGESTIONS = [
  'How has my recovery changed this month?',
  'Does a late bedtime hurt my HRV?',
  'Chart my sleep against strain for the last 2 weeks',
  'Which workouts strain me the most?',
];

export function CoachScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useAppNavigation();
  const { days, profile } = useHealth();
  const [settings, setSettings] = useState<CoachSettings | null>(null);
  const [items, setItems] = useState<ChatItem[]>([]);
  const [history, setHistory] = useState<ApiMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);

  useFocusEffect(
    useCallback(() => {
      loadCoachSettings().then(setSettings);
    }, []),
  );
  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
  }, [items.length]);

  const configured = !!settings?.serverUrl && !!settings?.appToken;

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy || !settings) return;
    setInput('');
    setBusy(true);
    setItems((xs) => [...xs, { kind: 'user', text: q }]);
    try {
      const next = await runCoachTurn({
        settings,
        history,
        userText: q,
        days,
        profile,
        onItem: (item) =>
          setItems((xs) => {
            // Replace the last status line instead of stacking them.
            const base = xs.length && xs[xs.length - 1].kind === 'status' ? xs.slice(0, -1) : xs;
            return [...base, item];
          }),
      });
      setHistory(next);
    } catch (e) {
      setItems((xs) => [...xs, { kind: 'error', text: e instanceof Error ? e.message : String(e) }]);
    } finally {
      setItems((xs) => xs.filter((x) => x.kind !== 'status'));
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={0}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Text style={styles.title}>Coach</Text>
        {items.length ? (
          <Pressable
            hitSlop={10}
            onPress={() => {
              setItems([]);
              setHistory([]);
            }}
          >
            <Text style={styles.clear}>New chat</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl }}>
        {!configured ? (
          <View style={styles.setup}>
            <Ionicons name="chatbubbles-outline" size={28} color={colors.textSecondary} />
            <Text style={styles.setupTitle}>Connect the coach</Text>
            <Text style={styles.setupText}>
              The coach talks to Claude through your own small server, so the API key never sits on your phone. Add the
              server address and app token in Settings to start chatting.
            </Text>
            <Pressable style={styles.setupBtn} onPress={() => navigation.navigate('Tabs', { screen: 'More' })}>
              <Text style={styles.setupBtnText}>Open Settings</Text>
            </Pressable>
          </View>
        ) : items.length === 0 ? (
          <View>
            <Text style={styles.intro}>Ask anything about your recovery, sleep, strain or workouts. I can pull your data and draw charts.</Text>
            {SUGGESTIONS.map((s) => (
              <Pressable key={s} style={styles.suggestion} onPress={() => send(s)}>
                <Text style={styles.suggestionText}>{s}</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          items.map((item, i) => {
            switch (item.kind) {
              case 'user':
                return (
                  <View key={i} style={[styles.bubble, styles.userBubble]}>
                    <Text style={styles.userText}>{item.text}</Text>
                  </View>
                );
              case 'assistant':
                return (
                  <View key={i} style={[styles.bubble, styles.botBubble]}>
                    <Text style={styles.botText}>{item.text.replace(/\*\*(.+?)\*\*/g, '$1')}</Text>
                  </View>
                );
              case 'chart':
                return (
                  <View key={i} style={styles.chartCard}>
                    <Chart spec={item.spec} />
                  </View>
                );
              case 'status':
                return (
                  <View key={i} style={styles.status}>
                    <ActivityIndicator size="small" color={colors.textSecondary} />
                    <Text style={styles.statusText}>{item.text}</Text>
                  </View>
                );
              case 'error':
                return (
                  <Text key={i} style={styles.error}>
                    {item.text}
                  </Text>
                );
            }
          })
        )}
        {busy && !items.some((x) => x.kind === 'status') ? (
          <View style={styles.status}>
            <ActivityIndicator size="small" color={colors.textSecondary} />
            <Text style={styles.statusText}>Thinking</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.inputRow, { paddingBottom: spacing.sm }]}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder={configured ? 'Ask your coach' : 'Set up the coach first'}
          placeholderTextColor={colors.textMuted}
          editable={configured && !busy}
          multiline
          onSubmitEditing={() => send(input)}
        />
        <Pressable onPress={() => send(input)} disabled={!configured || busy || !input.trim()} style={styles.sendBtn}>
          <Ionicons name="arrow-up-circle" size={34} color={configured && input.trim() && !busy ? colors.green : colors.border} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: spacing.lg },
  title: { color: colors.text, fontSize: 28, fontWeight: '800' },
  clear: { color: colors.strain, fontWeight: '600', marginBottom: 6 },
  intro: { color: colors.textSecondary, fontSize: 15, lineHeight: 21, marginBottom: spacing.lg },
  suggestion: { backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  suggestionText: { color: colors.text, fontSize: 14 },
  bubble: { borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm, maxWidth: '88%' },
  userBubble: { alignSelf: 'flex-end', backgroundColor: colors.strain },
  botBubble: { alignSelf: 'flex-start', backgroundColor: colors.card },
  userText: { color: '#06121C', fontSize: 15, fontWeight: '500' },
  botText: { color: colors.text, fontSize: 15, lineHeight: 21 },
  chartCard: { backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  status: { flexDirection: 'row', alignItems: 'center', marginVertical: spacing.sm },
  statusText: { color: colors.textSecondary, marginLeft: 8, fontSize: 13 },
  error: { color: colors.red, marginVertical: spacing.sm },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  input: { flex: 1, color: colors.text, backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, fontSize: 15, maxHeight: 120 },
  sendBtn: { marginLeft: 6, marginBottom: 2 },
  setup: { alignItems: 'center', marginTop: spacing.xxl, paddingHorizontal: spacing.lg },
  setupTitle: { color: colors.text, fontSize: 18, fontWeight: '700', marginTop: spacing.md },
  setupText: { color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm, lineHeight: 20 },
  setupBtn: { marginTop: spacing.lg, backgroundColor: colors.cardRaised, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20 },
  setupBtnText: { color: colors.text, fontWeight: '600' },
});
