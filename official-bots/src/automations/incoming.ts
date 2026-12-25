import type { Reply } from '@zwosocial/bot';

import { Limiter } from './limit';
import { MAX_BODY, PayloadError, toReply } from './payload';
import type { AutomationsStore, Hook } from './store';

/**
 * Below what the API allows a bot (30 writes a minute in a chat, 600 requests
 * in all, about three for each message): going over it repeatedly gets the
 * bot suspended everywhere, and one noisy group must not do that to the rest.
 */
export const PER_CHAT_PER_MINUTE = 20;
export const TOTAL_PER_MINUTE = 100;

export type IncomingOptions = {
  store: AutomationsStore;
  /** Encrypts and posts; the message's id once the API has it. */
  send: (chatId: string, reply: Reply) => Promise<{ id: number }>;
  now?: () => number;
  /** How long the caller waits for the message before a 202. */
  patienceMs?: number;
};

const json = (status: number, body: object, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

/** Answers `POST /hooks/<id>/<token>`. What is posted is never logged or stored. */
export function incoming(opts: IncomingOptions) {
  const { store } = opts;
  const now = opts.now ?? Date.now;
  const perChat = new Limiter(PER_CHAT_PER_MINUTE);
  const total = new Limiter(TOTAL_PER_MINUTE);
  // A flood is written down once a minute, or it would push the rest out of the log.
  const floodLog = new Limiter(1);

  async function deliver(hook: Hook, reply: Reply): Promise<Response> {
    try {
      const { id } = await opts.send(hook.chatId, reply);
      store.log(hook.id, { at: now(), status: 200, ok: true, note: '' });
      return json(200, { ok: true, message_id: id });
    } catch (err) {
      const status = (err as { status?: number }).status;
      const [code, error] =
        status === 403 || status === 404 ? [410, 'not_in_group'] as const
        : status === 429 || status === 503 ? [503, 'unavailable'] as const
        : [502, 'not_sent'] as const;
      store.log(hook.id, { at: now(), status: code, ok: false, note: error });
      return json(code, { error });
    }
  }

  return async (req: Request): Promise<Response> => {
    const path = new URL(req.url).pathname;
    if (path === '/healthz') return json(200, { ok: true });
    const m = /^\/hooks\/([a-f0-9]{16})\/([A-Za-z0-9_-]{43})$/.exec(path);
    const hook = m && store.byToken(m[1], m[2]);
    // The same answer for a wrong id and a wrong token: neither can be guessed apart.
    if (!hook) return json(404, { error: 'not_found' });
    if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' }, { Allow: 'POST' });

    const refuse = (status: number, error: string, detail?: string) => {
      store.log(hook.id, { at: now(), status, ok: false, note: detail ? `${error}: ${detail}` : error });
      return json(status, { error, ...(detail ? { detail } : {}) });
    };

    const wait = perChat.take(hook.chatId, now()) || total.take('all', now());
    if (wait) {
      if (!floodLog.take(hook.id, now())) store.log(hook.id, { at: now(), status: 429, ok: false, note: 'rate_limited' });
      return json(429, { error: 'rate_limited', retry_after: wait }, { 'Retry-After': String(wait) });
    }
    if (!/^application\/json\b/i.test(req.headers.get('content-type') ?? '')) return refuse(415, 'json_only');

    let body: string | null;
    try {
      body = await read(req, MAX_BODY);
    } catch {
      return refuse(400, 'invalid_body');
    }
    if (body === null) return refuse(413, 'too_large');

    let reply: Reply;
    try {
      reply = toReply(JSON.parse(body), hook);
    } catch (err) {
      return err instanceof PayloadError ? refuse(422, 'invalid_payload', err.detail) : refuse(400, 'invalid_json');
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    const patience = new Promise<Response>((r) => {
      timer = setTimeout(() => r(json(202, { ok: true, queued: true })), opts.patienceMs ?? 20_000);
    });
    try {
      return await Promise.race([deliver(hook, reply), patience]);
    } finally {
      clearTimeout(timer);
    }
  };
}

/** The body, or null when it is larger than `max`, without reading the rest. */
async function read(req: Request, max: number): Promise<string | null> {
  if (Number(req.headers.get('content-length') ?? 0) > max) return null;
  if (!req.body) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
}
