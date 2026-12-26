import { gameBridge, OPENS_WITHIN, putInBox, readHeard, restAfter, type Heard, type Hello, type ToGame } from '@/data/web-games/bridge';
import { packPlay, type WebPlay } from '@/data/web-games/model';
import type { RoomEvent } from '@/data/web-games/room';
import type { Round } from '../../src/studio/protocol.ts';
import { asksFor, capsOf, seatsOf } from '../game.ts';
import { hands, host, slowDown, touch } from '../host.ts';
import { hear, type Said } from '../said.ts';
import { store, type Store } from '../store.ts';
import { submit, top } from './boards.ts';
import { screenOf, type DeviceId, type Screen } from './devices.ts';
import { parsed, readMore, type Ask, type More } from './line.ts';
import type { NetId } from './net.ts';
import { faceOf, NAMES, playerId } from './people.ts';
import { Table } from './table.ts';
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

/** What a game was opened with: somebody's play, or a table where people already are. */
export type Start = { from?: string; data?: unknown; room?: boolean };
/** What the game asks for and only the person can give. */
export type Asked = { id: number; what: 'share'; play: WebPlay } | { id: number; what: 'join' | 'invite' };
/** What came to the chat while this person was in the game. */
export type Got = { from: string; play?: WebPlay };

export type Now = {
  /** The app is on the game, and not back in the chat. */
  open: boolean;
  /** Its first picture is there. */
  painted: boolean;
  /** From the address being given to that picture, in ms. */
  openedIn: number | null;
  trouble: Trouble | null;
  /** How much of itself it says that it has loaded, while that is not all. */
  loads: number | null;
  /** A call: it rings, or it was answered and lies over the game. */
  call: 'rings' | 'on' | null;
  /** Until when it has no network, if it fell. */
  fallen: number | null;
  watches: boolean;
  asked: Asked | null;
  start: Start | null;
  got: Got | null;
};

