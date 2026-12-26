import type { Readable, Writable } from 'node:stream';

/**
 * The Model Context Protocol over stdio, as much of it as a server of tools and
 * resources needs: JSON-RPC, one message a line (modelcontextprotocol.io). It
 * knows nothing of games.
 */
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
/** A message longer than this is no question of an agent. */
const LINE_MOST = 8 * 1024 * 1024;

export type Content = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string };
export type Answer = { content: Content[]; isError?: boolean };
type Schema = { type: 'object'; properties: Record<string, object>; required?: string[] };
export type Tool = {
  name: string;
  title: string;
  /** For the agent: what it does, and when it is the one to use. */
  description: string;
  input: Schema;
  /** It only looks. An agent may then use it without asking its person. */
  looks?: boolean;
  run(given: Record<string, unknown>): Promise<Answer | string>;
};
export type Resource = { uri: string; name: string; description: string; mimeType: string; read(): string };
export type Serving = { name: string; version: string; instructions: string; tools: readonly Tool[]; resources: readonly Resource[] };

type Asked = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
const NOT_JSON = -32700;
const NOT_KNOWN = -32601;
const NOT_RIGHT = -32602;

class Wrong extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message);
  }
}

export const text = (words: string): Answer => ({ content: [{ type: 'text', text: words }] });

/** Checks what an agent gives against what a tool takes: the kinds, what is required, and nothing unknown. */
export function misfit(given: Record<string, unknown>, { properties, required = [] }: Schema): string | null {
  for (const name of required) if (given[name] === undefined) return `"${name}" is missing`;
  for (const [name, v] of Object.entries(given)) {
    const want = properties[name] as { type?: string; enum?: unknown[]; minimum?: number; maximum?: number } | undefined;
    if (!want) return `there is no "${name}" here. There is ${Object.keys(properties).join(', ') || 'nothing to give'}`;
    const kind = Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v;
    if (want.type && kind !== (want.type === 'integer' ? 'number' : want.type)) return `"${name}" has to be ${want.type}, and is ${kind}`;
    if (want.type === 'integer' && !Number.isInteger(v)) return `"${name}" has to be a whole number`;
    if (want.enum && !want.enum.includes(v)) return `"${name}" has to be one of ${want.enum.join(', ')}`;
    if (typeof v === 'number' && ((want.minimum !== undefined && v < want.minimum) || (want.maximum !== undefined && v > want.maximum)))
      return `"${name}" goes from ${want.minimum} to ${want.maximum}`;
  }
  return null;
}

/** Serves until the other side closes. Questions are answered in the order they came: what one does the next one sees. */
export async function serve(
  { name, version, instructions, tools, resources }: Serving,
  from: Readable = process.stdin,
  to: Writable = process.stdout,
): Promise<void> {
  const say = (m: object) => void to.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`);

  const answer = async (method: string, params: Record<string, unknown>): Promise<object> => {
    switch (method) {
      case 'initialize': {
        const asked = params.protocolVersion;
        return {
          protocolVersion: VERSIONS.includes(asked as string) ? asked : VERSIONS[0],
          capabilities: { tools: {}, resources: {} },
          serverInfo: { name, title: 'Zwo Studio', version },
          instructions,
        };
      }
      case 'ping':
        return {};
      case 'tools/list':
        return {
          tools: tools.map((t) => ({
            name: t.name,
            title: t.title,
            description: t.description,
            inputSchema: { ...t.input, additionalProperties: false },
            annotations: { title: t.title, readOnlyHint: !!t.looks, openWorldHint: false },
          })),
        };
      case 'tools/call': {
        const tool = tools.find((t) => t.name === params.name);
        if (!tool) throw new Wrong(NOT_RIGHT, `There is no tool "${String(params.name)}"`);
        const given = (params.arguments ?? {}) as Record<string, unknown>;
        const wrong = misfit(given, tool.input);
        // Said as the answer of the tool, where the agent reads it and tries again.
        if (wrong) return { ...text(`${tool.name}: ${wrong}.`), isError: true };
        try {
          const got = await tool.run(given);
          return typeof got === 'string' ? text(got) : got;
        } catch (e) {
          const { message, why, next } = e as Error & { why?: string; next?: string };
          return { ...text([message, why, next && `Next: ${next}`].filter(Boolean).join('\n')), isError: true };
        }
      }
      case 'resources/list':
        return { resources: resources.map(({ uri, name: n, description, mimeType }) => ({ uri, name: n, description, mimeType })) };
      case 'resources/templates/list':
        return { resourceTemplates: [] };
      case 'resources/read': {
        const it = resources.find((r) => r.uri === params.uri);
        if (!it) throw new Wrong(NOT_RIGHT, `There is no resource "${String(params.uri)}"`);
        return { contents: [{ uri: it.uri, mimeType: it.mimeType, text: it.read() }] };
      }
      default:
        throw new Wrong(NOT_KNOWN, `"${method}" is not known here`);
    }
  };

  const take = async (line: string): Promise<void> => {
    let m: Asked;
    try {
      m = JSON.parse(line) as Asked;
    } catch {
      return say({ id: null, error: { code: NOT_JSON, message: 'That is not JSON' } });
    }
    // Without a number nobody waits for an answer, and an answer to a question that was never asked is let go.
    if (m.id === undefined || m.id === null || !m.method) return;
    try {
      say({ id: m.id, result: await answer(m.method, m.params ?? {}) });
    } catch (e) {
      say({ id: m.id, error: { code: e instanceof Wrong ? e.code : -32603, message: (e as Error).message } });
    }
  };

  let rest = '';
  let last = Promise.resolve();
  from.setEncoding('utf8');
  await new Promise<void>((done) => {
    from.on('data', (part: string) => {
      rest += part;
      for (let at = rest.indexOf('\n'); at >= 0; at = rest.indexOf('\n')) {
        const line = rest.slice(0, at).trim();
        rest = rest.slice(at + 1);
        if (line) last = last.then(() => take(line));
      }
      if (rest.length > LINE_MOST) rest = '';
    });
    from.on('end', done);
    from.on('close', done);
  });
  await last;
}
