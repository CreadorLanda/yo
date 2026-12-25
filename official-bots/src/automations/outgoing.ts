import { Limiter } from './limit';
import { call, parseTarget, sign, type CallOptions, type CallResult } from './net';
import type { AutomationsStore, Delivery, EventType, Hook } from './store';

/** The same waits as the bot gateway's webhooks: six tries over about an hour and a quarter. */
export const RETRY_MS = [10_000, 30_000, 120_000, 600_000, 3_600_000];
const EVENTS_PER_MINUTE = 60;
const BATCH = 16;
const LEASE_MS = 60_000;

export type OutgoingOptions = {
  store: AutomationsStore;
  allowPrivate?: boolean;
  now?: () => number;
  call?: (url: URL, opts: CallOptions) => Promise<CallResult>;
};

/** Sends group events to the addresses admins subscribed. */
export class Outgoing {
  private readonly store: AutomationsStore;
  private readonly now: () => number;
  private readonly limiter = new Limiter(EVENTS_PER_MINUTE);
  private readonly floodLog = new Limiter(1);
  private timer: ReturnType<typeof setInterval> | null = null;
  private running: Promise<void> | null = null;

  constructor(private readonly opts: OutgoingOptions) {
    this.store = opts.store;
    this.now = opts.now ?? Date.now;
  }

  /** Queues an event for every webhook of the chat that wants it; how many took it. */
  emit(chatId: string, type: EventType, data: object, userId = ''): number {
    return this.store.hooks(chatId).filter((h) => h.kind === 'out' && h.events.includes(type) && this.emitTo(h, type, data, userId)).length;
  }

  emitTo(hook: Hook, type: EventType, data: object, userId = ''): boolean {
    const at = this.now();
    const ok =
      !this.limiter.take(hook.id, at) &&
      this.store.enqueue(hook.id, type, (id) => JSON.stringify({ id, type, chat_id: hook.chatId, data, created_at: new Date(at).toISOString() }), userId, at);
    if (!ok && !this.floodLog.take(hook.id, at)) this.store.log(hook.id, { at, status: null, ok: false, note: 'events dropped: too many' });
    return ok;
  }

  start(everyMs = 1_000): void {
    this.timer ??= setInterval(() => void this.pass().catch((e) => console.error(`[automations] outgoing: ${(e as Error).message}`)), everyMs);
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    await this.running?.catch(() => {});
  }

  /** Sends what is due. One pass at a time. */
  pass(): Promise<void> {
    this.running ??= Promise.all(this.store.claim(this.now(), BATCH, LEASE_MS).map((d) => this.deliver(d)))
      .then(() => {})
      .finally(() => (this.running = null));
    return this.running;
  }

  private async deliver(d: Delivery): Promise<void> {
    const hook = this.store.get(d.hookId);
    const url = hook && parseTarget(hook.url, this.opts.allowPrivate);
    if (!hook || !url) return this.store.done(d.id);
    const ts = Math.floor(this.now() / 1000);
    let status: number | null = null;
    let error = '';
    try {
      const res = await (this.opts.call ?? call)(url, {
        method: 'POST',
        body: d.body,
        allowPrivate: this.opts.allowPrivate,
        headers: {
          'Content-Type': 'application/json',
          'X-ZwoSocial-Event': d.type,
          'X-ZwoSocial-Delivery': String(d.id),
          'X-ZwoSocial-Timestamp': String(ts),
          'X-ZwoSocial-Signature': sign(hook.secret, ts, d.body),
        },
      });
      status = res.status;
    } catch (err) {
      error = (err as Error).message;
    }
    // Deleted while the request was out: leave nothing behind.
    if (!this.store.get(hook.id)) return;
    const ok = status !== null && status >= 200 && status < 300;
    const last = !ok && d.attempts > RETRY_MS.length;
    const note = [d.type, error, ok ? '' : last ? 'given up' : `try ${d.attempts}`].filter(Boolean).join(' · ');
    this.store.log(hook.id, { at: this.now(), status, ok, note });
    if (ok || last) this.store.done(d.id);
    else this.store.retryAt(d.id, this.now() + RETRY_MS[d.attempts - 1]);
  }
}
