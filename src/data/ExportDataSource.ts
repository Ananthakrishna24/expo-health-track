import { HealthDataSource } from './HealthDataSource';
import { DayData, Profile } from './types';

/**
 * Reads days that were converted from an Apple Health "Export All
 * Health Data" zip by scripts/import-health-export.mjs.
 *
 * That script writes src/data/healthExport.json. Metro needs a static
 * require, so the repo ships a tiny placeholder file with no days; the
 * import script overwrites it with real data.
 */
type ExportFile = { generatedAt: string | null; profile: Profile | null; days: DayData[] };

// eslint-disable-next-line @typescript-eslint/no-var-requires
const bundled: ExportFile = require('./healthExport.json');

export function hasBundledExport(): boolean {
  return Array.isArray(bundled.days) && bundled.days.length > 0;
}

export class ExportDataSource implements HealthDataSource {
  readonly kind = 'export' as const;
  readonly label = 'Apple Health export';

  async getDays(): Promise<DayData[]> {
    return [...bundled.days].sort((a, b) => a.date.localeCompare(b.date));
  }

  async getProfile(): Promise<Profile> {
    return bundled.profile ?? { age: 30, maxHR: 190 };
  }
}
