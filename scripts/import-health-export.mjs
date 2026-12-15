#!/usr/bin/env node
/**
 * Turns an Apple Health "Export All Health Data" zip into the small JSON
 * file the app reads (src/data/healthExport.json).
 *
 * Usage:
 *   node scripts/import-health-export.mjs path/to/export.zip [--days 365]
 *
 * You can also pass the export.xml file itself instead of the zip.
 *
 * The export can be over a gigabyte, so the XML is read line by line as a
 * stream and only the records the app needs are kept. The output file is
 * listed in .gitignore, so your health data is never committed.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import yauzl from 'yauzl';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, '..', 'src', 'data', 'healthExport.json');

// ---------- arguments
const args = process.argv.slice(2);
const input = args.find((a) => !a.startsWith('--'));
const daysArg = args.indexOf('--days');
const KEEP_DAYS = daysArg >= 0 ? Number(args[daysArg + 1]) : 365;
if (!input) {
  console.error('Usage: node scripts/import-health-export.mjs path/to/export.zip [--days 365]');
  process.exit(1);
}

// ---------- open export.xml as a stream (from the zip or directly)
function openXmlStream(file) {
  if (file.toLowerCase().endsWith('.xml')) return Promise.resolve(fs.createReadStream(file));
  return new Promise((resolve, reject) => {
    yauzl.open(file, { lazyEntries: true }, (err, zip) => {
      if (err) return reject(err);
      zip.on('entry', (entry) => {
        if (/(^|\/)export\.xml$/.test(entry.fileName)) {
          zip.openReadStream(entry, (e, stream) => (e ? reject(e) : resolve(stream)));
        } else zip.readEntry();
      });
      zip.on('end', () => reject(new Error('No export.xml found inside the zip.')));
      zip.readEntry();
    });
  });
}

// ---------- helpers
const attr = (line, name) => {
  const m = line.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? m[1] : null;
};
// "2026-12-14 23:41:07 +0530" -> parts in the person's own local time
function parseLocal(s) {
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2}):(\d{2}) ([+-]\d{4})$/.exec(s ?? '');
  if (!m) return null;
  const iso = `${m[1]}T${m[2]}:${m[3]}:${m[4]}${m[5].slice(0, 3)}:${m[5].slice(3)}`;
  return { date: m[1], hour: Number(m[2]) + Number(m[3]) / 60, ms: Date.parse(iso), iso };
}
const addDays = (date, n) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const bucket = (map, key, make) => {
  if (!map.has(key)) map.set(key, make());
  return map.get(key);
};

const T = {
  hrv: 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
  rhr: 'HKQuantityTypeIdentifierRestingHeartRate',
  resp: 'HKQuantityTypeIdentifierRespiratoryRate',
  steps: 'HKQuantityTypeIdentifierStepCount',
  energy: 'HKQuantityTypeIdentifierActiveEnergyBurned',
  sleep: 'HKCategoryTypeIdentifierSleepAnalysis',
};
const SLEEP_STAGE = {
  HKCategoryValueSleepAnalysisAsleepCore: 'light',
  HKCategoryValueSleepAnalysisAsleepUnspecified: 'light',
  HKCategoryValueSleepAnalysisAsleep: 'light',
  HKCategoryValueSleepAnalysisAsleepDeep: 'deep',
  HKCategoryValueSleepAnalysisAsleepREM: 'rem',
  HKCategoryValueSleepAnalysisAwake: 'awake',
  HKCategoryValueSleepAnalysisInBed: 'inbed',
};
const WORKOUT_NAMES = {
  Running: 'Running',
  Cycling: 'Cycling',
  Walking: 'Walking',
  Hiking: 'Hiking',
  Swimming: 'Swimming',
  Yoga: 'Yoga',
  TraditionalStrengthTraining: 'Strength',
  FunctionalStrengthTraining: 'Strength',
  HighIntensityIntervalTraining: 'HIIT',
  CoreTraining: 'Core',
  Elliptical: 'Elliptical',
  Rowing: 'Rowing',
};
function workoutName(t) {
  const raw = (t ?? '').replace('HKWorkoutActivityType', '');
  return WORKOUT_NAMES[raw] ?? (raw.replace(/([a-z])([A-Z])/g, '$1 $2') || 'Workout');
}
function toKm(value, unit) {
  const v = Number(value);
  if (!isFinite(v)) return null;
  if (unit === 'km') return v;
  if (unit === 'mi') return v * 1.609344;
  if (unit === 'm') return v / 1000;
  return null;
}
function toKcal(value, unit) {
  const v = Number(value);
  if (!isFinite(v)) return null;
  return unit === 'kJ' ? v / 4.184 : v;
}

// ---------- collected data
const hrvByDate = new Map(); // date -> { morning: [], all: [] }
const rhrByDate = new Map(); // date -> []
const respByNight = new Map(); // night date -> []
const stepsByDateSource = new Map(); // date -> Map(source -> sum)
const energyByDateSource = new Map();
const sleepSamples = []; // { source, stage, start, end }
const workouts = []; // { date, ... }
let dob = null;

function nightOf(p) {
  // A sample belongs to the night that ends on the next morning:
  // anything from 6 pm onwards counts towards the following date.
  return p.hour >= 18 ? addDays(p.date, 1) : p.date;
}

function handleRecord(line) {
  const type = attr(line, 'type');
  if (!type) return;
  const start = parseLocal(attr(line, 'startDate'));
  if (!start) return;
  const value = attr(line, 'value');
  const source = attr(line, 'sourceName') ?? '';
  switch (type) {
    case T.hrv: {
      const b = bucket(hrvByDate, start.date, () => ({ morning: [], all: [] }));
      const v = Number(value);
      b.all.push(v);
      if (start.hour < 10) b.morning.push(v);
      break;
    }
    case T.rhr:
      bucket(rhrByDate, start.date, () => []).push(Number(value));
      break;
    case T.resp:
      if (start.hour >= 20 || start.hour < 10) bucket(respByNight, nightOf(start), () => []).push(Number(value));
      break;
    case T.steps: {
      const m = bucket(stepsByDateSource, start.date, () => new Map());
      m.set(source, (m.get(source) ?? 0) + Number(value));
      break;
    }
    case T.energy: {
      const m = bucket(energyByDateSource, start.date, () => new Map());
      m.set(source, (m.get(source) ?? 0) + (toKcal(value, attr(line, 'unit')) ?? 0));
      break;
    }
    case T.sleep: {
      const end = parseLocal(attr(line, 'endDate'));
      const stage = SLEEP_STAGE[value];
      if (end && stage) sleepSamples.push({ source, stage, start, end });
      break;
    }
  }
}

// ---------- stream through the XML
const xml = await openXmlStream(input);
const rl = readline.createInterface({ input: xml, crlfDelay: Infinity });
let current = null; // workout being read
let lines = 0;
for await (const raw of rl) {
  lines++;
  if (lines % 2_000_000 === 0) process.stdout.write(`  read ${(lines / 1e6).toFixed(0)} million lines\n`);
  const line = raw.trim();
  if (line.startsWith('<Record ')) {
    if (!current) handleRecord(line);
  } else if (line.startsWith('<Workout ')) {
    const start = parseLocal(attr(line, 'startDate'));
    const end = parseLocal(attr(line, 'endDate'));
    if (!start || !end) continue;
    let duration = Number(attr(line, 'duration'));
    if (attr(line, 'durationUnit') === 'sec') duration /= 60;
    if (attr(line, 'durationUnit') === 'hr') duration *= 60;
    current = {
      date: start.date,
      type: workoutName(attr(line, 'workoutActivityType')),
      start: start.iso,
      durationMin: Math.round(isFinite(duration) ? duration : (end.ms - start.ms) / 60000),
      avgHR: null,
      maxHR: null,
      calories: toKcal(attr(line, 'totalEnergyBurned'), attr(line, 'totalEnergyBurnedUnit')),
      distanceKm: toKm(attr(line, 'totalDistance'), attr(line, 'totalDistanceUnit')),
    };
    if (line.endsWith('/>')) {
      workouts.push(current);
      current = null;
    }
  } else if (current && line.startsWith('<WorkoutStatistics ')) {
    const type = attr(line, 'type') ?? '';
    if (type.endsWith('HeartRate')) {
      current.avgHR = Math.round(Number(attr(line, 'average'))) || null;
      current.maxHR = Math.round(Number(attr(line, 'maximum'))) || null;
    } else if (type.endsWith('ActiveEnergyBurned')) {
      current.calories = toKcal(attr(line, 'sum'), attr(line, 'unit')) ?? current.calories;
    } else if (/Distance(WalkingRunning|Cycling|Swimming)$/.test(type)) {
      current.distanceKm = toKm(attr(line, 'sum'), attr(line, 'unit')) ?? current.distanceKm;
    }
  } else if (current && line.startsWith('</Workout>')) {
    workouts.push(current);
    current = null;
  } else if (line.startsWith('<Me ')) {
    dob = attr(line, 'HKCharacteristicTypeIdentifierDateOfBirth') || null;
  }
}
console.log(`Read ${lines.toLocaleString()} lines.`);

// ---------- build sleep per night
const nights = new Map(); // night -> Map(source -> samples)
for (const s of sleepSamples) {
  const bySource = bucket(nights, nightOf(s.start), () => new Map());
  bucket(bySource, s.source, () => []).push(s);
}
function buildNight(bySource) {
  // Several devices may log the same night. Prefer the one with stage
  // data (Apple Watch), then the one with the most time asleep.
  let best = null;
  let bestScore = -1;
  for (const samples of bySource.values()) {
    const staged = samples.some((s) => s.stage === 'deep' || s.stage === 'rem');
    const asleep = samples.filter((s) => s.stage !== 'inbed' && s.stage !== 'awake').reduce((a, s) => a + (s.end.ms - s.start.ms), 0);
    const score = (staged ? 1e12 : 0) + asleep;
    if (score > bestScore) {
      bestScore = score;
      best = samples;
    }
  }
  const stagedSamples = best.filter((s) => s.stage !== 'inbed').sort((a, b) => a.start.ms - b.start.ms);
  if (!stagedSamples.length) {
    // Only "in bed" data: count it all as light sleep.
    const inBed = best.sort((a, b) => a.start.ms - b.start.ms);
    stagedSamples.push(...inBed.map((s) => ({ ...s, stage: 'light' })));
  }
  const mins = { awake: 0, light: 0, deep: 0, rem: 0 };
  const stages = [];
  let cursor = stagedSamples[0].start.ms;
  for (const s of stagedSamples) {
    const gap = Math.round((s.start.ms - cursor) / 60000);
    if (gap >= 2 && gap < 120) {
      mins.awake += gap;
      stages.push({ stage: 'awake', minutes: gap });
    }
    const m = Math.max(0, Math.round((s.end.ms - Math.max(s.start.ms, cursor)) / 60000));
    if (m > 0) {
      mins[s.stage] += m;
      const last = stages[stages.length - 1];
      if (last && last.stage === s.stage) last.minutes += m;
      else stages.push({ stage: s.stage, minutes: m });
    }
    cursor = Math.max(cursor, s.end.ms);
  }
  const startS = stagedSamples[0].start;
  const endS = stagedSamples.reduce((a, s) => (s.end.ms > a.ms ? s.end : a), stagedSamples[0].end);
  const asleep = mins.light + mins.deep + mins.rem;
  if (asleep < 90) return null; // a nap or noise, not a night's sleep
  return {
    start: startS.iso,
    end: endS.iso,
    inBedMin: Math.round((endS.ms - startS.ms) / 60000),
    awakeMin: mins.awake,
    lightMin: mins.light,
    deepMin: mins.deep,
    remMin: mins.rem,
    stages,
  };
}

// ---------- assemble days
const maxOfSources = (m) => (m ? Math.max(...m.values()) : 0);
const allDates = new Set([
  ...hrvByDate.keys(),
  ...rhrByDate.keys(),
  ...nights.keys(),
  ...stepsByDateSource.keys(),
  ...workouts.map((w) => w.date),
]);
const sortedDates = [...allDates].sort();
const lastDate = sortedDates[sortedDates.length - 1];
const firstKept = lastDate ? addDays(lastDate, -(KEEP_DAYS - 1)) : null;

const days = [];
for (const date of sortedDates) {
  if (firstKept && date < firstKept) continue;
  const hrv = hrvByDate.get(date);
  const hrvVal = hrv ? avg(hrv.morning.length ? hrv.morning : hrv.all) : null;
  const rhr = avg(rhrByDate.get(date) ?? []);
  const resp = avg(respByNight.get(date) ?? []);
  const night = nights.get(date);
  days.push({
    date,
    hrv: hrvVal != null ? Math.round(hrvVal) : null,
    restingHR: rhr != null ? Math.round(rhr) : null,
    respiratoryRate: resp != null ? Math.round(resp * 10) / 10 : null,
    sleep: night ? buildNight(night) : null,
    workouts: workouts
      .filter((w) => w.date === date)
      .map(({ date: _d, ...w }) => ({ ...w, calories: w.calories != null ? Math.round(w.calories) : null, distanceKm: w.distanceKm != null ? Math.round(w.distanceKm * 10) / 10 : null })),
    steps: Math.round(maxOfSources(stepsByDateSource.get(date))),
    activeCalories: Math.round(maxOfSources(energyByDateSource.get(date))),
  });
}

// ---------- profile
let age = 30;
if (dob) {
  const b = new Date(dob);
  const ref = lastDate ? new Date(lastDate) : new Date();
  age = ref.getFullYear() - b.getFullYear() - (ref < new Date(ref.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0);
}
const observedMax = Math.max(0, ...workouts.map((w) => w.maxHR ?? 0));
const maxHR = Math.max(Math.round(208 - 0.7 * age), observedMax);

fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), profile: { age, maxHR }, days }));
const withSleep = days.filter((d) => d.sleep).length;
const withHrv = days.filter((d) => d.hrv != null).length;
console.log(`Wrote ${days.length} days to ${path.relative(process.cwd(), OUT)} (${withSleep} with sleep, ${withHrv} with HRV, ${workouts.filter((w) => !firstKept || w.date >= firstKept).length} workouts).`);
console.log('Restart the app and it will use your data. You can switch back to sample data in Settings.');
