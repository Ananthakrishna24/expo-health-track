import { HealthDataSource } from './HealthDataSource';
import { DayData, Profile, SleepRecord, Workout } from './types';

/**
 * Realistic fake data for about six months, generated from a fixed
 * seed so it looks the same every time the app opens.
 *
 * The numbers are linked the way real bodies are: a hard training day
 * or a short night lowers the next morning's HRV and raises resting
 * heart rate, and long workouts burn more calories.
 */

// Small seeded random number generator (mulberry32).
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rand: () => number) {
  // Box-Muller
  const u = Math.max(rand(), 1e-9);
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const pad = (n: number) => String(n).padStart(2, '0');
export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const PROFILE: Profile = { age: 29, maxHR: 191 };

type Plan = { type: string; minutes: [number, number]; intensity: [number, number]; kmPerMin?: number };
const WEEK_PLAN: (Plan | null)[] = [
  // Sunday .. Saturday
  { type: 'Cycling', minutes: [75, 150], intensity: [0.66, 0.78], kmPerMin: 0.42 },
  { type: 'Strength', minutes: [40, 60], intensity: [0.55, 0.68] },
  { type: 'Running', minutes: [30, 50], intensity: [0.72, 0.85], kmPerMin: 0.17 },
  null,
  { type: 'Cycling', minutes: [45, 70], intensity: [0.7, 0.86], kmPerMin: 0.45 },
  { type: 'Strength', minutes: [40, 60], intensity: [0.55, 0.68] },
  { type: 'Running', minutes: [45, 80], intensity: [0.68, 0.8], kmPerMin: 0.16 },
];

function buildSleep(rand: () => number, wake: Date, totalMin: number): SleepRecord {
  // Split time in bed into stage cycles of about 90 minutes.
  const stages: SleepRecord['stages'] = [];
  let remaining = totalMin;
  let cycle = 0;
  stages.push({ stage: 'awake', minutes: Math.round(5 + rand() * 12) });
  remaining -= stages[0].minutes;
  while (remaining > 15) {
    const len = Math.min(remaining, Math.round(85 + gauss(rand) * 10));
    // Deep sleep is front-loaded, REM grows through the night.
    const deepShare = Math.max(0.04, 0.32 - cycle * 0.08 + gauss(rand) * 0.03);
    const remShare = Math.min(0.42, 0.12 + cycle * 0.07 + gauss(rand) * 0.03);
    const awakeShare = rand() < 0.35 ? 0.04 + rand() * 0.04 : 0;
    const deep = Math.round(len * deepShare);
    const rem = Math.round(len * remShare);
    const awake = Math.round(len * awakeShare);
    const light = Math.max(0, len - deep - rem - awake);
    stages.push({ stage: 'light', minutes: Math.round(light * 0.6) });
    if (deep) stages.push({ stage: 'deep', minutes: deep });
    stages.push({ stage: 'light', minutes: light - Math.round(light * 0.6) });
    if (rem) stages.push({ stage: 'rem', minutes: rem });
    if (awake) stages.push({ stage: 'awake', minutes: awake });
    remaining -= len;
    cycle++;
  }
  const sum = (s: string) =>
    stages.filter((x) => x.stage === s).reduce((a, b) => a + b.minutes, 0);
  const inBed = stages.reduce((a, b) => a + b.minutes, 0);
  const start = new Date(wake.getTime() - inBed * 60000);
  return {
    start: start.toISOString(),
    end: wake.toISOString(),
    inBedMin: inBed,
    awakeMin: sum('awake'),
    lightMin: sum('light'),
    deepMin: sum('deep'),
    remMin: sum('rem'),
    stages,
  };
}

export function generateSampleDays(numDays = 180, seed = 42, today = new Date()): DayData[] {
  const rand = rng(seed);
  const days: DayData[] = [];
  let fatigue = 0; // carries training load from one day to the next
  let fitnessTrend = 0; // slow improvement in HRV over months
  let lastSleepMin = 450;

  for (let i = numDays - 1; i >= 0; i--) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const dow = date.getDay();

    // --- Sleep that ended this morning, shaped by yesterday's load.
    const weekend = dow === 0 || dow === 6;
    let sleepMin = 445 + gauss(rand) * 40 + (weekend ? 35 : 0) - (rand() < 0.08 ? 110 : 0);
    sleepMin = Math.max(260, Math.min(590, sleepMin));
    const wake = new Date(date);
    wake.setHours(weekend ? 8 : 6, Math.round((weekend ? 10 : 35) + gauss(rand) * 20), 0, 0);
    const sleep = buildSleep(rand, wake, Math.round(sleepMin));

    // --- Morning physiology.
    fitnessTrend += 0.02;
    const sleepDebt = (450 - (sleep.inBedMin - sleep.awakeMin)) / 60; // hours short
    const illness = rand() < 0.015 ? 1 : 0;
    const hrv = Math.max(
      18,
      Math.round(52 + fitnessTrend * 0.08 + gauss(rand) * 7 - fatigue * 1.6 - sleepDebt * 3 - illness * 18),
    );
    const restingHR = Math.max(
      44,
      Math.round(57 - fitnessTrend * 0.015 + gauss(rand) * 2 + fatigue * 0.5 + sleepDebt * 0.8 + illness * 7),
    );
    const respiratoryRate = Math.round((14.6 + gauss(rand) * 0.4 + illness * 1.5) * 10) / 10;

    // --- Today's activity.
    const workouts: Workout[] = [];
    const plan = WEEK_PLAN[dow];
    const skip = rand() < 0.15 || illness;
    if (plan && !skip) {
      const minutes = Math.round(plan.minutes[0] + rand() * (plan.minutes[1] - plan.minutes[0]));
      const intensity = plan.intensity[0] + rand() * (plan.intensity[1] - plan.intensity[0]);
      const avgHR = Math.round(PROFILE.maxHR * intensity);
      const start = new Date(date);
      start.setHours(dow === 0 || dow === 6 ? 7 : 18, Math.round(rand() * 50), 0, 0);
      workouts.push({
        type: plan.type,
        start: start.toISOString(),
        durationMin: minutes,
        avgHR,
        maxHR: Math.min(PROFILE.maxHR, Math.round(avgHR * (1.12 + rand() * 0.06))),
        calories: Math.round(minutes * (avgHR / 100) * 7.2),
        distanceKm: plan.kmPerMin ? Math.round(minutes * plan.kmPerMin * (0.9 + rand() * 0.2) * 10) / 10 : null,
      });
    }
    const steps = Math.round(
      Math.max(1500, 7800 + gauss(rand) * 2200 + (workouts[0]?.type === 'Running' ? 5500 : 0) - illness * 4000),
    );
    const activeCalories = Math.round(steps * 0.04 + workouts.reduce((a, w) => a + (w.calories ?? 0), 0));

    const load = workouts.reduce((a, w) => a + w.durationMin * ((w.avgHR ?? 100) / PROFILE.maxHR), 0);
    fatigue = fatigue * 0.55 + load / 25;
    lastSleepMin = sleepMin;

    days.push({ date: isoDate(date), hrv, restingHR, respiratoryRate, sleep, workouts, steps, activeCalories });
  }
  void lastSleepMin;
  return days;
}

export class SampleDataSource implements HealthDataSource {
  readonly kind = 'sample' as const;
  readonly label = 'Sample data';
  private cache: DayData[] | null = null;

  async getDays(): Promise<DayData[]> {
    if (!this.cache) this.cache = generateSampleDays();
    return this.cache;
  }

  async getProfile(): Promise<Profile> {
    return PROFILE;
  }
}
