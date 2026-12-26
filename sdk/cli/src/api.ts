import { EXIT, Fail } from './fail.ts';
import type { Words } from './lang.ts';

/** The server said no, in one word, and with what there is to know to put it right. */
export class Refused extends Error {
  constructor(
    readonly status: number,
    readonly word: string,
    readonly body: Record<string, unknown>,
    /** In ms, when it said how long to wait. */
    readonly after: number | null,
  ) {
    super(`${status} ${word}`);
  }
}
/** Nobody answered. */
export class Unreached extends Error {}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;
type Asking = { body?: object; bytes?: Uint8Array; within?: number; tries?: number; signal?: AbortSignal };

const PATIENCE = 30_000;
/** An answer longer than this is no answer of this server. */
const ANSWER_MOST = 16 * 1024 * 1024;
const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((done) => {
    const clock = setTimeout(done, ms);
    signal?.addEventListener('abort', () => (clearTimeout(clock), done()), { once: true });
  });

/** The server of Zwo, as the command line speaks to it (contract, section 4). */
export class Api {
  constructor(
    readonly base: string,
    private readonly token: string | null,
    private readonly fetcher: Fetch = fetch,
  ) {}

  private headers(more: Record<string, string> = {}): Record<string, string> {
    return { Accept: 'application/json', ...(this.token ? { Authorization: `Creator ${this.token}` } : {}), ...more };
  }

  /** Once, as it is. What does not arrive is `Unreached`, and a no is `Refused`. */
  private async once(method: string, path: string, { body, bytes, within = PATIENCE, signal }: Asking): Promise<{ status: number; body: unknown }> {
    let answer: Response;
    let text: string;
    try {
      const late = AbortSignal.timeout(within);
      answer = await this.fetcher(`${this.base}/api${path}`, {
        method,
        headers: this.headers(bytes ? { 'Content-Type': 'application/octet-stream' } : body ? { 'Content-Type': 'application/json' } : {}),
        body: bytes ? (bytes as Uint8Array<ArrayBuffer>) : body ? JSON.stringify(body) : undefined,
        // Nothing of ours goes to another place than the one that was asked.
        redirect: 'error',
        signal: signal ? AbortSignal.any([late, signal]) : late,
      });
      text = Number(answer.headers.get('content-length') ?? 0) > ANSWER_MOST ? '' : await answer.text();
    } catch (e) {
      if (signal?.aborted) throw e;
      throw new Unreached((e as Error & { cause?: Error }).cause?.message ?? (e as Error).message);
    }
    let said: unknown = null;
    try {
      said = text ? JSON.parse(text) : null;
    } catch {
      /* A page of some other server in the way. */
    }
    if (answer.ok) return { status: answer.status, body: said };
    const all = typeof said === 'object' && said !== null ? (said as Record<string, unknown>) : {};
    const after = Number(answer.headers.get('retry-after'));
    throw new Refused(answer.status, typeof all.error === 'string' ? all.error : '', all, after > 0 ? after * 1000 : null);
  }

  /**
   * Asks, and asks again when the line fell or the server was starting. Only what
   * can be said twice without doing it twice goes through `tries`.
   */
  async ask(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, how: Asking = {}): Promise<{ status: number; body: unknown }> {
    const tries = how.tries ?? (method === 'GET' ? 3 : 1);
    for (let n = 1; ; n++) {
      try {
        return await this.once(method, path, how);
      } catch (e) {
        const again =
          e instanceof Unreached ||
          (e instanceof Refused && (e.status === 502 || e.status === 504 || (e.status === 503 && e.word !== 'creations_off')));
        if (!again || n >= tries || how.signal?.aborted) throw e;
        await wait(400 * 3 ** (n - 1), how.signal);
      }
    }
  }
  async get(path: string, how?: Asking): Promise<unknown> {
    return (await this.ask('GET', path, how)).body;
  }
  async post(path: string, body: object = {}, how?: Asking): Promise<unknown> {
    return (await this.ask('POST', path, { body, ...how })).body;
  }

