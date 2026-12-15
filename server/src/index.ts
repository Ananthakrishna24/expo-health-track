import http from 'node:http';
import os from 'node:os';
import Anthropic from '@anthropic-ai/sdk';
import { TOOLS, systemPrompt } from './tools.js';

/**
 * A tiny backend for the app's chat coach.
 *
 * It keeps the Claude API key off the phone. The app sends the
 * conversation, this server adds the system prompt and tool list, asks
 * Claude for the next step and returns Claude's reply. When Claude wants
 * data, the app runs the tool on the phone and sends the result back in
 * the next request.
 *
 * Environment:
 *   ANTHROPIC_API_KEY   the Claude API key (or sign in with `ant auth login`)
 *   APP_TOKEN           a long random string; the app must send it, so
 *                       nobody else can use your key
 *   PORT                defaults to 8787
 *
 * Put them in server/.env (see .env.example) or set them in the terminal.
 */

// Read server/.env if it exists, so you don't have to type the variables each time.
try {
  process.loadEnvFile('.env');
} catch {
  // no .env file: use the variables already set in the terminal
}

const PORT = Number(process.env.PORT ?? 8787);
const APP_TOKEN = process.env.APP_TOKEN ?? '';
const MODEL = 'claude-opus-5-5';
const MAX_BODY_BYTES = 2_000_000;

if (!APP_TOKEN) {
  console.error('Set APP_TOKEN to a long random string before starting the server.');
  process.exit(1);
}

const client = new Anthropic();

function send(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function readJson(req: http.IncomingMessage): Promise<any> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error('Request too large');
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    // Lets the app check that it can reach the server and that its token matches.
    return send(res, 200, { ok: true, tokenOk: req.headers.authorization === `Bearer ${APP_TOKEN}` });
  }
  if (req.method !== 'POST' || req.url !== '/chat') return send(res, 404, { error: 'Not found' });
  if (req.headers.authorization !== `Bearer ${APP_TOKEN}`) return send(res, 401, { error: 'Unauthorized' });

  let body: { messages?: Anthropic.Beta.BetaMessageParam[]; today?: string };
  try {
    body = await readJson(req);
  } catch {
    return send(res, 400, { error: 'Invalid JSON' });
  }
  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return send(res, 400, { error: 'messages is required' });
  }
  const today = /^\d{4}-\d{2}-\d{2}$/.test(body.today ?? '') ? body.today! : new Date().toISOString().slice(0, 10);

  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: 'medium' },
      // If Claude declines a request for safety reasons, the API retries
      // it on a suitable fallback model within the same call.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: systemPrompt(today), cache_control: { type: 'ephemeral' } }],
      tools: TOOLS,
      messages: body.messages,
    });
    return send(res, 200, { content: response.content, stop_reason: response.stop_reason });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      console.error('Claude API key was rejected');
      return send(res, 502, { error: 'The server could not sign in to the Claude API.' });
    } else if (error instanceof Anthropic.RateLimitError) {
      return send(res, 429, { error: 'Too many requests. Try again in a minute.' });
    } else if (error instanceof Anthropic.BadRequestError) {
      console.error('Bad request:', error.message);
      return send(res, 400, { error: 'The request was not accepted.' });
    } else if (error instanceof Anthropic.APIError) {
      console.error(`API error ${error.status}:`, error.message);
      return send(res, 502, { error: 'The Claude API returned an error.' });
    }
    console.error(error);
    return send(res, 500, { error: 'Server error' });
  }
});

server.listen(PORT, () => {
  console.log(`Coach server listening on port ${PORT}`);
  // Print this computer's Wi-Fi addresses, so you know what to type in the app.
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family === 'IPv4' && !a.internal) console.log(`  In the app, use: http://${a.address}:${PORT}`);
    }
  }
});
