import { NO_OFFERS, type Offers } from '@/data/mods/host';
import { putInBox } from '@/data/web-games/bridge';
import type { Round } from '../../../src/studio/protocol.ts';
import { ask, host, Refused, slowDown } from '../../host.ts';
import type { Allowed, FromPhone, Look, Place, Script, ToPhone, Who } from '../../mod-phone/line.ts';
import { phones } from '../../phones/all.ts';
import { faceOf, MOST, NAMES, playerId } from '../../phones/people.ts';
import { addressOf, Phone, type Set, type Start } from '../../phones/phone.ts';
import { store } from '../../store.ts';
import { words } from '../../words/index.ts';
import { Talk } from './talk.ts';

/** The chat that all of them are in. */
export const talk = new Talk();

/** What the app holds a mod to (contract, 7.1), so that whoever makes one sees how far it is from it. */
export const HOLDS = { memory: 32 * 1024 * 1024, busy: 0.75, nodes: 2000 };
/** Twice a second, for a minute. */
const HEALTH_KEPT = 120;
export type Health = { at: number; memory: number; busy: number; nodes: number };
export type Effort = { health: readonly Health[]; /** What the last pictures of a canvas took, in ms. */ frames: readonly number[] };

/** Requests of one mod, as the app counts them (contract, 7.6). */
const NET = { atOnce: 10, minute: 30 };

const listeners = new Map<MessageEventSource, ModPhone>();
addEventListener('message', (e) => {
  const it = e.source && listeners.get(e.source);
  if (it) it.heard(e.data as FromPhone);
});

/**
 * One phone with a mod on it. All of its screen is a page of its own, drawn with
 * the pieces of the app (studio/mod-phone), and here is what a phone has around
 * it: who it is, the chat it is in, what it keeps and the network.
 */
export class ModPhone extends Phone {
  readonly offers = store<{ all: Offers }>({ all: NO_OFFERS });
  readonly effort = store<Effort>({ health: [], frames: [] });
  /** What the person said to each question that the app asked. */
  readonly allowed = store<{ all: Allowed }>({ all: {} });
  private el: HTMLIFrameElement | null = null;
  private ready = false;
  private shown = '';
  private asked: number[] = [];
  private going = 0;
  /** What came from the chat before the page was there. */
  private waits: ToPhone[] = [];
  private stopHearing: () => void;

  constructor(id: number, first: Set, box: Record<string, unknown> = {}, start: Start | null = null) {
    super(id, first, box, start);
    // Who is in the chat is who is on the table.
    this.stopHearing = phones.hear(() => void this.tellPlace());
  }

  get host(): string {
    return `p${this.id}.localhost`;
  }
  get folder(): string {
    return this.shown;
  }
  protected changed(next: Set, before: Set): void {
    if (next.slow !== before.slow) slowDown(this.host, next.slow);
    this.tell({ do: 'look', look: this.look() });
  }
  protected linked(reached: boolean): void {
    talk.reach(this.id, this.set.get().net, reached);
  }

  /** The first time all of the page comes. After that only the script does, and the page goes back to where it was. */
  protected load(): void {
    if (!this.place || !this.round) return;
    if (this.el && this.ready) {
      const { round } = this;
      void this.script(round).then((script) => {
        if (round !== this.round) return;
        this.shown = round.folder;
        this.offers.set({ all: NO_OFFERS });
        this.tell({ do: 'reload', script });
      });
      return;
    }
    if (this.el) return;
    const el = document.createElement('iframe');
    // It is a page of ours, that holds a script which cannot touch it: it may have an origin.
    el.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    el.setAttribute('allow', 'autoplay');
    el.title = this.name;
    el.src = addressOf(this.host, '/phone/mod-phone.html');
    this.el = el;
    this.place.append(el);
    listeners.set(el.contentWindow!, this);
    if (this.set.get().slow > 1) slowDown(this.host, this.set.get().slow);
  }
  /** Opens it from the beginning, as if the app had been closed. */
  override again(): void {
    this.drop();
    this.load();
  }
  private drop(): void {
    if (this.el?.contentWindow) listeners.delete(this.el.contentWindow);
    this.el?.remove();
    this.el = null;
    this.ready = false;
    this.shown = '';
    talk.leave(this.id);
    this.now.set({ painted: false, openedIn: null, trouble: null });
  }

