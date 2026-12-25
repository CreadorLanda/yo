import { gameBridge, OPENS_WITHIN, putInBox, readHeard, restAfter, type Heard, type Hello, type ToGame } from '@/data/web-games/bridge';
import { packPlay, type WebPlay } from '@/data/web-games/model';
import type { Round } from '../../src/studio/protocol.ts';
import { hands, host, slowDown, touch } from '../host.ts';
import { store, type Store } from '../store.ts';
import { hear, type Said } from '../said.ts';
import { screenOf, type DeviceId, type Screen } from './devices.ts';
import type { NetId } from './net.ts';
import { NAMES } from './people.ts';
import { lookOf, type ThemeId } from './themes.ts';

/** How a phone is set, by the person it belongs to or by whoever is trying the game. */
export type Set = {
  theme: ThemeId;
  dark: boolean;
  device: DeviceId;
  turned: boolean;
  lang: 'pt' | 'en';
  letters: number;
  calm: boolean;
  net: NetId;
  /** How many times slower than this computer its processor is. */
  slow: number;
};

/**
 * What the app would say of it. `late`: its first picture never came. `stuck`: it
 * was playing, and has gone quiet.
 */
export type Trouble = 'late' | 'stuck';

export type Now = {
  /** The app is on the game, and not back in the chat. */
  open: boolean;
  /** Its first picture is there. */
  painted: boolean;
  /** From the address being given to that picture, in ms. */
  openedIn: number | null;
  trouble: Trouble | null;
  /** A call: it rings, or it was answered and lies over the game. */
  call: 'rings' | 'on' | null;
  /** Until when it has no network, if it fell. */
  fallen: number | null;
  watches: boolean;
  /** What the game asks to send, for the person to decide. */
  asked: { id: number; play: WebPlay } | null;
  /** What it was opened with: somebody's play. */
  start: { from?: string; data?: unknown } | null;
  /** What somebody sent to the chat while this person was in the game. */
  got: { from: string; play: WebPlay } | null;
};

/** A page of the game, from being given its address to being taken away. */
type Frame = {
  el: HTMLIFrameElement;
  round: Round;
  port: MessagePort | null;
  began: number;
  painted: boolean;
  /** It said that something of it is still on its way. */
  loads: boolean;
  seen: (() => void) | null;
};

/** Another one, while the first is gone, would land in the same process and hang with it. So it gets another host. */
const hostOf = (id: number, times: number) => `p${id}${times ? `-${times}` : ''}.localhost`;
/** A new page that has nothing to show after this is shown as it is, so that what is wrong is seen. */
const PATIENCE = 1200;
/**
 * A game that never says that it has painted is taken to have, a second after it
 * began. Whoever just saved does not wait for that: a moment after its first word
 * a small game has drawn, and what was there before stays until then.
 */
const DRAWS_IN = 90;
const LOOK_EVERY = 500;
const GOT_STAYS = 7000;

/** Whether this browser finds a host for each phone. Safari asks the system, which may not know them. */
let ownHosts = true;
export async function findHosts(): Promise<void> {
  ownHosts = await fetch(`http://p1.localhost:${host.get().pages}/here`)
    .then((r) => r.ok)
    .catch(() => false);
}

/** Every page that was given to a phone, for a word that comes to be known by who said it. */
const frames = new Map<MessageEventSource, { phone: Phone; frame: Frame }>();
addEventListener('message', (e) => {
  const it = e.source && frames.get(e.source);
  if (it) it.phone.heardFrom(it.frame, e.data);
});

/**
 * One phone with the app on it: the app's end of the line, with the app's own
 * code, around a page closed by the server's own rules. It knows nothing of how
 * it is drawn.
 */
export class Phone {
  readonly set: Store<Set>;
  readonly now: Store<Now>;
  /** What the game keeps on this phone. */
  readonly box: Store<{ all: Record<string, unknown> }>;
  readonly name: string;
  private place: HTMLElement | null = null;
  private shown: Frame | null = null;
  private next: Frame | null = null;
  private round: Round | null = null;
  private times = 0;
  private readonly bridge = gameBridge((m) => this.heard(m));
  private refused = { times: 0, until: 0 };
  private readonly clock: ReturnType<typeof setInterval>;
  /** The game said more than the app listens to, and was told so once. */
  private shouted = false;
  private counted = { said: 0, heard: 0 };

