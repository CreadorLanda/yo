import { createHmac, timingSafeEqual } from 'node:crypto';

import type { BotEvent } from './types.js';

/** How far a delivery's timestamp may be from this clock. */
export const SIGNATURE_WINDOW_SECONDS = 5 * 60;

/** Same cap as the Go SDK: refuse a delivery larger than 1 MiB. */
export const MAX_WEBHOOK_BODY_BYTES = 1 << 20;

/**
 * Read a request body without buffering more than `max` bytes. A missing or
 * honest Content-Length is not trusted on its own: the stream is capped too.
 */
export async function readBodyLimited(req: Request, max = MAX_WEBHOOK_BODY_BYTES): Promise<string | null> {
  const declared = req.headers.get('content-length');
  if (declared != null && declared !== '') {
    const n = Number(declared);
    if (!Number.isFinite(n) || n < 0 || n > max) return null;
  }
  if (!req.body) {
    const text = await req.text();
    return new TextEncoder().encode(text).length > max ? null : text;
  }
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(out);
}

/**
 * Check a webhook delivery came from ZwoSocial and is fresh: the HMAC over
 * `timestamp + "." + body` must match, and the timestamp must be within five
 * minutes — a captured request replayed later fails.
 */
export function verifySignature(
  secret: string,
  timestamp: string | null,
  body: string,
  signature: string | null,
  now = Date.now(),
): boolean {
  if (!timestamp || !signature) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(now / 1000 - ts) > SIGNATURE_WINDOW_SECONDS) return false;
  const expected = `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * A fetch-style handler (Bun.serve, Deno, Hono, Next route handlers…) that
 * verifies each delivery and hands the event on. Answers 401 to anything
 * unsigned or stale, 200 once `onEvent` has run.
 */
export function webhookHandler(secret: string, onEvent: (e: BotEvent) => Promise<void>) {
  return async (req: Request): Promise<Response> => {
    if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
    const body = await readBodyLimited(req);
    if (body == null) return new Response('payload too large', { status: 413 });
    if (
      !verifySignature(secret, req.headers.get('x-zwosocial-timestamp'), body, req.headers.get('x-zwosocial-signature'))
    ) {
      return new Response('bad signature', { status: 401 });
    }
    await onEvent(JSON.parse(body) as BotEvent);
    return new Response('ok');
  };
}
