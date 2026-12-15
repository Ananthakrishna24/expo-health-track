import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

export type CoachSettings = { serverUrl: string; appToken: string };
const KEY = 'coach-settings-v1';

export async function loadCoachSettings(): Promise<CoachSettings> {
  const fallbackUrl = (Constants.expoConfig?.extra as any)?.agentApiUrl ?? '';
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) return { serverUrl: fallbackUrl, appToken: '', ...JSON.parse(raw) };
  } catch {
    // fall through to defaults
  }
  return { serverUrl: fallbackUrl, appToken: '' };
}

export async function saveCoachSettings(s: CoachSettings): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify({ serverUrl: s.serverUrl.trim().replace(/\/+$/, ''), appToken: s.appToken.trim() }));
}
