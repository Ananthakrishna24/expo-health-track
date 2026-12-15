import { ChartSpec } from '../components/Chart';
import { Profile } from '../data/types';
import { ScoredDay } from '../scoring/scores';
import { colors } from '../theme';

/**
 * Runs the coach's tool calls on the phone, against the local data.
 * Only the result of each call is sent to the server, never the whole
 * data set.
 */

type Getter = (d: ScoredDay) => number | null;
const h = (min: number | null | undefined) => (min == null ? null : Math.round((min / 60) * 100) / 100);
function clockHour(iso: string | undefined, late: boolean): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  let hr = d.getHours() + d.getMinutes() / 60;
  if (late && hr < 12) hr += 24; // after-midnight bedtimes stay "late"
  return Math.round(hr * 100) / 100;
}

export const METRIC_GETTERS: Record<string, Getter> = {
  recovery: (d) => d.scores.recovery,
  hrv: (d) => d.hrv,
  resting_hr: (d) => d.restingHR,
  respiratory_rate: (d) => d.respiratoryRate,
  strain: (d) => d.scores.strain,
  sleep_score: (d) => d.scores.sleepScore,
  sleep_hours: (d) => (d.sleep ? h(d.scores.sleepMin) : null),
  sleep_need_hours: (d) => h(d.scores.sleepNeedMin),
  deep_sleep_hours: (d) => h(d.sleep?.deepMin),
  rem_sleep_hours: (d) => h(d.sleep?.remMin),
  light_sleep_hours: (d) => h(d.sleep?.lightMin),
  awake_hours: (d) => h(d.sleep?.awakeMin),
  sleep_efficiency: (d) => d.scores.sleepEfficiency,
  sleep_consistency: (d) => d.scores.sleepConsistency,
  sleep_debt_hours: (d) => h(d.scores.sleepDebtMin),
  bedtime_hour: (d) => clockHour(d.sleep?.start, true),
  wake_hour: (d) => clockHour(d.sleep?.end, false),
  steps: (d) => d.steps,
  active_calories: (d) => d.activeCalories,
  workout_minutes: (d) => d.workouts.reduce((a, w) => a + w.durationMin, 0),
};

const SERIES_COLORS = [colors.strain, colors.green, colors.sleep];
const METRIC_COLOR: Record<string, string> = {
  recovery: colors.green,
  hrv: colors.hrv,
  resting_hr: colors.rhr,
  strain: colors.strain,
  sleep_hours: colors.sleep,
  sleep_score: colors.sleep,
  steps: colors.steps,
};

const round = (x: number, p = 2) => Math.round(x * 10 ** p) / 10 ** p;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function inRange(days: ScoredDay[], start?: string, end?: string) {
  return days.filter((d) => (!start || d.date >= start) && (!end || d.date <= end));
}

function groupKey(date: string, by: string): string {
  if (by === 'month') return date.slice(0, 7);
  if (by === 'week') {
    const [y, m, dd] = date.split('-').map(Number);
    const dt = new Date(y, m - 1, dd);
    dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }
  return date;
}

function series(days: ScoredDay[], get: Getter, by = 'day'): { x: string; y: number | null }[] {
  if (by === 'day') return days.map((d) => ({ x: d.date, y: get(d) }));
  const groups = new Map<string, number[]>();
  for (const d of days) {
    const k = groupKey(d.date, by);
    if (!groups.has(k)) groups.set(k, []);
    const v = get(d);
    if (v != null) groups.get(k)!.push(v);
  }
  return [...groups.entries()].map(([x, vs]) => ({ x, y: vs.length ? round(mean(vs)) : null }));
}

function pearson(a: number[], b: number[]): number | null {
  if (a.length < 5) return null;
  const ma = mean(a);
  const mb = mean(b);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? round(num / Math.sqrt(da * db)) : null;
}

export type ToolOutput = { result: unknown; chart?: ChartSpec; isError?: boolean };

