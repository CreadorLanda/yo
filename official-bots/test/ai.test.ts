import { expect, test } from 'bun:test';

import { aiFromEnv, createAi } from '../src/lib/ai';
import { serverConnector } from '../src/github/github';

const reply = (content: string, status = 200) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });

test('asks for JSON, and moves to the next model when one is out of requests', async () => {
  const seen: any[] = [];
  const ai = createAi({
    apiKey: 'k',
    baseUrl: 'https://api.groq.com/openai/v1/',
    models: ['openai/gpt-oss-120b', 'other'],
    fetch: (async (url: string, init: RequestInit) => {
      const body = JSON.parse(init.body as string);
      seen.push({ url, auth: (init.headers as Record<string, string>).Authorization, body });
      return body.model === 'other' ? reply('```json\n{"title":"T"}\n```') : reply('', 429);
    }) as unknown as typeof fetch,
  });
  expect(await ai.json('rules', { notes: 'n' })).toEqual({ data: { title: 'T' }, model: 'other' });
  expect(ai.provider).toBe('Groq');
  expect(seen[0].url).toBe('https://api.groq.com/openai/v1/chat/completions');
  expect(seen[0].body).toMatchObject({ response_format: { type: 'json_object' }, reasoning_effort: 'low' });
  expect(seen[1].body.reasoning_effort).toBeUndefined();
});

test('an answer that is not an object is a failure, and errors never repeat what was sent', async () => {
  const bad = (content: string, status?: number) => createAi({ apiKey: 'k', baseUrl: 'https://ai.example/v1', models: ['m'], fetch: (async () => reply(content, status)) as unknown as typeof fetch });
  expect(bad('[1]').json('', {})).rejects.toThrow('not an object');
  expect(bad('hello').json('', {})).rejects.toThrow();
  expect(bad('the notes', 500).json('', {})).rejects.toThrow('m: HTTP 500');
});

test('no key means no AI; the models can be chosen', () => {
  expect(aiFromEnv({})).toBeNull();
  expect(aiFromEnv({ AI_API_KEY: 'k', AI_BASE_URL: 'https://openrouter.ai/api/v1', AI_MODEL: 'a, b' })?.provider).toBe('openrouter.ai');
});

test('a change is sent once, whatever the server answers; a read may be asked again', async () => {
  let status = 500;
  let body: object = { error: 'internal_error' };
  const hits: any[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      hits.push({ path: new URL(req.url).pathname, auth: req.headers.get('authorization'), body: req.method === 'POST' ? await req.json() : null });
      return Response.json(body, { status });
    },
  });
  try {
    const c = serverConnector(`http://127.0.0.1:${server.port}`, 'zsb_x');
    expect(await c.write('u', 'GITHUB_CREATE_AN_ISSUE', { title: 't' }).catch((e) => e.kind)).toBe('unsure');
    expect(hits).toEqual([{ path: '/api/bot/v1/integrations/github/execute', auth: 'Bot zsb_x', body: { user_id: 'u', action: 'GITHUB_CREATE_AN_ISSUE', arguments: { title: 't' } } }]);
    expect(await c.read('u', 'GITHUB_GET_AN_ISSUE', {}).catch((e) => e.kind)).toBe('unavailable');
    expect(hits).toHaveLength(3);
    const kinds: string[] = [];
    for (const [s, b] of [
      [404, { error: 'not_connected' }],
      [403, { error: 'not_granted' }],
      [403, { error: 'bot_not_verified' }],
      [422, { error: 'action_failed', detail: 'Not Found' }],
      [429, { error: 'rate_limited' }],
      [503, { error: 'integration_unavailable' }],
    ] as const) {
      [status, body] = [s, b];
      kinds.push(await c.write('u', 'X', {}).then(() => 'done', (e) => `${e.kind} ${e.detail}`.trim()));
    }
    expect(kinds).toEqual(['account', 'account', 'unavailable bot_not_verified', 'refused Not Found', 'busy', 'unavailable integration_unavailable']);
  } finally {
    server.stop(true);
  }
});
