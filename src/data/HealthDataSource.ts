import { DayData, Profile, SourceKind } from './types';

/**
 * The one interface every health data source implements.
 *
 * Today the app uses SampleDataSource or ExportDataSource. Once the app
 * runs as a development build, a HealthKitDataSource (for example built
 * on @kingstinct/react-native-healthkit) can implement this same
 * interface, and nothing else in the app has to change.
 */
export interface HealthDataSource {
  readonly kind: SourceKind;
  readonly label: string;
  /** Days in ascending date order, oldest first. */
  getDays(): Promise<DayData[]>;
  getProfile(): Promise<Profile>;
}