  constructor(
    readonly id: number,
    first: Set,
    box: Record<string, unknown> = {},
  ) {
    this.name = NAMES[id - 1];
    this.set = store(first);
    this.box = store({ all: box });
    this.now = store<Now>({ open: true, painted: false, openedIn: null, trouble: null, call: null, fallen: null, watches: false, asked: null, start: null, got: null });
    let was = first;
    this.set.hear(() => {
      const next = this.set.get();
      const before = was;
      was = next;
      if (next.theme !== before.theme || next.dark !== before.dark || next.device !== before.device || next.turned !== before.turned) this.tellTheme();
      else if (next.slow !== before.slow) slowDown(this.host, next.slow);
      // What a game is told once, when it opens, needs it to open again.
      else if (next.lang !== before.lang || next.calm !== before.calm || next.letters !== before.letters) this.reload();
    });
    this.clock = setInterval(() => this.look(), LOOK_EVERY);
  }

  get screen(): Screen {
    const { device, turned } = this.set.get();
    return screenOf(device, turned);
  }
  /** Where the page of its game comes from, which is how the command line knows it. */
  get host(): string {
    return hostOf(this.id, this.times);
  }

  /** Where the version that it is showing comes from. */
  get folder(): string {
    return this.shown?.round.folder ?? '';
  }

  /** The element that its pages are put in. */
  mount(place: HTMLElement | null): void {
    this.place = place;
    if (place && this.round && !this.shown && this.now.get().open) this.load();
  }

  /** There is a package to run: the first, or a newer one. What it did stays, and so does its place in the room. */
  run(round: Round | null): void {
    if (!round || round.folder === this.round?.folder) return;
    this.round = round;
    if (this.now.get().open) this.load();
  }
  reload(): void {
    if (this.now.get().open) this.load();
  }

  private load(): void {
    if (!this.place || !this.round) return;
    this.drop(this.next);
    // A page that hangs keeps its process, and one on the same host would hang with it.
    if (this.now.get().trouble) {
      this.times++;
      this.drop(this.shown);
      this.shown = null;
    }
    const el = document.createElement('iframe');
    el.setAttribute('sandbox', 'allow-scripts');
    el.setAttribute('allow', '');
    el.setAttribute('referrerpolicy', 'no-referrer');
    el.title = this.name;
    const at = ownHosts ? this.host : '127.0.0.1';
    el.src = `http://${at}:${host.get().pages}${this.round.folder}${this.round.entry}`;
    const frame: Frame = { el, round: this.round, port: null, began: performance.now(), painted: false, loads: false, seen: null };
    this.next = frame;
    // Under the one that is there, which stays until this one has something to show.
    this.place.prepend(el);
    if (el.contentWindow) frames.set(el.contentWindow, { phone: this, frame });
    if (this.set.get().slow > 1) slowDown(this.host, this.set.get().slow);
    if (!this.shown) this.swap(frame);
    else {
      const late = setTimeout(() => this.next === frame && this.swap(frame), PATIENCE);
      frame.seen = () => clearTimeout(late);
    }
  }

  /** The new page takes the place of the old one. */
  private swap(frame: Frame): void {
    const old = this.shown;
    this.next = null;
    this.shown = frame;
    this.drop(old);
    this.bridge.open();
    // What was on the screen goes on being there: only the first time is there a cover to take away.
    this.now.set({ painted: frame.painted || !!old, trouble: null, asked: null });
  }
  private drop(frame: Frame | null): void {
    if (!frame) return;
    frame.seen?.();
    if (frame.el.contentWindow) frames.delete(frame.el.contentWindow);
    frame.port?.close();
    frame.el.remove();
    if (this.next === frame) this.next = null;
  }

