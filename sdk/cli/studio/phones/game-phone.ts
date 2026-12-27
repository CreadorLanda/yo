import {
  gameBridge,
  joinEvents,
  OPENS_WITHIN,
  putInBox,
  readHeard,
  restAfter,
  type Asked,
  type Heard,
  type Hello,
  type ToGame,
} from '@/data/web-games/bridge';
import { packPlay, type WebPlay } from '@/data/web-games/model';
import type { RoomEvent } from '@/data/web-games/room';
import type { Round } from '../../src/studio/protocol.ts';
import { asksFor, capsOf, seatsOf, type What } from '../game.ts';
import { hands, host, slowDown, touch } from '../host.ts';
import { hear, type Said } from '../said.ts';
import { store } from '../store.ts';
import { ui } from '../ui.ts';
import { worldsNow } from '../worlds.ts';
import { submit, top } from './boards.ts';
import { faceOf, playerId } from './people.ts';
import { addressOf, Phone, type Got, type Set, type Start } from './phone.ts';
import { Table } from './table.ts';
import { lookOf } from './themes.ts';

/** What it asked of the person, by the number that it is answered with. */
export type Ask = { id: number; what: 'join' | 'invite' } | { id: number; what: 'share'; card: unknown };

/** A page of the game, from being given its address to being taken away. */
export type Frame = {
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
/** What happened in the room goes to the game this many times a second, as in the app (mobile/data/web-games/at-table.ts). */
const ROOM_EVERY = 1000 / 60;
const GOT_STAYS = 7000;
/** A version that does not ask for the room within this has no room, and its phone gets up from the table. */
const GETS_UP_AFTER = 4000;

/** The one table there is. Whoever opens it, everybody on this screen may sit at it. */
export const table = new Table(() => seatsOf());
/** Whether the app says yes by itself when a game asks for a room, and the phones open already at the table. */
export const together = store<{ yes: boolean }>({ yes: true });

/** Every page that was given to a phone, for a word that comes to be known by who said it. */
const frames = new Map<MessageEventSource, { phone: GamePhone; frame: Frame }>();
addEventListener('message', (e) => {
  const it = e.source && frames.get(e.source);
  if (it) it.phone.heardFrom(it.frame, e.data);
});

/**
 * One phone with the app on it: the app's end of the line, with the app's own
 * code, around a page closed by the server's own rules. It knows nothing of how
 * it is drawn.
 */
export class GamePhone extends Phone {
  /** Where it sits when it plays with others. */
  protected table: Table = table;
  /** The files of worlds that its game said it has open. */
  readonly follows = new Set<string>();
  private shown: Frame | null = null;
  private next: Frame | null = null;
  private times = 0;
  private refused = { times: 0, until: 0 };
  private readonly clock: ReturnType<typeof setInterval>;
  /** The game said more than the app listens to, and was told so once. */
  private shouted = false;
  private counted = { said: 0, heard: 0 };
  private happened: RoomEvent[] = [];

  constructor(id: number, first: Set, box: Record<string, unknown> = {}, start: Start | null = null) {
    super(id, first, box, start);
    this.clock = setInterval(() => this.look(), LOOK_EVERY);
  }
  protected changed(next: Set, before: Set): void {
    if (
      next.theme !== before.theme ||
      next.dark !== before.dark ||
      next.device !== before.device ||
      next.turned !== before.turned ||
      next.letters !== before.letters
    )
      this.tellTheme();
    else if (next.slow !== before.slow) slowDown(this.host, next.slow);
    // What a game is told once, when it opens, needs it to open again.
    else if (next.character !== before.character) void this.personChanged();
    else if (next.lang !== before.lang || next.calm !== before.calm) this.again();
  }
  protected linked(reached: boolean): void {
    this.table.link(this.id, this.set.get().net);
    this.table.reach(this.id, reached);
  }

  /** Where the page of its game comes from, which is how the command line knows it. */
  get host(): string {
    return hostOf(this.id, this.times);
  }

  /** Where the version that it is showing comes from. */
  get folder(): string {
    return this.shown?.round.folder ?? '';
  }

  protected load(): void {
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
    el.src = addressOf(this.host, this.round.folder + this.round.entry);
    const frame: Frame = {
      ...{ el, round: this.round, port: null, began: performance.now() },
      ...{
        bridge: gameBridge((m) => this.heard(frame, m), Date.now, { onDropped: () => this.reminds(frame) }),
        painted: false,
        loads: false,
        joined: false,
        waits: [],
        seen: null,
      },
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
    if (this.table.has(this.id)) setTimeout(() => this.shown === frame && !frame.joined && this.table.leave(this.id), GETS_UP_AFTER);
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
    const m = data as { studio?: string; type?: string; x?: number; y?: number; two?: boolean; file?: string };
    if (m.studio === 'follows') return void this.follows.add(String(m.file));
    if (m.studio === 'here') {
      this.tellWithin(frame);
      for (const [file, text] of this.worlds()) frame.el.contentWindow?.postMessage({ studio: 'world', file, text }, '*');
      return;
    }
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
    this.counted.said++;
    frame.bridge.hear(raw);
    if (!this.shouted && this.counted.said - this.counted.heard > 60) {
      this.shouted = true;
      this.tellsConsole?.({ kind: 'line', level: 'warn', text: 'shouts', about: 'shouts' });
    }
  }
  private probed(frame: Frame, said: Said): void {
    if (said.kind === 'frames') {
      if (frame === this.shown) this.tellsFrames?.(said);
      return;
    }
    this.tellsConsole?.({ ...said, folder: frame.round.folder });
    // It broke before it had anything to show, and nobody should wait to be told.
    if (said.level === 'error' && frame === this.next) this.swap(frame);
  }

  private hello(): Hello {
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
  protected tell(frame: Frame | null, m: ToGame): void {
    frame?.port?.postMessage(m);
  }
  private tellTheme(): void {
    const { theme, insets, letters } = this.hello();
    for (const f of [this.shown, this.next]) this.tell(f, { say: 'theme', hello: { theme, insets, letters } });
  }
  private tellWithin(frame: Frame): void {
    frame.el.contentWindow?.postMessage({ studio: 'set', hands: hands.get().here ? 'give' : 'make', loud: this.loud }, '*');
  }
  protected worlds(): Iterable<[file: string, text: string]> {
    return worldsNow();
  }
  override world(file: string, text: string): void {
    for (const f of [this.shown, this.next]) f?.el.contentWindow?.postMessage({ studio: 'world', file, text }, '*');
  }
  private loud = true;
  override sounds(yes: boolean): void {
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
    touch({
      type: ({ start: 'touchStart', move: 'touchMove', end: 'touchEnd' } as const)[type],
      points: type === 'end' ? [] : two ? [at, other] : [at],
    });
  }

  /** A finger of somebody else, while the real one is on another phone. In the points of this one. */
  override touched(type: 'start' | 'move' | 'end', x: number, y: number): void {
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
        if (capsOf().includes('share')) this.asks(frame, { id: m.id, what: 'share', card: m.card });
        else this.tell(frame, { id: m.id, value: false });
        break;
      case 'ask':
        if (m.what) void this.answers(frame, m);
        else this.tell(frame, { id: m.id, error: 'unknown' });
        break;
      case 'room':
        this.toRoom(frame, m.do as unknown[]);
        break;
      case 'progress':
        frame.loads = m.done < 1;
        if (frame === this.shown && !frame.painted) this.now.set({ loads: m.done < 1 ? m.done : null });
        break;
      case 'exit':
        if (frame === this.shown) this.leave();
    }
  }

  // ---- what it asks

  private async answers(frame: Frame, ask: { id: number } & Asked): Promise<void> {
    const { id, what } = ask;
    const say = (value: unknown) => this.tell(frame, { id, value });
    if (!capsOf().includes(what satisfies What)) return this.tell(frame, { id, error: 'not_allowed' });
    // These need the network, in the app too.
    if (!this.reached && what !== 'player' && what !== 'leave') return this.tell(frame, { id, error: 'offline' });
    switch (what) {
      case 'player': {
        // As in the app: only a game that says that it draws people has their look, and from then on the others in the room too.
        const first = !!ask.look && !this.now.get().draws;
        if (first) this.now.set({ draws: true });
        const { look, ...person } = await this.me();
        say({ ...person, ...(ask.look && look ? { look } : {}) });
        if (first) this.table.named(this.id, { ...person, look });
        return;
      }
      case 'score': {
        const got = submit(ask.board, ask.score, this.id);
        return 'error' in got ? this.tell(frame, { id, error: got.error }) : say(got);
      }
      case 'scores':
        return say(top(ask.board, this.id, ask.limit).map(({ rank, name, score, me }) => ({ rank, name, score, me })));
      case 'leave':
        frame.joined = false;
        this.table.leave(this.id);
        return say(true);
      case 'join':
        if (this.table.has(this.id) || together.get().yes || this.now.get().start?.room) return this.join(frame, id);
        return this.asks(frame, { id, what });
      default:
        return this.asks(frame, { id, what });
    }
  }
  /** Something that only the person can say yes to. One thing at a time, and somebody who said no is left alone for a while. */
  protected asks(frame: Frame, ask: Ask): void {
    if (frame === this.next) return void frame.waits.push(ask);
    const { id, what } = ask;
    const free = !this.now.get().asked && Date.now() >= this.refused.until;
    const play = ask.what === 'share' ? packPlay('game', ask.card) : null;
    if (!free || (what === 'share' && !play)) return this.tell(frame, { id, value: false });
    this.now.set({ asked: play ? { id, what: 'share', play } : { id, what: what as Exclude<Ask['what'], 'share'> } });
  }
  /** The person decided on what the game asked. */
  override answer(yes: boolean): WebPlay | null {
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
  // ---- the room

  /** Who this person is to the game. */
  private async me(): Promise<{ id: string; name: string; avatar?: string; look?: string }> {
    const id = await playerId(String(host.get().manifest?.id ?? ''), `phone ${this.id}`);
    return asksFor('profile.basic') ? { id, name: this.name, avatar: faceOf(this.id), ...(this.now.get().draws ? { look: this.set.get().character } : {}) } : { id, name: 'Player' };
  }
  /** They made themselves anew: the game hears of it, and so do the others at the table. */
  private async personChanged(): Promise<void> {
    const { look, ...person } = await this.me();
    // To a game that draws nobody it is nothing.
    if (!look) return;
    for (const f of [this.shown, this.next]) if (f) this.tell(f, { say: 'look', look });
    this.table.named(this.id, { ...person, look });
  }
  private async join(frame: Frame, id: number): Promise<void> {
    const person = await this.me();
    if (frame !== this.shown && frame !== this.next) return;
    frame.joined = true;
    this.tell(frame, { id, value: true });
    if (!this.now.get().got?.play) this.now.set({ got: null });
    if (!this.table.has(this.id)) {
      this.tellsJoin?.();
      const { watches, start } = this.now.get();
      // Phones that open together come in any order, and yet the first is the one that opened the table.
      const liked = start?.room && !start.from ? this.id - 1 : undefined;
      this.table.sit(this.id, { person, net: this.set.get().net, watches, reached: this.reached, liked }, (events) => this.fromRoom(events));
      return;
    }
    // This page is new, and its phone never left the table: it gets all that is there.
    const here = this.table.here(this.id);
    if (here) this.tell(frame, { room: [here] });
  }
  /** Set by whoever tells the others that a table was opened. */
  tellsJoin: (() => void) | null = null;
  /** What happened since the last frame goes in one message. */
  private fromRoom(events: readonly RoomEvent[]): void {
    if (!this.happened.length) setTimeout(() => this.tellRoom(), ROOM_EVERY);
    this.happened.push(...events);
  }
  private tellRoom(): void {
    const events = joinEvents(this.happened.splice(0));
    if (!events.length) return;
    for (const f of [this.shown, this.next]) if (f?.joined) this.tell(f, { room: events });
    if (events.some((e) => e[0] === 'end')) for (const f of [this.shown, this.next]) if (f) f.joined = false;
  }
  /** Something that it did there was not heard, and it believes what is not so. */
  private reminds(frame: Frame): void {
    const here = frame.joined && this.table.here(this.id);
    if (here) this.tell(frame, { room: [here] });
  }
  private toRoom(frame: Frame, ops: unknown[]): void {
    // While a new version opens there are two pages of the same player, and the newer one speaks.
    if (frame.joined && (frame === this.next || !this.next?.joined)) this.table.do(this.id, ops);
  }
  override watch(yes: boolean): void {
    this.now.set({ watches: yes });
    this.table.watch(this.id, yes);
  }

  /** Nobody is playing: a call, or a sheet of the app over the game. With others at the table it goes on behind a sheet: they would wait. */
  protected get stopped(): boolean {
    const { call, asked } = this.now.get();
    return !ui.get().table || !!call || (!!asked && !this.table.has(this.id));
  }
  private wasStopped = false;
  private pause(frame: Frame, yes: boolean): void {
    frame.bridge.pause(yes);
    this.tell(frame, { say: yes ? 'pause' : 'resume' });
  }
  private look(): void {
    const { stopped, shown } = this;
    // While another page of the Studio is open the phones stop, and the room they are in does not.
    this.table.sleep(this.id, !!this.now.get().call);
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

  override ring(): void {
    this.now.set({ call: 'rings' });
    this.look();
  }
  pickUp(): void {
    this.now.set({ call: 'on' });
  }
  override hangUp(): void {
    this.now.set({ call: null });
    this.look();
  }

  /** The person goes back to the chat, and the game is gone with all it had not kept. */
  override leave(): void {
    this.drop(this.next);
    this.drop(this.shown);
    this.shown = null;
    this.table.leave(this.id);
    this.now.set({ open: false, painted: false, trouble: null, loads: null, asked: null, call: null, got: null });
  }
  /** Opened from the chat, by itself, from what somebody sent, or from a table. */
  override enter(start: Start | null = null): void {
    if (this.now.get().open) this.leave();
    this.now.set({ open: true, start, got: null });
    this.load();
  }
  /** Something arrived in the chat. It says so on top for a while, and can be opened from there. */
  override gets(got: Got): void {
    this.now.set({ got });
    setTimeout(() => this.now.get().got === got && this.now.set({ got: null }), GOT_STAYS);
  }

  /** What the app waits for a first picture, as whoever makes the game should know. */
  static readonly OPENS_WITHIN = OPENS_WITHIN;

  override close(): void {
    super.close();
    clearInterval(this.clock);
    this.drop(this.next);
    this.drop(this.shown);
    this.shown = null;
    this.table.leave(this.id);
  }
}
