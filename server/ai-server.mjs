#!/usr/bin/env node
// AI relay for Case Board. The browser never holds a model credential: it
// sends a task's prompt and JSON schema here, and this server calls either
// Claude (Anthropic API) or a local Ollama model and returns parsed JSON.
//
//   npm run ai-server            # listens on :8787
//
// Claude credentials resolve the way the Anthropic SDK does (ANTHROPIC_API_KEY,
// ANTHROPIC_AUTH_TOKEN, or an `ant auth login` profile). Ollama is reached at
// OLLAMA_URL (default http://localhost:11434).

import http from 'node:http';
import Anthropic from '@anthropic-ai/sdk';

const PORT = parseInt(process.env.AI_PORT || process.env.PORT || '8787', 10);
const HOST = process.env.HOST || '127.0.0.1';
const OLLAMA_URL = (process.env.OLLAMA_URL || 'http://localhost:11434').replace(/\/$/, '');
const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5';
const MAX_BODY = 6 * 1024 * 1024;

// How hard to think, per task. Reviewing a whole board for gaps and
// contradictions is the hardest; answering one question the lightest.
const EFFORT = { extract: 'medium', ask: 'medium', review: 'high', brief: 'medium' };

let anthropic = null;
function claudeClient() {
  anthropic ??= new Anthropic();
  return anthropic;
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new HttpError(413, 'Request too large. Trim the sources attached to this board.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Request body is not valid JSON.');
  }
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

async function generateWithClaude({ task, system, prompt, schema }) {
  let response;
  try {
    response = await claudeClient().beta.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      // Opt in to server-side fallback so a safety-classifier decline is
      // retried on a fallback model inside the same call.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      messages: [{ role: 'user', content: prompt }],
      output_config: {
        effort: EFFORT[task] ?? 'medium',
        format: { type: 'json_schema', schema },
      },
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
      throw new HttpError(401, 'The AI server has no valid Claude credentials. Set ANTHROPIC_API_KEY where it runs.');
    }
    if (err instanceof Anthropic.RateLimitError) throw new HttpError(429, 'Claude is rate limiting requests. Try again shortly.');
    if (err instanceof Anthropic.BadRequestError) throw new HttpError(400, `Claude rejected the request: ${err.message}`);
    if (err instanceof Anthropic.APIConnectionError) throw new HttpError(502, 'Could not reach the Claude API from the AI server.');
    if (err instanceof Anthropic.APIError) throw new HttpError(502, `Claude API error ${err.status ?? ''}: ${err.message}`);
    // With no credential configured at all the SDK throws before any request,
    // as a plain Error rather than one of its API error classes.
    if (err instanceof Anthropic.AnthropicError || /authentication method/i.test(err?.message ?? '')) {
      throw new HttpError(401, 'Claude is not configured on the AI server. Set ANTHROPIC_API_KEY where it runs, or switch to Ollama in Settings.');
    }
    throw err;
  }

  if (response.stop_reason === 'refusal') {
    throw new HttpError(422, 'Claude declined this request.');
  }
  if (response.stop_reason === 'max_tokens') {
    throw new HttpError(502, 'The answer was cut off. Try a smaller board or fewer sources.');
  }
  const text = response.content.find((b) => b.type === 'text')?.text;
  if (!text) throw new HttpError(502, 'Claude returned no answer.');
  return { data: JSON.parse(text), model: response.model };
}

async function generateWithOllama({ system, prompt, schema, model }) {
  if (!model) throw new HttpError(400, 'Choose an Ollama model in Settings → Preferences.');
  let r;
  try {
    r = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        think: false,
        format: schema,
        options: { temperature: 0.2, num_ctx: 32768 },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: prompt },
        ],
      }),
    });
  } catch {
    throw new HttpError(502, `Could not reach Ollama at ${OLLAMA_URL}. Is it running?`);
  }
  if (!r.ok) throw new HttpError(502, `Ollama error ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const body = await r.json();
  const text = body.message?.content ?? '';
  try {
    return { data: JSON.parse(text), model };
  } catch {
    throw new HttpError(502, 'The local model did not return valid JSON. Try again or pick a larger model.');
  }
}

async function status() {
  const claudeConfigured = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE);
  let ollama = { reachable: false, models: [] };
  try {
    const r = await fetch(`${OLLAMA_URL}/api/tags`, { signal: AbortSignal.timeout(1500) });
    if (r.ok) {
      const body = await r.json();
      ollama = { reachable: true, models: (body.models ?? []).map((m) => m.name) };
    }
  } catch {
    // not running
  }
  return { claude: { configured: claudeConfigured, model: CLAUDE_MODEL }, ollama };
}

const server = http.createServer(async (req, res) => {
  // The app may be served from another origin (the static server on :4173).
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();

  try {
    if (req.method === 'GET' && req.url === '/api/ai/status') return send(res, 200, await status());

    if (req.method === 'POST' && req.url === '/api/ai/generate') {
      const body = await readJson(req);
      const { provider, task, system, prompt, schema, model } = body;
      if (!system || !prompt || !schema) throw new HttpError(400, 'system, prompt and schema are required.');
      const started = Date.now();
      const result =
        provider === 'ollama'
          ? await generateWithOllama({ system, prompt, schema, model })
          : provider === 'claude'
            ? await generateWithClaude({ task, system, prompt, schema })
            : (() => {
                throw new HttpError(400, `Unknown provider "${provider}".`);
              })();
      console.log(`[ai-server] ${provider} ${task} ${Date.now() - started}ms`);
      return send(res, 200, result);
    }

    send(res, 404, { error: 'Not found' });
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error('[ai-server]', err);
    send(res, status, { error: err instanceof HttpError ? err.message : 'Unexpected AI server error.' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[ai-server] listening on http://${HOST}:${PORT} (Claude model ${CLAUDE_MODEL}, Ollama ${OLLAMA_URL})`);
});
