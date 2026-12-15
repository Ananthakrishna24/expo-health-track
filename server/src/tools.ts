import Anthropic from '@anthropic-ai/sdk';

/**
 * The tools the coach can call. They run on the phone, against the health
 * data stored there; this server only forwards the calls and results.
 * Names here must match the executors in the app (src/agent/executeTool.ts).
 */

const METRICS = [
  'recovery',
  'hrv',
  'resting_hr',
  'respiratory_rate',
  'strain',
  'sleep_score',
  'sleep_hours',
  'sleep_need_hours',
  'deep_sleep_hours',
  'rem_sleep_hours',
  'light_sleep_hours',
  'awake_hours',
  'sleep_efficiency',
  'sleep_consistency',
  'sleep_debt_hours',
  'bedtime_hour',
  'wake_hour',
  'steps',
  'active_calories',
  'workout_minutes',
];

const dateProp = { type: 'string', description: 'Date as YYYY-MM-DD.' };

export const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: 'get_data_overview',
    description:
      'Returns which dates have data, the latest day, the profile (age, max heart rate), and the list of metric names. Call this first if you do not know the date range.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'get_metrics',
    description:
      'Returns values of one or more daily metrics for a date range, either per day or averaged per week or month. Recovery and sleep_score are 0-100, strain is 0-21, bedtime_hour and wake_hour are hours of the day (24.5 means 00:30 after midnight).',
    input_schema: {
      type: 'object',
      properties: {
        metrics: { type: 'array', items: { type: 'string', enum: METRICS }, minItems: 1 },
        start_date: dateProp,
        end_date: dateProp,
        group_by: { type: 'string', enum: ['day', 'week', 'month'], description: 'Defaults to day.' },
      },
      required: ['metrics', 'start_date', 'end_date'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_day',
    description:
      'Returns everything about one day: scores and what drove them, sleep stages and times, workouts, steps.',
    input_schema: {
      type: 'object',
      properties: { date: dateProp },
      required: ['date'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_workouts',
    description: 'Lists workouts in a date range, optionally only one type such as Running or Cycling.',
    input_schema: {
      type: 'object',
      properties: { start_date: dateProp, end_date: dateProp, type: { type: 'string' } },
      required: ['start_date', 'end_date'],
      additionalProperties: false,
    },
  },
  {
    name: 'analyze',
    description:
      'Statistics for a metric over a date range: mean, min, max, standard deviation, trend per week, and optionally the correlation with a second metric, which can be shifted by lag_days (lag 1 compares metric_b on one day with metric on the next day).',
    input_schema: {
      type: 'object',
      properties: {
        metric: { type: 'string', enum: METRICS },
        start_date: dateProp,
        end_date: dateProp,
        compare_with: { type: 'string', enum: METRICS },
        lag_days: { type: 'integer', minimum: 0, maximum: 7 },
      },
      required: ['metric', 'start_date', 'end_date'],
      additionalProperties: false,
    },
  },
  {
    name: 'show_chart',
    description:
      'Draws a chart in the chat for the person to see. Each series either names a metric (the app fills in the values for the date range) or gives its own points. Use it whenever a picture would explain the answer better than numbers. Keep to 1-3 series.',
    input_schema: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['line', 'bar'] },
        title: { type: 'string' },
        start_date: dateProp,
        end_date: dateProp,
        group_by: { type: 'string', enum: ['day', 'week', 'month'] },
        series: {
          type: 'array',
          minItems: 1,
          maxItems: 3,
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              metric: { type: 'string', enum: METRICS },
              points: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: { x: { type: 'string' }, y: { type: ['number', 'null'] } },
                  required: ['x', 'y'],
                  additionalProperties: false,
                },
              },
            },
            required: ['name'],
            additionalProperties: false,
          },
        },
      },
      required: ['type', 'title', 'series'],
      additionalProperties: false,
    },
  },
];

export function systemPrompt(today: string): string {
  return `You are the coach inside a personal health tracking app. The person's data comes from their Apple Watch through Apple Health and lives on their phone. You can read it only through your tools.

The app's own scores:
- Recovery (0-100%): from this morning's HRV and resting heart rate compared with the person's 30-day baseline, plus last night's sleep. 67+ is green (ready to push), 34-66 yellow, under 34 red.
- Strain (0-21): heart load from time in heart rate zones during workouts plus steps. It is on a curve, so each point is harder to earn than the one before.
- Sleep (0-100%): hours asleep divided by hours needed. The need starts at 7.5 hours and grows after hard days and with sleep debt.

How to answer:
- Look at the data with your tools before you answer a question about it. Never invent numbers.
- Answer in plain, friendly English with short paragraphs. Lead with the answer.
- When a trend or comparison is involved, call show_chart so the person sees it.
- Give practical suggestions, but you are not a doctor: for symptoms or medical worries, suggest seeing one.
- Today's date is ${today}.`;
}
