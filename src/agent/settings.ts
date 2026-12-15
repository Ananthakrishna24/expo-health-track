import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

export type CoachSettings = { serverUrl: string; appToken: string };
const KEY = 'coach-settings-v1';

/**
 * When the app is opened from `npm start`, Expo knows the computer's address
 * (for example 192.168.1.20:8081). The coach server runs on that same
 * computer on port 8787, so we can guess its address for you.
 */
function guessLocalServerUrl(): string {
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (!host || host.includes('exp.direct') || host.includes('ngrok')) return '';
  return `http://${host}:8787`;
}

export async function loadCoachSettings(): Promise<CoachSettings> {
  const fallbackUrl = (Constants.expoConfig?.extra as any)?.agentApiUrl || guessLocalServerUrl();
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<CoachSettings>;
      return { serverUrl: saved.serverUrl || fallbackUrl, appToken: saved.appToken ?? '' };
    }
  } catch {
    // fall through to defaults
  }
  return { serverUrl: fallbackUrl, appToken: '' };
}

export async function saveCoachSettings(s: CoachSettings): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify({ serverUrl: s.serverUrl.trim().replace(/\/+$/, ''), appToken: s.appToken.trim() }));
}
