import { DayData, Profile } from '../data/types';

/**
 * Our own daily scores. The formulas are written out in docs/SCORES.md.
 *
 * - Recovery (0-100%): how ready the body is today, from this morning's
 *   HRV and resting heart rate compared with the person's own recent
 *   baseline, plus how well they slept.
 * - Strain (0-21): how much load the heart took on today, from time
 *   spent in each heart rate zone during workouts plus everyday steps.
 *   It is on a curve, so going from 18 to 19 takes far more effort than
 *   going from 8 to 9.
 * - Sleep (0-100%): how much of the sleep the body needed it actually
 *   got, where the need grows after hard days and short nights.
 */

export type ZoneMinutes = [number, number, number, number, number]; // zones 1-5

export type DayScores = {
  date: string;
  recovery: number | null;
  recoveryParts: { hrv: number; rhr: number; sleep: number } | null;
  hrvBaseline: number | null;
  rhrBaseline: number | null;
  strain: number;
  zoneMinutes: ZoneMinutes;
  sleepScore: number | null;
  sleepNeedMin: number;
  sleepMin: number; // time actually asleep
  sleepEfficiency: number | null; // asleep / in bed, %
  sleepDebtMin: number;
  sleepConsistency: number | null; // 0-100, how regular bed and wake times are
};

export type ScoredDay = DayData & { scores: DayScores };

const BASELINE_DAYS = 30;
const BASE_SLEEP_NEED_MIN = 7.5 * 60;

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Heart rate zones as a share of max heart rate, and their weights. */
export const ZONES = [
  { name: 'Zone 1', from: 0.5, to: 0.6, weight: 1 },
  { name: 'Zone 2', from: 0.6, to: 0.7, weight: 2 },
  { name: 'Zone 3', from: 0.7, to: 0.8, weight: 3 },
  { name: 'Zone 4', from: 0.8, to: 0.9, weight: 4 },
  { name: 'Zone 5', from: 0.9, to: 1.01, weight: 5 },
];

/**
 * Exports only give a workout's average and max heart rate, not every
 * beat, so we spread the minutes across the zone of the average and the
 * zones next to it.
 */
export function workoutZoneMinutes(avgHR: number | null, minutes: number, maxHR: number): ZoneMinutes {
  const z: ZoneMinutes = [0, 0, 0, 0, 0];
  if (!avgHR) {
    z[0] = minutes; // unknown intensity: count it as easy
    return z;
  }
  const pct = avgHR / maxHR;
  let idx = ZONES.findIndex((zone) => pct >= zone.from && pct < zone.to);
  if (idx < 0) idx = pct < 0.5 ? -1 : 4;
  if (idx === -1) return z; // below zone 1, too easy to count
  z[idx] += minutes * 0.6;
  if (idx > 0) z[idx - 1] += minutes * 0.25;
  else z[idx] += minutes * 0.25;
  if (idx < 4) z[idx + 1] += minutes * 0.15;
  else z[idx] += minutes * 0.15;
  return z;
}

export function strainFromLoad(load: number): number {
  // Saturating curve: 21 is the ceiling that nobody quite reaches.
  return Math.round(21 * (1 - Math.exp(-load / 260)) * 10) / 10;
}

function computeStrain(day: DayData, profile: Profile): { strain: number; zoneMinutes: ZoneMinutes } {
  const zoneMinutes: ZoneMinutes = [0, 0, 0, 0, 0];
  for (const w of day.workouts) {
    const zm = workoutZoneMinutes(w.avgHR, w.durationMin, profile.maxHR);
    zm.forEach((m, i) => (zoneMinutes[i] += m));
  }
  const workoutLoad = zoneMinutes.reduce((a, m, i) => a + m * ZONES[i].weight, 0);
  // Everyday movement: 6 points of load per 1,000 steps.
  const stepLoad = (day.steps / 1000) * 6;
  return { strain: strainFromLoad(workoutLoad + stepLoad), zoneMinutes };
}

function asleepMin(day: DayData): number {
  if (!day.sleep) return 0;
  return day.sleep.lightMin + day.sleep.deepMin + day.sleep.remMin;
}