  /** A word from the page itself, before it has a line of its own. */
  heardFrom(frame: Frame, data: unknown): void {
    if (typeof data !== 'object' || data === null) return;
    const m = data as { studio?: string; type?: string; x?: number; y?: number; two?: boolean };
    if (m.studio === 'here') return this.tellWithin(frame);
    if (m.studio === 'finger') return this.finger(frame, m as { type: 'start' | 'move' | 'end'; x: number; y: number; two: boolean });
    if (m.studio) return void dispatchEvent(new CustomEvent('zwo:key', { detail: data }));
    if (frame.port || readHeard(data)?.type !== 'here') return;
    const { port1, port2 } = new MessageChannel();
    frame.port = port1;
    port1.onmessage = (e) => this.saidBy(frame, e.data);
    frame.el.contentWindow?.postMessage({ zwo: 'hello', hello: this.hello() }, '*', [port2]);
  }
  private saidBy(frame: Frame, raw: unknown): void {
    // What the probe says is for whoever is making the game, and is not counted as said by it.
    const said = hear(raw);
    if (said) return this.probed(frame, said);
    if (frame !== this.shown) {
      const { type, done } = (parsed(raw) ?? {}) as { type?: string; done?: number };
      if (type === 'progress') frame.loads = Number(done) < 1;
      if (type === 'alive' && !frame.loads) setTimeout(() => this.next === frame && !frame.loads && this.swap(frame), DRAWS_IN);
      if (type !== 'painted') return;
      frame.painted = true;
      this.now.set({ openedIn: Math.round(performance.now() - frame.began) });
      this.swap(frame);
      this.bridge.hear(raw);
      return;
    }
    this.counted.said++;
    this.bridge.hear(raw);
    if (!this.shouted && this.counted.said - this.counted.heard > 60) {
      this.shouted = true;
      this.tellsConsole?.({ kind: 'line', level: 'warn', text: 'shouts', about: 'shouts' });
    }
  }
  /** Set by whoever keeps the console. */
  tellsConsole: ((said: Said) => void) | null = null;
  tellsFrames: ((said: Extract<Said, { kind: 'frames' }>) => void) | null = null;
  private probed(frame: Frame, said: Said): void {
    if (said.kind === 'frames') {
      if (frame === this.shown) this.tellsFrames?.(said);
      return;
    }
    this.tellsConsole?.({ ...said, folder: frame.round.folder });
    // It broke before it had anything to show, and nobody should wait to be told.
    if (said.level === 'error' && frame === this.next) this.swap(frame);
  }

  private hello(): Hello & { letters: number } {
    const { theme, dark, lang, calm, letters } = this.set.get();
    const { start } = this.now.get();
    return {
      theme: { dark, main: lookOf(theme, dark).colors.primary },
      insets: this.screen.insets,
      name: this.name,
      lang,
      calm,
      letters,
      share: true,
      ...(start ? { start } : {}),
      store: this.box.get().all,
    };
  }
  private say(m: ToGame): void {
    this.shown?.port?.postMessage(m);
  }
  private tellTheme(): void {
    const { theme, insets } = this.hello();
    this.say({ say: 'theme', hello: { theme, insets } });
  }
  private tellWithin(frame: Frame): void {
    frame.el.contentWindow?.postMessage({ studio: 'set', hands: hands.get().here ? 'give' : 'make', loud: this.loud }, '*');
  }
  private loud = true;
  sounds(yes: boolean): void {
    if (this.loud === yes) return;
    this.loud = yes;
    for (const f of [this.shown, this.next]) if (f) this.tellWithin(f);
  }

  /** The app gives the game a real finger where the mouse was. */
  private finger(frame: Frame, { type, x, y, two }: { type: 'start' | 'move' | 'end'; x: number; y: number; two: boolean }): void {
    const box = frame.el.getBoundingClientRect();
    const scale = box.width / this.screen.w;
    const at = { x: box.x + x * scale, y: box.y + y * scale };
    // With Alt held there is a second finger, opposite the first, to pinch and to turn.
    const other = { x: 2 * (box.x + box.width / 2) - at.x, y: 2 * (box.y + box.height / 2) - at.y };
    touch({ type: ({ start: 'touchStart', move: 'touchMove', end: 'touchEnd' } as const)[type], points: type === 'end' ? [] : two ? [at, other] : [at] });
  }

  /** A finger of somebody else, while the real one is on another phone. In the points of this one. */
  touched(type: 'start' | 'move' | 'end', x: number, y: number): void {
    this.shown?.el.contentWindow?.postMessage({ studio: 'touch', type, x, y }, '*');
  }

