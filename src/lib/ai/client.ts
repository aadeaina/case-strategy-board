import { useStore } from '../store';

export type AiTask = 'extract' | 'ask' | 'review' | 'brief';

export class AiError extends Error {}

export interface AiStatus {
  claude: { configured: boolean; model: string };
  ollama: { reachable: boolean; models: string[] };
}

export async function fetchAiStatus(): Promise<AiStatus | null> {
  try {
    const r = await fetch('/api/ai/status');
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

/** Sends one structured-output task to the AI server with the provider chosen in Settings. */
export async function aiGenerate<T>(task: AiTask, system: string, prompt: string, schema: object): Promise<T> {
  const { aiProvider, ollamaModel } = useStore.getState();
  if (aiProvider === 'off') throw new AiError('AI features are turned off. Turn them on in Settings → Preferences.');

  let r: Response;
  try {
    r = await fetch('/api/ai/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: aiProvider, model: ollamaModel, task, system, prompt, schema }),
    });
  } catch {
    throw new AiError('Could not reach the AI server. Start it with `npm run ai-server`.');
  }
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new AiError(
      body.error ?? (r.status === 404 || r.status === 502 || r.status === 504
        ? 'Could not reach the AI server. Start it with `npm run ai-server`.'
        : `AI request failed (${r.status}).`),
    );
  }
  return body.data as T;
}
