import { ScoredDay } from '../scoring/scores';

export function dayByDate(days: ScoredDay[], date?: string): ScoredDay | null {
  if (!days.length) return null;
  if (!date) return days[days.length - 1];
  return days.find((d) => d.date === date) ?? days[days.length - 1];
}

/** The `count` days ending at `date` (inclusive). */
export function daysEnding(days: ScoredDay[], date: string, count: number): ScoredDay[] {
  const idx = days.findIndex((d) => d.date === date);
  const end = idx < 0 ? days.length : idx + 1;
  return days.slice(Math.max(0, end - count), end);
}

export function prettyDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

export function avg(xs: (number | null | undefined)[]): number | null {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