  // ---- what it is told

  private tell(m: ToPhone): void {
    if (!this.ready) return;
    this.el?.contentWindow?.postMessage(m, addressOf(this.host, ''));
  }
  private look(): Look {
    const { theme, dark, lang, letters, calm } = this.set.get();
    const [top, , bottom] = this.screen.safe;
    return { theme, dark, lang, letters, calm, safe: [top, bottom] };
  }
  private async script(round: Round): Promise<Script> {
    const { manifest } = host.get();
    const mod = round.mod!;
    const source = await fetch(addressOf(this.host, round.folder + mod.entry)).then((r) => r.text());
    const icon = typeof manifest?.icon === 'string' ? addressOf(this.host, round.folder + manifest.icon) : undefined;
    const permissions = Array.isArray(manifest?.permissions) ? manifest.permissions.filter((p): p is string => typeof p === 'string') : [];
    return {
      ...{ id: String(manifest?.id ?? 'mod'), release: String(manifest?.release ?? '1.0.0'), name: String(manifest?.name ?? '').slice(0, 40), icon },
      ...{ source, files: mod.files, at: addressOf(this.host, round.folder + mod.resources), permissions, kept: this.box.get().all },
    };
  }
  /** Who is in the chat. A phone alone on the table is in one with somebody who is somewhere else. */
  private async where(): Promise<Place> {
    const { list } = phones.get();
    const ids = list.length > 1 ? list.map((p) => p.id) : [this.id, this.id === MOST ? 1 : this.id + 1];
    const creation = String(host.get().manifest?.id ?? '');
    const people = await Promise.all(
      ids.map(async (id): Promise<Who & { phone: number }> => ({
        phone: id,
        id: await playerId(creation, `phone ${id}`),
        name: NAMES[id - 1],
        avatar: faceOf(id),
      })),
    );
    const other = people.find((p) => p.phone !== this.id)!;
    const group = people.length > 2;
    return {
      chat: { id: 'chat', kind: group ? 'group' : 'direct', name: group ? 'Bairro' : other.name },
      me: people.find((p) => p.phone === this.id)!.id,
      people: people.map(({ phone: _phone, ...p }) => p),
    };
  }
  private async tellPlace(): Promise<void> {
    if (this.ready) this.tell({ do: 'place', place: await this.where() });
  }
  private async begins(): Promise<void> {
    const { round } = this;
    if (!round?.mod) return;
    const [script, place] = await Promise.all([this.script(round), this.where()]);
    if (!this.el) return;
    this.shown = round.folder;
    const { messages, shared } = talk.join(this.id, this.set.get().net, this.reached, (it) =>
      this.gives('message' in it ? { do: 'message', message: it.message } : { do: 'shared', list: [it.placed] }),
    );
    this.ready = true;
    this.tell({ do: 'load', script, look: this.look(), place, allowed: this.allowed.get().all, messages, shared });
    this.waits.splice(0).forEach((m) => this.tell(m));
    // Something newer was saved while this was on its way.
    if (round !== this.round) this.load();
  }
  private gives(m: ToPhone): void {
    if (this.ready) this.tell(m);
    else this.waits.push(m);
  }

  // ---- what it says

