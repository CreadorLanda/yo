import { describe, expect, test } from 'bun:test';
import { PassThrough } from 'node:stream';
import { misfit, serve, type Tool } from '../../src/mcp/server.ts';

const add: Tool = {
  name: 'add',
  title: 'Add',
  description: 'Adds two numbers.',
  input: {
    type: 'object',
    properties: { a: { type: 'integer', minimum: 0, maximum: 9 }, how: { type: 'string', enum: ['up', 'down'] } },
    required: ['a'],
  },
  looks: true,
  run: async ({ a }) => {
    if (a === 9) throw Object.assign(new Error('too much'), { why: 'nine is the most', next: 'zwo less' });
    return `${Number(a) + 1}`;
  },
};
/** Says some lines to a server and brings back what it answers, until it is told that nobody is there. */
async function talk(
  ...lines: (object | string)[]
): Promise<{ id: number; result?: Record<string, unknown>; error?: { code: number; message: string } }[]> {
  const [from, to] = [new PassThrough(), new PassThrough()];
  let said = '';
  to.on('data', (d) => (said += d));
  const over = serve(
    {
      name: 'x',
      version: '1',
      instructions: 'how',
      tools: [add],
      resources: [{ uri: 'x://a', name: 'A', description: 'a', mimeType: 'text/plain', read: () => 'words' }],
    },
    from,
    to,
  );
  const all = lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n';
  // In pieces that respect nothing, as a pipe gives them.
  for (let i = 0; i < all.length; i += 7) from.write(all.slice(i, i + 7));
  from.end();
  await over;
  return said
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}
const call = (id: number, args: object, name = 'add') => ({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } });

describe('the protocol that agents speak', () => {
  test('begins with the version that both know, and says what there is', async () => {
    const [hello, list, res] = await talk(
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } },
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      { jsonrpc: '2.0', id: 3, method: 'resources/read', params: { uri: 'x://a' } },
    );
    expect(hello.result).toMatchObject({ protocolVersion: '2025-03-26', instructions: 'how' });
    expect((list.result!.tools as object[])[0]).toMatchObject({
      name: 'add',
      inputSchema: { additionalProperties: false },
      annotations: { readOnlyHint: true },
    });
    expect(res.result!.contents).toEqual([{ uri: 'x://a', mimeType: 'text/plain', text: 'words' }]);
    expect((await talk({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '1999-01-01' } }))[0].result!.protocolVersion).toBe(
      '2025-11-25',
    );
  });
  test('answers in the order it was asked, and to each its own', async () => {
    const all = await talk(call(5, { a: 1 }), call(6, { a: 2 }), call(7, { a: 3 }));
    expect(all.map((m) => [m.id, (m.result!.content as { text: string }[])[0].text])).toEqual([
      [5, '2'],
      [6, '3'],
      [7, '4'],
    ]);
  });
  test('what is wrong is said where the agent reads it, and the next one still works', async () => {
    const [broke, missing, unknown, ok] = await talk(call(1, { a: 9 }), call(2, {}), call(3, {}, 'fly'), call(4, { a: 1 }));
    expect(broke.result).toEqual({ content: [{ type: 'text', text: 'too much\nnine is the most\nNext: zwo less' }], isError: true });
    expect(missing.result!.isError).toBe(true);
    expect(unknown.error!.code).toBe(-32602);
    expect(ok.result!.isError).toBeUndefined();
    const [bad, method] = await talk('{not json', { jsonrpc: '2.0', id: 1, method: 'fly' });
    expect([bad.error!.code, method.error!.code]).toEqual([-32700, -32601]);
  });
  test('what does not fit a tool never reaches it', () => {
    const wrong = (given: Record<string, unknown>) => misfit(given, add.input);
    expect(wrong({ a: 1, how: 'up' })).toBeNull();
    for (const bad of [{}, { a: 'x' }, { a: 1.5 }, { a: 10 }, { a: -1 }, { a: 1, how: 'sideways' }, { a: 1, b: 2 }, { a: [1] }, { a: null }])
      expect(wrong(bad)).not.toBeNull();
  });
});
