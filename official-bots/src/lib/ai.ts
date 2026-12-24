/**
 * A small client for any OpenAI-compatible chat API. The default is Groq's
 * free plan; another host needs only AI_BASE_URL and AI_MODEL.
 *
 * Free plans count requests per model, so `models` is a list: when one is out
 * of requests, the next is tried.
 */
export type AiConfig = {
  apiKey: string;
  baseUrl: string;
  models: string[];
  timeoutMs?: number;
  fetch?: typeof fetch;
};

export type AiAnswer = { data: Record<string, unknown>; model: string };

export interface Ai {
  /** Who runs the models, shown to people: the host's name. */
  readonly provider: string;
  /** Asks for a JSON object. Throws when no model answers with one. */
  json(system: string, input: unknown): Promise<AiAnswer>;
}

export const GROQ_URL = 'https://api.groq.com/openai/v1';
export const DEFAULT_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];

/** The AI set in the environment, or null: every bot must work without one. */
export function aiFromEnv(env: Record<string, string | undefined>): Ai | null {
  const apiKey = env.AI_API_KEY?.trim();
  if (!apiKey) return null;
  const models = (env.AI_MODEL ?? '').split(',').map((m) => m.trim()).filter(Boolean);
  return createAi({ apiKey, baseUrl: env.AI_BASE_URL?.trim() || GROQ_URL, models: models.length ? models : DEFAULT_MODELS });
}

function providerName(baseUrl: string): string {
  const host = new URL(baseUrl).hostname.replace(/^(?:api|www)\./, '');
  return host === 'groq.com' ? 'Groq' : host;
}

export function createAi(cfg: AiConfig): Ai {
  const call = cfg.fetch ?? fetch;
  const url = `${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`;

  async function ask(model: string, system: string, input: unknown): Promise<Record<string, unknown>> {
    const res = await call(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: JSON.stringify(input) },
        ],
        response_format: { type: 'json_object' },
        max_completion_tokens: 2000,
        // Only these models take the setting; others refuse the request.
        ...(model.includes('gpt-oss') ? { reasoning_effort: 'low' } : {}),
      }),
      signal: AbortSignal.timeout(cfg.timeoutMs ?? 20_000),
    });
    // The body is not repeated: it can quote what was sent.
    if (!res.ok) throw new Error(`${model}: HTTP ${res.status}`);
    const answer = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = answer.choices?.[0]?.message?.content ?? '';
    const data: unknown = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(`${model}: not an object`);
    return data as Record<string, unknown>;
  }

  return {
    provider: providerName(cfg.baseUrl),
    async json(system, input) {
      let last: unknown = new Error('no model configured');
      for (const model of cfg.models) {
        try {
          return { data: await ask(model, system, input), model };
        } catch (err) {
          last = err;
        }
      }
      throw last;
    },
  };
}