  /** The bytes of something that only its creator may fetch, up to `most`. */
  async bytes(path: string, most: number): Promise<{ type: string; data: Uint8Array }> {
    const answer = await this.fetcher(`${this.base}/api${path}`, {
      headers: this.headers({ Accept: '*/*' }),
      redirect: 'error',
      signal: AbortSignal.timeout(PATIENCE),
    }).catch((e: Error) => {
      throw new Unreached(e.message);
    });
    if (!answer.ok) throw new Refused(answer.status, '', {}, null);
    const data = new Uint8Array(await answer.arrayBuffer());
    if (data.length > most) throw new Refused(413, 'too_big', {}, null);
    return { type: answer.headers.get('content-type') ?? '', data };
  }

  /**
   * What the server says as it happens (server-sent events), from after the last
   * one that was heard. It comes back by itself until `signal`.
   */
  async listen(
    path: string,
    hear: (event: string, data: unknown) => void,
    signal: AbortSignal,
    state: (on: boolean) => void = () => {},
  ): Promise<void> {
    let last = '';
    for (let n = 0; !signal.aborted; n++) {
      try {
        const answer = await this.fetcher(`${this.base}/api${path}`, {
          headers: this.headers({ Accept: 'text/event-stream', ...(last ? { 'Last-Event-ID': last } : {}) }),
          redirect: 'error',
          signal,
        });
        if (!answer.ok || !answer.body) {
          if (answer.status === 401 || answer.status === 403 || answer.status === 404 || answer.status === 410)
            throw new Refused(answer.status, '', {}, null);
          throw new Unreached(String(answer.status));
        }
        state(true);
        n = 0;
        let rest = '';
        const words = new TextDecoder();
        for await (const part of answer.body as unknown as AsyncIterable<Uint8Array>) {
          rest += words.decode(part, { stream: true });
          for (let cut = rest.indexOf('\n\n'); cut >= 0; cut = rest.indexOf('\n\n')) {
            const fields = new Map(
              rest
                .slice(0, cut)
                .split('\n')
                .filter((l) => /^\w+:/.test(l))
                .map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]),
            );
            rest = rest.slice(cut + 2);
            last = fields.get('id') ?? last;
            const event = fields.get('event');
            if (!event) continue;
            let data: unknown = null;
            try {
              data = JSON.parse(fields.get('data') ?? 'null');
            } catch {
              continue;
            }
            hear(event, data);
          }
          if (rest.length > ANSWER_MOST) rest = '';
        }
      } catch (e) {
        if (signal.aborted) return;
        if (e instanceof Refused) throw e;
      }
      state(false);
      await wait(Math.min(15_000, 500 * 2 ** n), signal);
    }
  }
}

/** What to tell the person when the server says no and the command has nothing better to say of it. */
export function failOf(e: unknown, api: string, w: Words): Fail {
  if (e instanceof Fail) return e;
  const server = { code: EXIT.server };
  if (e instanceof Unreached) return new Fail('offline', w.api.offline(new URL(api).host), { why: w.api.offlineWhy, ...server });
  if (!(e instanceof Refused)) throw e;
  if (e.status === 401) return new Fail('account', w.api.notIn, { next: 'zwo login', code: EXIT.account });
  const known = (w.api.words as Record<string, { what: string; why?: string } | undefined>)[e.word];
  if (known)
    return new Fail(e.word, known.what, {
      why: known.why,
      code: e.word === 'not_creator' || e.word === 'creator_closed' ? EXIT.account : EXIT.server,
    });
  if (e.status === 429) return new Fail('rate_limited', w.api.words.rate_limited.what, { why: w.api.words.rate_limited.why, ...server });
  return new Fail(e.word || 'server', w.api.broke(e.status), { why: w.api.brokeWhy, ...server });
}