  private heard(m: Heard): void {
    this.counted.heard++;
    switch (m.type) {
      case 'painted': {
        const f = this.shown;
        if (f && !f.painted) {
          f.painted = true;
          this.now.set({ openedIn: Math.round(performance.now() - f.began) });
        }
        this.now.set({ painted: true, trouble: null });
        if (this.stopped) this.say({ say: 'pause' });
        break;
      }
      case 'alive':
        if (this.now.get().trouble === 'stuck') this.now.set({ trouble: null });
        break;
      case 'haptic':
        this.place?.dispatchEvent(new CustomEvent('zwo:haptic', { detail: m.kind }));
        break;
      case 'store': {
        const all = putInBox(this.box.get().all, m.key, m.value);
        if (all) this.box.set({ all });
        else this.tellsConsole?.({ kind: 'line', level: 'warn', text: m.key, about: 'box', what: m.key });
        break;
      }
      case 'share': {
        const play = !this.now.get().asked && Date.now() >= this.refused.until ? packPlay('game', m.card) : null;
        if (play) this.now.set({ asked: { id: m.id, play } });
        else this.say({ id: m.id, value: false });
        break;
      }
    }
  }
  /** Changes by hand what the game keeps. The game finds it the next time it opens. */
  keeps(key: string, value: unknown): void {
    const all = putInBox(this.box.get().all, key, value);
    if (all) this.box.set({ all });
  }
  /** The person decided on what the game asked to send. */
  answer(sent: boolean): WebPlay | null {
    const { asked } = this.now.get();
    if (!asked) return null;
    this.say({ id: asked.id, value: sent });
    const times = sent ? 0 : this.refused.times + 1;
    this.refused = { times, until: sent ? 0 : Date.now() + restAfter(times) };
    this.now.set({ asked: null });
    return sent ? asked.play : null;
  }

  /** Nobody is playing: a call, or a sheet of the app over the game. */
  private get stopped(): boolean {
    const { call, asked } = this.now.get();
    return !!call || !!asked;
  }
  private wasStopped = false;
  private look(): void {
    const { stopped } = this;
    if (stopped !== this.wasStopped) {
      this.wasStopped = stopped;
      this.bridge.pause(stopped);
      this.say({ say: stopped ? 'pause' : 'resume' });
    }
    // Behind another window a browser draws nothing, and a game is right to be quiet.
    if (document.hidden) this.bridge.pause(true);
    else if (!stopped) this.bridge.pause(false);
    const now = this.now.get();
    if (!now.open || now.trouble || document.hidden) return;
    const trouble = this.bridge.trouble();
    if (trouble) this.now.set({ trouble });
  }

  ring(): void {
    this.now.set({ call: 'rings' });
    this.look();
  }
  pickUp(): void {
    this.now.set({ call: 'on' });
  }
  hangUp(): void {
    this.now.set({ call: null });
    this.look();
  }

  private back: ReturnType<typeof setTimeout> | undefined;
  /** Loses the network for a while, as in a lift. */
  fall(ms: number): void {
    clearTimeout(this.back);
    this.now.set({ fallen: Date.now() + ms });
    this.back = setTimeout(() => this.now.set({ fallen: null }), ms);
  }
  /** Whether anything gets to it now. */
  get reached(): boolean {
    return this.now.get().fallen === null && this.set.get().net !== 'none';
  }

  /** The person goes back to the chat, and the game is gone with all it had not kept. */
  leave(): void {
    this.drop(this.next);
    this.drop(this.shown);
    this.shown = null;
    this.now.set({ open: false, painted: false, trouble: null, asked: null, call: null });
  }
  /** Opened from the chat, by itself or from what somebody sent. */
  enter(start: Now['start'] = null): void {
    if (this.now.get().open) this.leave();
    this.now.set({ open: true, start });
    this.load();
  }
  again(): void {
    this.load();
  }
  /** A play arrived in the chat. It says so on top for a while, and can be opened from there. */
  gets(from: string, play: WebPlay): void {
    const got = { from, play };
    this.now.set({ got });
    setTimeout(() => this.now.get().got === got && this.now.set({ got: null }), GOT_STAYS);
  }

  /** What the app waits for a first picture, as whoever makes the game should know. */
  static readonly OPENS_WITHIN = OPENS_WITHIN;

  close(): void {
    clearInterval(this.clock);
    clearTimeout(this.back);
    this.drop(this.next);
    this.drop(this.shown);
    this.shown = null;
  }
}

function parsed(raw: unknown): unknown {
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
