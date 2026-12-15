import { ChartSpec } from '../components/Chart';
import { Profile } from '../data/types';
import { ScoredDay } from '../scoring/scores';
import { executeTool } from './executeTool';
import { CoachSettings } from './settings';

/**
 * The coach's conversation loop, run on the phone.
 *
 * The phone sends the conversation to our small server, which holds the
 * Claude API key. When Claude asks for data, the phone runs the tool
 * locally and sends back only that result. This repeats until Claude
 * gives its answer.
 */

// The API's own message shapes. Assistant content is stored exactly as
// returned (thinking blocks included) and sent back unchanged.
export type ApiMessage = { role: 'user' | 'assistant'; content: any };

/** What the chat screen shows. */
export type ChatItem =
  | { kind: 'user'; text: string }
  | { kind: 'assistant'; text: string }
  | { kind: 'chart'; spec: ChartSpec }
  | { kind: 'status'; text: string }
  | { kind: 'error'; text: string };

const MAX_STEPS = 12;

const TOOL_STATUS: Record<string, string> = {
  get_data_overview: 'Checking what data you have',
  get_metrics: 'Reading your metrics',
  get_day: 'Looking at a day in detail',
  list_workouts: 'Going through your workouts',
  analyze: 'Crunching the numbers',
  show_chart: 'Drawing a chart',
};

export async function runCoachTurn(opts: {
  settings: CoachSettings;
  history: ApiMessage[];
  userText: string;
  days: ScoredDay[];
  profile: Profile | null;
  onItem: (item: ChatItem) => void;
}): Promise<ApiMessage[]> {
  const { settings, days, profile, onItem } = opts;
  const messages: ApiMessage[] = [...opts.history, { role: 'user', content: opts.userText }];
  const today = days[days.length - 1]?.date;

  for (let step = 0; step < MAX_STEPS; step++) {
    const res = await fetch(`${settings.serverUrl}/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${settings.appToken}` },
      body: JSON.stringify({ messages, today }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error ?? `Server returned ${res.status}`);

    const content: any[] = body.content ?? [];
    messages.push({ role: 'assistant', content });

    for (const block of content) {
      if (block.type === 'text' && block.text.trim()) onItem({ kind: 'assistant', text: block.text.trim() });
    }

    if (body.stop_reason === 'refusal') {
      onItem({ kind: 'error', text: "The coach couldn't answer that one. Try asking another way." });
      return messages;
    }
    if (body.stop_reason !== 'tool_use') return messages;

    const toolUses = content.filter((b) => b.type === 'tool_use');
    const results = toolUses.map((tu) => {
      onItem({ kind: 'status', text: TOOL_STATUS[tu.name] ?? 'Working' });
      const out = executeTool(tu.name, tu.input ?? {}, days, profile);
      if (out.chart) onItem({ kind: 'chart', spec: out.chart });
      return {
        type: 'tool_result',
        tool_use_id: tu.id,
        content: typeof out.result === 'string' ? out.result : JSON.stringify(out.result),
        ...(out.isError ? { is_error: true } : {}),
      };
    });
    // All results of one step go back together in a single message.
    messages.push({ role: 'user', content: results });
  }
  onItem({ kind: 'error', text: 'The coach took too many steps on that question, so I stopped it.' });
  return messages;
}