export function executeTool(name: string, input: any, days: ScoredDay[], profile: Profile | null): ToolOutput {
  const unknownMetric = (m: string) => !METRIC_GETTERS[m];
  try {
    switch (name) {
      case 'get_data_overview':
        return {
          result: {
            first_date: days[0]?.date ?? null,
            last_date: days[days.length - 1]?.date ?? null,
            days_with_data: days.length,
            profile,
            metrics: Object.keys(METRIC_GETTERS),
          },
        };

      case 'get_metrics': {
        const bad = (input.metrics as string[]).filter(unknownMetric);
        if (bad.length) return { result: `Unknown metrics: ${bad.join(', ')}`, isError: true };
        const range = inRange(days, input.start_date, input.end_date);
        const by = input.group_by ?? 'day';
        const out: Record<string, { x: string; y: number | null }[]> = {};
        for (const m of input.metrics as string[]) out[m] = series(range, METRIC_GETTERS[m], by);
        return { result: { group_by: by, rows: out } };
      }

      case 'get_day': {
        const d = days.find((x) => x.date === input.date);
        if (!d) return { result: `No data for ${input.date}.`, isError: true };
        const { stages, ...sleep } = d.sleep ?? ({} as any);
        void stages;
        return {
          result: {
            date: d.date,
            hrv_ms: d.hrv,
            resting_hr: d.restingHR,
            respiratory_rate: d.respiratoryRate,
            steps: d.steps,
            active_calories: d.activeCalories,
            sleep: d.sleep ? sleep : null,
            workouts: d.workouts,
            scores: d.scores,
          },
        };
      }

      case 'list_workouts': {
        const range = inRange(days, input.start_date, input.end_date);
        const list = range.flatMap((d) =>
          d.workouts
            .filter((w) => !input.type || w.type.toLowerCase() === String(input.type).toLowerCase())
            .map((w) => ({ date: d.date, ...w })),
        );
        return { result: { count: list.length, workouts: list.slice(0, 200) } };
      }

      case 'analyze': {
        if (unknownMetric(input.metric)) return { result: `Unknown metric ${input.metric}`, isError: true };
        const range = inRange(days, input.start_date, input.end_date);
        const get = METRIC_GETTERS[input.metric];
        const vals = range.map(get).filter((v): v is number => v != null);
        if (!vals.length) return { result: 'No values in that range.' };
        const m = mean(vals);
        const sd = Math.sqrt(mean(vals.map((v) => (v - m) ** 2)));
        // Trend: least-squares slope per day, reported per week.
        const pts = range.map((d, i) => [i, get(d)] as const).filter((p): p is readonly [number, number] => p[1] != null);
        const mx = mean(pts.map((p) => p[0]));
        const my = mean(pts.map((p) => p[1]));
        const sxx = pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
        const slope = sxx ? pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / sxx : 0;
        const result: Record<string, unknown> = {
          metric: input.metric,
          days: vals.length,
          mean: round(m),
          min: round(Math.min(...vals)),
          max: round(Math.max(...vals)),
          std_dev: round(sd),
          trend_per_week: round(slope * 7),
        };
        if (input.compare_with) {
          if (unknownMetric(input.compare_with)) return { result: `Unknown metric ${input.compare_with}`, isError: true };
          const lag = input.lag_days ?? 0;
          const other = METRIC_GETTERS[input.compare_with];
          const a: number[] = [];
          const b: number[] = [];
          for (let i = lag; i < range.length; i++) {
            const va = get(range[i]);
            const vb = other(range[i - lag]);
            if (va != null && vb != null) {
              a.push(va);
              b.push(vb);
            }
          }
          result.correlation = { with: input.compare_with, lag_days: lag, pairs: a.length, r: pearson(a, b) };
        }
        return { result };
      }

      case 'show_chart': {
        const range = inRange(days, input.start_date, input.end_date);
        const by = input.group_by ?? (range.length > 62 ? 'week' : 'day');
        const chartSeries = (input.series as any[]).map((s, i) => {
          if (s.metric) {
            if (unknownMetric(s.metric)) throw new Error(`Unknown metric ${s.metric}`);
            return {
              name: s.name,
              color: METRIC_COLOR[s.metric] ?? SERIES_COLORS[i % 3],
              points: series(range, METRIC_GETTERS[s.metric], by),
            };
          }
          const points = Array.isArray(s.points)
            ? s.points.slice(0, 400).map((p: any) => ({ x: String(p.x), y: typeof p.y === 'number' ? p.y : null }))
            : [];
          return { name: s.name, color: SERIES_COLORS[i % 3], points };
        });
        const onlyRecovery = input.series.length === 1 && input.series[0].metric === 'recovery';
        const chart: ChartSpec = {
          type: input.type === 'bar' ? 'bar' : 'line',
          title: String(input.title ?? ''),
          series: chartSeries,
          colorBy: onlyRecovery && input.type === 'bar' ? 'recovery' : undefined,
          yMin: onlyRecovery ? 0 : undefined,
          yMax: onlyRecovery ? 100 : undefined,
        };
        return { result: 'The chart is now shown to the person.', chart };
      }

      default:
        return { result: `Unknown tool ${name}`, isError: true };
    }
  } catch (e) {
    return { result: e instanceof Error ? e.message : String(e), isError: true };
  }
}
