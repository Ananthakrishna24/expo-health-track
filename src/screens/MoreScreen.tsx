import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen } from '../components/Screen';
import { Card } from '../components/Card';
import { useHealth } from '../data/HealthContext';
import { SampleDataSource } from '../data/SampleDataSource';
import { ExportDataSource, hasBundledExport } from '../data/ExportDataSource';
import { loadCoachSettings, saveCoachSettings } from '../agent/settings';
import { useAppNavigation } from '../navigation/types';
import { colors, spacing } from '../theme';

export function MoreScreen() {
  const navigation = useAppNavigation();
  const { source, setSource, days } = useHealth();
  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');
  const [saved, setSaved] = useState(false);
  const [check, setCheck] = useState<string | null>(null);

  useEffect(() => {
    loadCoachSettings().then((s) => {
      setUrl(s.serverUrl);
      setToken(s.appToken);
    });
  }, []);

  async function save() {
    await saveCoachSettings({ serverUrl: url, appToken: token });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  async function testConnection() {
    await saveCoachSettings({ serverUrl: url, appToken: token });
    setCheck('Checking...');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(`${url.trim().replace(/\/+$/, '')}/health`, {
        headers: { authorization: `Bearer ${token.trim()}` },
        signal: controller.signal,
      });
      const body = await res.json();
      setCheck(body.tokenOk ? 'Connected. The coach is ready.' : 'Server found, but the app token does not match.');
    } catch {
      setCheck('Could not reach the server. Check it is running, the address is right and both devices are on the same Wi-Fi.');
    } finally {
      clearTimeout(timer);
    }
  }

  const exportAvailable = hasBundledExport();

  return (
    <Screen>
      <Text style={styles.title}>Settings</Text>

      <Card title="Health data">
        <Option label="Sample data" detail="Six months of realistic made-up data" active={source.kind === 'sample'} onPress={() => setSource(new SampleDataSource())} />
        <Option
          label="My Apple Health export"
          detail={exportAvailable ? 'Loaded from your exported zip' : 'Not loaded yet. See the README for how to add it.'}
          active={source.kind === 'export'}
          disabled={!exportAvailable}
          onPress={() => setSource(new ExportDataSource())}
        />
        <Option label="Apple Health (live)" detail="Needs a development build of the app" active={false} disabled onPress={() => {}} />
        <Text style={styles.small}>
          {days.length} days loaded, {days[0]?.date ?? '-'} to {days[days.length - 1]?.date ?? '-'}
        </Text>
      </Card>

      <Card title="Coach server">
        <Text style={styles.label}>Server address</Text>
        <TextInput
          style={styles.input}
          value={url}
          onChangeText={setUrl}
          placeholder="http://192.168.1.20:8787"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
        <Text style={styles.label}>App token</Text>
        <TextInput
          style={styles.input}
          value={token}
          onChangeText={setToken}
          placeholder="The APP_TOKEN you set on the server"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
        />
        <Pressable style={styles.btn} onPress={save}>
          <Text style={styles.btnText}>{saved ? 'Saved' : 'Save'}</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.btnSecondary]} onPress={testConnection}>
          <Text style={[styles.btnText, styles.btnSecondaryText]}>Test connection</Text>
        </Pressable>
        {check ? <Text style={styles.small}>{check}</Text> : null}
      </Card>

      <Card title="About the scores" onPress={() => navigation.navigate('About')}>
        <Text style={styles.body}>How recovery, strain and sleep are worked out.</Text>
      </Card>
    </Screen>
  );
}

function Option({ label, detail, active, disabled, onPress }: { label: string; detail: string; active: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.option, disabled && { opacity: 0.45 }]}>
      <View style={[styles.radio, active && styles.radioOn]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.body}>{label}</Text>
        <Text style={styles.small}>{detail}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 28, fontWeight: '800', marginBottom: spacing.md },
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.textMuted, marginRight: 12 },
  radioOn: { borderColor: colors.green, backgroundColor: colors.green },
  body: { color: colors.text, fontSize: 15 },
  small: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  label: { color: colors.textSecondary, fontSize: 12, marginTop: spacing.sm, marginBottom: 6 },
  input: { backgroundColor: colors.cardRaised, color: colors.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  btn: { marginTop: spacing.md, backgroundColor: colors.green, borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  btnText: { color: '#06150D', fontWeight: '700' },
  btnSecondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.border, marginTop: spacing.sm },
  btnSecondaryText: { color: colors.text },
});
