// The app's own model of one day of health data. Every data source
// (sample data, an Apple Health export, or live HealthKit later)
// produces this same shape, so the rest of the app never cares where
// the numbers came from.

export type SleepRecord = {
  start: string; // ISO time the person went to bed
  end: string; // ISO time they got up
  inBedMin: number;
  awakeMin: number;
  lightMin: number; // Apple calls this "Core"
  deepMin: number;
  remMin: number;
  /** Optional stage timeline for the hypnogram, in order. */
  stages?: { stage: 'awake' | 'light' | 'deep' | 'rem'; minutes: number }[];
};

export type Workout = {
  type: string; // e.g. "Running", "Cycling", "Strength"
  start: string; // ISO
  durationMin: number;
  avgHR: number | null;
  maxHR: number | null;
  calories: number | null;
  distanceKm: number | null;
};

export type DayData = {
  date: string; // YYYY-MM-DD, the day the sleep ended (the "morning")
  hrv: number | null; // ms, SDNN as Apple Watch reports it
  restingHR: number | null; // bpm
  respiratoryRate: number | null; // breaths per minute during sleep
  sleep: SleepRecord | null; // the main sleep that ended this morning
  workouts: Workout[];
  steps: number;
  activeCalories: number;
};

export type Profile = {
  age: number;
  maxHR: number;
};

/** Which kind of source the data came from, shown in Settings. */
export type SourceKind = 'sample' | 'export' | 'healthkit';
