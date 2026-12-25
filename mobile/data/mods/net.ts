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

export async function askNet(request: Asked, hosts: readonly string[], get: typeof fetch = fetch): Promise<Answered> {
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
      signal: stop.signal,
    });
    // It may have been sent somewhere else on the way. Whatever is there is not read.
    if (got.url && !allowedUrl(got.url, hosts)) throw new Refused('denied', 'The answer came from a host that is not in "network".');
    if (Number(got.headers.get('content-length')) > ANSWER_MOST) throw new Refused('limit', 'The answer has more than 1 MB.');
    const text = await got.text();
    if (text.length > ANSWER_MOST) throw new Refused('limit', 'The answer has more than 1 MB.');
    const headers: Record<string, string> = {};
    got.headers.forEach((v, k) => {
      if (!/^set-cookie2?$/i.test(k)) headers[k.toLowerCase()] = v;
    });
    return { status: got.status, headers, text };
  } catch (e) {
    if (e instanceof Refused) throw e;
    throw new Refused('offline', stop.signal.aborted ? 'There was no answer in 15 seconds.' : 'There is no way to that host now.');
  } finally {
    clearTimeout(late);
  }
}
