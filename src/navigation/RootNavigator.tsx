import React from 'react';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { HomeScreen } from '../screens/HomeScreen';
import { TrendsScreen } from '../screens/TrendsScreen';
import { CoachScreen } from '../screens/CoachScreen';
import { MoreScreen } from '../screens/MoreScreen';
import { AboutScreen } from '../screens/AboutScreen';
import { RecoveryScreen, SleepScreen, StrainScreen } from '../screens/DetailScreens';
import { colors } from '../theme';
import type { RootStackParams, TabParams } from './types';

const Stack = createNativeStackNavigator<RootStackParams>();
const Tab = createBottomTabNavigator<TabParams>();

const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, text: colors.text, border: colors.border, primary: colors.green },
};

const TAB_ICONS: Record<keyof TabParams, keyof typeof Ionicons.glyphMap> = {
  Today: 'pulse',
  Trends: 'stats-chart',
  Coach: 'chatbubble-ellipses',
  More: 'settings-outline',
};

function Tabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border },
        tabBarIcon: ({ color, size }) => <Ionicons name={TAB_ICONS[route.name]} size={size} color={color} />,
      })}
    >
      <Tab.Screen name="Today" component={HomeScreen} />
      <Tab.Screen name="Trends" component={TrendsScreen} />
      <Tab.Screen name="Coach" component={CoachScreen} />
      <Tab.Screen name="More" component={MoreScreen} options={{ title: 'Settings' }} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
        <Stack.Screen name="Recovery" component={RecoveryScreen} />
        <Stack.Screen name="Strain" component={StrainScreen} />
        <Stack.Screen name="Sleep" component={SleepScreen} />
        <Stack.Screen name="About" component={AboutScreen} options={{ title: 'About the scores' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
