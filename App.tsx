import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HealthProvider } from './src/data/HealthContext';
import { RootNavigator } from './src/navigation/RootNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <HealthProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </HealthProvider>
    </SafeAreaProvider>
  );
}