  heard(m: FromPhone & { studio?: string }): void {
    if (m.studio === 'key') return void dispatchEvent(new CustomEvent('zwo:key', { detail: m }));
    switch (m.say) {
      case 'ready':
        return void this.begins();
      case 'up':
        return this.now.set({ painted: true, openedIn: m.ms, trouble: null });
      case 'offers':
        return this.offers.set({ all: m.offers });
      case 'over': {
        const { over } = words().mod;
        const why =
          m.why !== 'time'
            ? over[m.why === 'stopped' ? 'broken' : m.why]
            : m.detail === 'busy' || m.detail === 'talk'
              ? over[m.detail]
              : over.late(m.detail);
        this.now.set({ painted: true });
        const [first, ...rest] = m.why === 'load' || m.why === 'broken' ? m.detail.split('\n') : [''];
        return this.says('error', [why, first].filter(Boolean).join(' '), rest.join('\n'));
      }
      case 'log': {
        // The words first, and under them where it was, as every engine writes it.
        const at = m.text.search(/\n\s+at /);
        return this.says(m.level, at < 0 ? m.text : m.text.slice(0, at), at < 0 ? '' : m.text.slice(at + 1));
      }
      case 'send':
        return talk.say(this.id, m.message);
      case 'shared':
        return void this.shares(m.entry);
      case 'keep': {
        const all = putInBox(this.box.get().all, m.key, m.value ?? undefined);
        if (all) this.box.set({ all });
        return;
      }
      case 'frame': {
        const { frames } = this.effort.get();
        return this.effort.set({ frames: [...frames, m.ms].slice(-60) });
      }
      case 'health': {
        const { memory, busy, nodes } = m;
        return this.effort.set({ health: [...this.effort.get().health, { at: Date.now(), memory, busy, nodes }].slice(-HEALTH_KEPT) });
      }
      case 'net':
        return void this.fetches(m.id, m.request);
      case 'allowed':
        return this.allowed.set({ all: { ...this.allowed.get().all, [m.permission]: m.yes } });
    }
  }
  private says(level: 'log' | 'info' | 'warn' | 'error', text: string, stack: string): void {
    this.tellsConsole?.({ kind: 'line', level, text, ...(stack ? { stack } : {}), folder: this.shown });
  }
  private async shares(entry: Extract<FromPhone, { say: 'shared' }>['entry']): Promise<void> {
    const by = await playerId(String(host.get().manifest?.id ?? ''), `phone ${this.id}`);
    if (talk.act(this.id, by, entry)) return;
    this.says('warn', words().mod.taken, '');
    this.tell({ do: 'lost', k: entry.k });
  }
  /** The command line asks, with nothing of a browser in it, and only the hosts that the manifest names. */
  private async fetches(id: number, request: Extract<FromPhone, { say: 'net' }>['request']): Promise<void> {
    const now = Date.now();
    this.asked = this.asked.filter((at) => now - at < 60_000);
    const no = (error: 'offline' | 'denied' | 'limit', said: string) => this.tell({ do: 'reply', id, error, words: said });
    if (!this.reached) return no('offline', 'There is no network.');
    if (this.going >= NET.atOnce || this.asked.length >= NET.minute) return no('limit', 'At most 10 requests at once, and 30 a minute.');
    this.asked.push(now);
    this.going++;
    try {
      this.tell({ do: 'reply', id, value: await ask('net', { request }) });
    } catch (e) {
      const why = e instanceof Refused ? e.id : undefined;
      no(why === 'denied' || why === 'limit' ? why : 'offline', (e as Error).message);
    } finally {
      this.going--;
    }
  }

  // ---- what is done to it from the panel

  press(button: string): void {
    this.tell({ do: 'press', button });
  }
  command(name: string, said = ''): void {
    this.tell({ do: 'command', name, words: said });
  }
  screenOfMod(id: string): void {
    this.tell({ do: 'screen', id });
  }
  /** The person takes back what they said, or says it before being asked. */
  allows(all: Allowed): void {
    this.allowed.set({ all });
    this.tell({ do: 'allow', allowed: all });
  }

  override close(): void {
    super.close();
    this.stopHearing();
    this.drop();
  }
}
