import { Refused, type Answered, type Asked } from '@/data/mods/host';

/**
 * A request of a mod (docs/tech/creators.md, 7.6): https, only to the hosts that its
 * manifest names, with nothing of the person in it, and with an end.
 */
const ANSWER_MOST = 1 << 20;
const WITHIN_MS = 15_000;
/** The phone says these, or nobody does. */
const NOT_THEIRS = /^(host|cookie2?|set-cookie|origin|referer|user-agent|connection|content-length|transfer-encoding|proxy-.*|sec-.*|x-forwarded-.*)$/i;

export function allowedUrl(raw: string, hosts: readonly string[]): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  return url.protocol === 'https:' && !url.port && !url.username && !url.password && hosts.includes(url.hostname.toLowerCase()) ? url : null;
}

/** The part of `fetch` that is used here. Its answer has to come little by little: the one of React Native only gives it whole. */
export type Get = (url: string, init: { method: string; headers: Record<string, string>; body?: string; credentials: 'omit'; redirect: 'error'; signal: AbortSignal }) => Promise<Pick<Response, 'status' | 'url' | 'headers' | 'body' | 'arrayBuffer'>>;

/** What the answer says, stopped as soon as it is too much: a host may send a little that unpacks into a lot. */
async function readUpTo(got: Pick<Response, 'body' | 'arrayBuffer'>, most: number): Promise<string> {
  const tooMuch = () => new Refused('limit', 'The answer has more than 1 MB.');
  if (!got.body) {
    const all = await got.arrayBuffer();
    if (all.byteLength > most) throw tooMuch();
    return new TextDecoder().decode(all);
  }
  const reader = got.body.getReader();
  const words = new TextDecoder();
  let text = '';
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + words.decode();
    size += value.byteLength;
    if (size > most) {
      void reader.cancel().catch(() => {});
      throw tooMuch();
    }
    text += words.decode(value, { stream: true });
  }
}

export async function askNet(request: Asked, hosts: readonly string[], get: Get): Promise<Answered> {
  const url = allowedUrl(request.url, hosts);
  if (!url) throw new Refused('denied', `Only https, and only the hosts in "network" of zwo-mod.json${hosts.length ? ` (${hosts.join(', ')})` : ''}. Not ${request.url.slice(0, 80)}.`);
  const stop = new AbortController();
  const late = setTimeout(() => stop.abort(), WITHIN_MS);
  try {
    const got = await get(url.toString(), {
      method: request.method,
      headers: Object.fromEntries(Object.entries(request.headers).filter(([k]) => !NOT_THEIRS.test(k))),
      ...(request.body !== undefined && request.method !== 'GET' ? { body: request.body } : {}),
      credentials: 'omit',
      // Another address is not one that the person was told of, and it would get the body and the headers too.
      redirect: 'error',
      signal: stop.signal,
    });
    if (got.url && !allowedUrl(got.url, hosts)) throw new Error('somewhere else');
    if (Number(got.headers.get('content-length')) > ANSWER_MOST) throw new Refused('limit', 'The answer has more than 1 MB.');
    const text = await readUpTo(got, ANSWER_MOST);
    const headers: Record<string, string> = {};
    got.headers.forEach((v, k) => {
      if (!/^set-cookie2?$/i.test(k)) headers[k.toLowerCase()] = v;
    });
    return { status: got.status, headers, text };
  } catch (e) {
    if (e instanceof Refused) throw e;
    throw new Refused('offline', stop.signal.aborted ? 'There was no answer in 15 seconds.' : 'There is no answer from that host, or it sent the request on to another address, which is not allowed.');
  } finally {
    clearTimeout(late);
  }
}