/** A page of the game, from being given its address to being taken away. */
type Frame = {
  el: HTMLIFrameElement;
  round: Round;
  port: MessagePort | null;
  began: number;
  bridge: ReturnType<typeof gameBridge>;
  painted: boolean;
  /** It said that something of it is still on its way. */
  loads: boolean;
  /** It asked to be in the room, and is. */
  joined: boolean;
  /** What it asked of the person before anybody could see it. */
  waits: Ask[];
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
/** A version that does not ask for the room within this has no room, and its phone gets up from the table. */
const GETS_UP_AFTER = 4000;

/** Whether this browser finds a host for each phone. Safari asks the system, which may not know them. */
let ownHosts = true;
export async function findHosts(): Promise<void> {
  ownHosts = await fetch(`http://p1.localhost:${host.get().pages}/here`)
    .then((r) => r.ok)
    .catch(() => false);
}

/** The one table there is. Whoever opens it, everybody on this screen may sit at it. */
export const table = new Table(() => seatsOf());
/** Whether the app says yes by itself when a game asks for a room, and the phones open already at the table. */
export const together = store<{ yes: boolean }>({ yes: true });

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
  private refused = { times: 0, until: 0 };
  private readonly clock: ReturnType<typeof setInterval>;
  /** The game said more than the app listens to, and was told so once. */
  private shouted = false;
  private counted = { said: 0, heard: 0 };

  constructor(
    readonly id: number,
    first: Set,
    box: Record<string, unknown> = {},
    start: Start | null = null,
  ) {
    this.name = NAMES[id - 1];
    this.set = store(first);
    this.box = store({ all: box });
    this.now = store<Now>({ open: true, painted: false, openedIn: null, trouble: null, loads: null, call: null, fallen: null, watches: false, asked: null, start, got: null });
    let was = first;
    this.set.hear(() => {
      const next = this.set.get();
      const before = was;
      was = next;
      if (next.net !== before.net) {
        table.link(this.id, next.net);
        table.reach(this.id, this.reached);
      }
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
    const frame: Frame = {
      ...{ el, round: this.round, port: null, began: performance.now() },
      ...{ bridge: gameBridge((m) => this.heard(frame, m)), painted: false, loads: false, joined: false, waits: [], seen: null },
    };
    frame.bridge.open();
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
    frame.seen?.();
    this.next = null;
    this.shown = frame;
    this.drop(old);
    // What was on the screen goes on being there: only the first time is there a cover to take away.
    this.now.set({ painted: frame.painted || !!old, trouble: null, asked: null });
    if (this.wasStopped) this.pause(frame, true);
    frame.waits.splice(0).forEach((it) => this.asks(frame, it));
    if (table.has(this.id)) setTimeout(() => this.shown === frame && !frame.joined && table.leave(this.id), GETS_UP_AFTER);
  }
  private drop(frame: Frame | null): void {
    if (!frame) return;
    frame.seen?.();
    if (frame.el.contentWindow) frames.delete(frame.el.contentWindow);
    frame.port?.close();
    frame.el.remove();
    if (this.next === frame) this.next = null;
  }

  // ---- the line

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
    const more = readMore(parsed(raw));
    // What is said to a room is counted by the room.
    if (more?.type === 'room') return this.toRoom(frame, more.do);
    this.counted.said++;
    frame.bridge.hear(raw);
    if (more) this.heardMore(frame, more);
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

  private hello(): Omit<Hello, 'start'> & { letters: number; caps: string[]; start?: Start } {
    const { theme, dark, lang, calm, letters } = this.set.get();
    const { start } = this.now.get();
    return {
      theme: { dark, main: lookOf(theme, dark).colors.primary },
      insets: this.screen.insets,
      name: asksFor('profile.basic') ? this.name : 'Player',
      lang,
      calm,
      letters,
      caps: capsOf(),
      share: asksFor('share'),
      ...(start ? { start } : {}),
      store: this.box.get().all,
    };
  }
  private tell(frame: Frame | null, m: ToGame | { id: number; error: string } | { room: readonly RoomEvent[] }): void {
    frame?.port?.postMessage(m);
  }
  private tellTheme(): void {
    const { theme, insets } = this.hello();
    for (const f of [this.shown, this.next]) this.tell(f, { say: 'theme', hello: { theme, insets } });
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

  private heard(frame: Frame, m: Heard): void {
    this.counted.heard++;
    switch (m.type) {
      case 'painted': {
        if (frame.painted) break;
        frame.painted = true;
        this.now.set({ openedIn: Math.round(performance.now() - frame.began), loads: null });
        if (frame === this.next) this.swap(frame);
        else if (frame === this.shown) {
          this.now.set({ painted: true, trouble: null });
          if (this.stopped) this.pause(frame, true);
        }
        break;
      }
      case 'alive':
        if (frame === this.next && !frame.loads) setTimeout(() => this.next === frame && !frame.loads && this.swap(frame), DRAWS_IN);
        if (frame === this.shown && this.now.get().trouble === 'stuck') this.now.set({ trouble: null });
        break;
      case 'haptic':
        if (frame === this.shown) this.place?.dispatchEvent(new CustomEvent('zwo:haptic', { detail: m.kind }));
        break;
      case 'store': {
        const all = putInBox(this.box.get().all, m.key, m.value);
        if (all) this.box.set({ all });
        else this.tellsConsole?.({ kind: 'line', level: 'warn', text: m.key, about: 'box', what: m.key });
        break;
      }
      case 'share':
        // How a game made before there were rooms asks for it.
        this.heardMore(frame, { type: 'ask', id: m.id, what: 'share', card: m.card });
        break;
    }
  }
  private heardMore(frame: Frame, m: More): void {
    if (m.type === 'progress') {
      frame.loads = m.done < 1;
      if (frame === this.shown && !frame.painted) this.now.set({ loads: m.done < 1 ? m.done : null });
    } else if (m.type === 'exit') {
      if (frame === this.shown) this.leave();
    } else if (m.type === 'ask') void this.answers(frame, m);
  }

  // ---- what it asks

  private async answers(frame: Frame, ask: Ask): Promise<void> {
    const { id, what } = ask;
    const say = (value: unknown) => this.tell(frame, { id, value });
    if (!capsOf().includes(what)) return this.tell(frame, { id, error: 'not-allowed' });
    // These need the network, in the app too.
    if (!this.reached && what !== 'player' && what !== 'leave') return this.tell(frame, { id, error: 'offline' });
    switch (what) {
      case 'player':
        return say(await this.me());
      case 'score': {
        const got = submit(ask.board, ask.score, this.id);
        return 'error' in got ? this.tell(frame, { id, error: got.error }) : say(got);
      }
      case 'scores':
        return say(top(ask.board, this.id, ask.limit).map(({ rank, name, score, me }) => ({ rank, name, score, me })));
      case 'leave':
        frame.joined = false;
        table.leave(this.id);
        return say(true);
      case 'join':
        if (table.has(this.id) || together.get().yes || this.now.get().start?.room) return this.join(frame, id);
        return this.asks(frame, ask);
      default:
        return this.asks(frame, ask);
    }
  }
  /** Something that only the person can say yes to. One thing at a time, and somebody who said no is left alone for a while. */
  private asks(frame: Frame, ask: Ask): void {
    if (frame === this.next) return void frame.waits.push(ask);
    const { id, what } = ask;
    const free = !this.now.get().asked && Date.now() >= this.refused.until;
    const play = what === 'share' ? packPlay('game', ask.card) : null;
    if (!free || (what === 'share' && !play)) return this.tell(frame, { id, value: false });
    this.now.set({ asked: play ? { id, what: 'share', play } : { id, what: what as 'join' | 'invite' } });
  }
  /** The person decided on what the game asked. */
  answer(yes: boolean): WebPlay | null {
    const { asked } = this.now.get();
    const { shown } = this;
    if (!asked || !shown) return null;
    const times = yes ? 0 : this.refused.times + 1;
    this.refused = { times, until: yes ? 0 : Date.now() + restAfter(times) };
    this.now.set({ asked: null });
    if (yes && asked.what === 'join') void this.join(shown, asked.id);
    else this.tell(shown, { id: asked.id, value: yes });
    return yes && asked.what === 'share' ? asked.play : null;
  }
  /** Changes by hand what the game keeps. The game finds it the next time it opens. */
  keeps(key: string, value: unknown): void {
    const all = putInBox(this.box.get().all, key, value);
    if (all) this.box.set({ all });
  }

  // ---- the room

  /** Who this person is to the game. */
  private async me(): Promise<{ id: string; name: string; avatar?: string }> {
    const id = await playerId(String(host.get().manifest?.id ?? ''), `phone ${this.id}`);
    return asksFor('profile.basic') ? { id, name: this.name, avatar: faceOf(this.id) } : { id, name: 'Player' };
  }
  private async join(frame: Frame, id: number): Promise<void> {
    const person = await this.me();
    if (frame !== this.shown && frame !== this.next) return;
    frame.joined = true;
    this.tell(frame, { id, value: true });
    if (!this.now.get().got?.play) this.now.set({ got: null });
    if (!table.has(this.id)) {
      this.tellsJoin?.();
      const { watches, start } = this.now.get();
      // Phones that open together come in any order, and yet the first is the one that opened the table.
      const liked = start?.room && !start.from ? this.id - 1 : undefined;
      table.sit(this.id, { person, net: this.set.get().net, watches, reached: this.reached, liked }, (events) => this.fromRoom(events));
      return;
    }
    // This page is new, and its phone never left the table: it gets all that is there.
    const here = table.here(this.id);
    if (here) this.tell(frame, { room: [here] });
  }
  /** Set by whoever tells the others that a table was opened. */
  tellsJoin: (() => void) | null = null;
  private fromRoom(events: readonly RoomEvent[]): void {
    for (const f of [this.shown, this.next]) if (f?.joined) this.tell(f, { room: events });
    if (events.some((e) => e[0] === 'end')) for (const f of [this.shown, this.next]) if (f) f.joined = false;
  }
  private toRoom(frame: Frame, ops: unknown[]): void {
    // While a new version opens there are two pages of the same player, and the newer one speaks.
    if (frame.joined && (frame === this.next || !this.next?.joined)) table.do(this.id, ops);
  }
  watch(yes: boolean): void {
    this.now.set({ watches: yes });
    table.watch(this.id, yes);
  }

  /** Nobody is playing: a call, or a sheet of the app over the game. */
  private get stopped(): boolean {
    const { call, asked } = this.now.get();
    return !!call || !!asked;
  }
  private wasStopped = false;
  private pause(frame: Frame, yes: boolean): void {
    frame.bridge.pause(yes);
    this.tell(frame, { say: yes ? 'pause' : 'resume' });
  }
  private look(): void {
    const { stopped, shown } = this;
    if (stopped !== this.wasStopped) {
      this.wasStopped = stopped;
      if (shown) this.pause(shown, stopped);
    }
    // Behind another window a browser draws nothing, and a game is right to be quiet.
    if (document.hidden) shown?.bridge.pause(true);
    else if (!stopped) shown?.bridge.pause(false);
    const now = this.now.get();
    if (!now.open || now.trouble || document.hidden || !shown) return;
    const trouble = shown.bridge.trouble();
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
    table.reach(this.id, false);
    this.back = setTimeout(() => {
      this.now.set({ fallen: null });
      table.reach(this.id, this.reached);
    }, ms);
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
    table.leave(this.id);
    this.now.set({ open: false, painted: false, trouble: null, loads: null, asked: null, call: null, got: null });
  }
  /** Opened from the chat, by itself, from what somebody sent, or from a table. */
  enter(start: Start | null = null): void {
    if (this.now.get().open) this.leave();
    this.now.set({ open: true, start, got: null });
    this.load();
  }
  again(): void {
    this.load();
  }
  /** Something arrived in the chat. It says so on top for a while, and can be opened from there. */
  gets(got: Got): void {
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
    table.leave(this.id);
  }
}
