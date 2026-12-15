import { NavigatorScreenParams, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

export type TabParams = {
  Today: undefined;
  Trends: undefined;
  Coach: undefined;
  More: undefined;
};

export type RootStackParams = {
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  Recovery: { date: string };
  Strain: { date: string };
  Sleep: { date: string };
  About: undefined;
};

export function useAppNavigation() {
  return useNavigation<NativeStackNavigationProp<RootStackParams>>();
}