function minutesOfDay(iso: string): number {
  const d = new Date(iso);
  let m = d.getHours() * 60 + d.getMinutes();
  if (m < 12 * 60) m += 24 * 60; // bed times after midnight count as late, not early
  return m;
}

function stdev(xs: number[]): number {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
}

export function scoreDays(days: DayData[], profile: Profile): ScoredDay[] {
  const out: ScoredDay[] = [];
  let sleepDebtMin = 0;

  for (let i = 0; i < days.length; i++) {
    const day = days[i];
    const prev = out[i - 1];
    const window = days.slice(Math.max(0, i - BASELINE_DAYS), i);

    // --- Sleep need and score.
    const prevStrain = prev?.scores.strain ?? 0;
    const strainExtra = Math.max(0, prevStrain - 10) * 4; // minutes per strain point over 10
    const debtExtra = Math.min(sleepDebtMin, 90) * 0.5; // pay back half the debt, capped
    const sleepNeedMin = Math.round(BASE_SLEEP_NEED_MIN + strainExtra + debtExtra);
    const slept = asleepMin(day);
    const sleepScore = day.sleep ? Math.round(clamp((slept / sleepNeedMin) * 100)) : null;
    sleepDebtMin = Math.max(0, Math.min(600, sleepDebtMin * 0.7 + (sleepNeedMin - slept)));
    const sleepEfficiency = day.sleep && day.sleep.inBedMin > 0 ? Math.round((slept / day.sleep.inBedMin) * 100) : null;

    // Consistency: how much bed and wake times vary over the last week.
    const week = [...days.slice(Math.max(0, i - 6), i), day].filter((d) => d.sleep);
    let sleepConsistency: number | null = null;
    if (week.length >= 3) {
      const spread =
        (stdev(week.map((d) => minutesOfDay(d.sleep!.start))) + stdev(week.map((d) => minutesOfDay(d.sleep!.end)))) / 2;
      sleepConsistency = Math.round(clamp(100 - spread * 0.9));
    }

    // --- Recovery.
    const hrvs = window.map((d) => d.hrv).filter((x): x is number => x != null);
    const rhrs = window.map((d) => d.restingHR).filter((x): x is number => x != null);
    const hrvBaseline = hrvs.length >= 5 ? mean(hrvs) : null;
    const rhrBaseline = rhrs.length >= 5 ? mean(rhrs) : null;
    let recovery: number | null = null;
    let recoveryParts: DayScores['recoveryParts'] = null;
    if (day.hrv != null && day.restingHR != null && hrvBaseline && rhrBaseline) {
      // HRV 30% under baseline scores 0, 30% over scores 100.
      const hrvPart = clamp(((day.hrv / hrvBaseline - 0.7) / 0.6) * 100);
      // Resting HR 12% over baseline scores 0, 12% under scores 100.
      const rhrPart = clamp(((1.12 - day.restingHR / rhrBaseline) / 0.24) * 100);
      const sleepPart = sleepScore ?? 60;
      recovery = Math.round(clamp(0.55 * hrvPart + 0.2 * rhrPart + 0.25 * sleepPart, 1, 99));
      recoveryParts = { hrv: Math.round(hrvPart), rhr: Math.round(rhrPart), sleep: Math.round(sleepPart) };
    }

    const { strain, zoneMinutes } = computeStrain(day, profile);

    out.push({
      ...day,
      scores: {
        date: day.date,
        recovery,
        recoveryParts,
        hrvBaseline: hrvBaseline ? Math.round(hrvBaseline) : null,
        rhrBaseline: rhrBaseline ? Math.round(rhrBaseline) : null,
        strain,
        zoneMinutes: zoneMinutes.map((m) => Math.round(m)) as ZoneMinutes,
        sleepScore,
        sleepNeedMin,
        sleepMin: slept,
        sleepEfficiency,
        sleepDebtMin: Math.round(sleepDebtMin),
        sleepConsistency,
      },
    });
  }
  return out;
}

/** A suggested strain for today based on recovery, as a range. */
export function strainTarget(recovery: number | null): [number, number] {
  if (recovery == null) return [10, 14];
  if (recovery >= 67) return [14, 18];
  if (recovery >= 34) return [10, 14];
  return [5, 10];
}

export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return `${h}:${String(m).padStart(2, '0')}`;
}
