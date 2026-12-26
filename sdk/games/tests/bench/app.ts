/**
 * Plays the part of the app in a page: some phones side by side, each with a game in a closed frame, and a room between
 * them. It keeps the order of section 6 of docs/tech/creators.md over a network with delay, trembling and loss.
 */
import { gameBridge } from '../../../../mobile/data/web-games/bridge';

type Person = { id: string; name: string; avatar?: string; look?: string; seat: number | null };
type Said = { [field: string]: unknown; type?: string; zwo?: string; id?: number; what?: string };
type Hello = { [field: string]: unknown; caps?: string[]; store?: Record<string, unknown> };
export type Net = { delay: number; jitter: number; loss: number };
type Given = {
  src: string;
  phones: { hello: Hello; width: number; height: number; watch?: boolean; avatar?: string; look?: string }[];
  net: Net;
  seats: number;
  scale: number;
};

const { src, phones: given, net, seats, scale } = JSON.parse(document.getElementById('given')!.textContent!) as Given;
const PACE = 50;
const born = performance.now();
const clock = () => performance.now() - born;

type Written = { value: unknown; order: number };
let order = 0;
/** Each phone has the state as it has come to it. */
class Phone {
  readonly frame = document.createElement('iframe');
  readonly said: Said[] = [];
  readonly errors: Said[] = [];
  port: MessagePort | undefined;
  person: Person;
  in = false;
  /** The network of this phone is down. */
  down = false;
  readonly state = new Map<string, Written>();
  readonly mine = new Map<string, Map<string, unknown>>();
  readonly box: Record<string, unknown>;
  scores: Record<string, number> = {};
  private packet: unknown[][] = [];
  private missed: (() => void)[] = [];
  private lands = 0;
  /** The app of today, and what it takes from what the game says. */
  readonly heard: string[] = [];
  readonly bridge = gameBridge((m) => this.heard.push(m.type));

  constructor(
    readonly at: number,
    readonly hello: Hello,
    readonly watch: boolean,
    avatar?: string,
    look?: string,
  ) {
    this.person = { id: `p${at + 1}`, name: String(hello.name), avatar, look, seat: null };
    this.box = { ...hello.store };
  }
  say(m: object) {
    this.port?.postMessage(m);
  }
  /** Something of the room, when it gets to this phone: in order, for each one keeps its place. */
  arrives(events: unknown[][], fast = false) {
    if (fast && Math.random() < net.loss) return;
    const when = performance.now() + net.delay + Math.random() * net.jitter;
    this.lands = Math.max(this.lands + 0.01, when);
    const tell = () => {
      if (this.down) this.missed.push(tell);
      else if (this.in) this.say({ room: events });
    };
    setTimeout(tell, this.lands - performance.now());
  }
  /** The network of this phone falls. The others keep its place. */
  falls() {
    this.down = true;
    for (const p of phones) if (p !== this && p.in) p.arrives([['out', this.person.id, true]]);
  }
  /** Back after a fall: what it missed, in order. */
  back() {
    this.down = false;
    for (const p of phones) if (p !== this && p.in) p.arrives([['in', this.person]]);
    this.missed.splice(0).forEach((tell) => tell());
    this.say({
      room: [
        ['here', this.here()],
        ['back', { missed: false }],
      ],
    });
  }
  here() {
    const people = phones.filter((p) => p.in).map((p) => p.person);
    return {
      me: this.person.id,
      seat: this.person.seat,
      people,
      host: host()?.person.id ?? null,
      state: Object.fromEntries([...this.state].map(([key, { value }]) => [key, value])),
      mine: Object.fromEntries([...this.mine].map(([id, all]) => [id, Object.fromEntries(all)])),
      seed: 20261225,
      clock: clock(),
    };
  }
  written(key: string, value: unknown, order: number, by: string) {
    if ((this.state.get(key)?.order ?? 0) > order) return;
    this.state.set(key, { value, order });
    return ['set', key, value, by];
  }
  own(id: string) {
    if (!this.mine.has(id)) this.mine.set(id, new Map());
    return this.mine.get(id)!;
  }

  do(ops: unknown[][]) {
    if (!this.in || this.person.seat === null) return;
    this.packet.push(...ops);
  }
  /** Twenty times a second, all that the game did goes in one packet: of what is set, the last of each. */
  tick() {
    const ops = this.packet.splice(0);
    if (!ops.length) return;
    const last = new Map<string, number>();
    ops.forEach(([kind, key], i) => kind !== 'msg' && last.set(`${String(kind)} ${String(key)}`, i));
    const { id } = this.person;
    const others = phones.filter((p) => p !== this && p.in);
    const theirs = new Map<Phone, unknown[][]>(others.map((p) => [p, []]));
    const echo: unknown[][] = [];
    ops.forEach(([kind, a, b], i) => {
      if (kind === 'msg') {
        const { to } = (b ?? {}) as { to?: string[] };
        for (const p of others) if (!to || to.includes(p.person.id)) theirs.get(p)!.push(['msg', id, a]);
      } else if (last.get(`${String(kind)} ${String(a)}`) !== i) return;
      else if (kind === 'set') {
        const place = ++order;
        const mine = this.written(String(a), b, place, id);
        if (mine) echo.push(mine);
        for (const p of others) {
          const it = p.written(String(a), b, place, id);
          if (it) theirs.get(p)!.push(it);
        }
      } else if (kind === 'mine') {
        this.own(id).set(String(a), b);
        for (const p of others) {
          p.own(id).set(String(a), b);
          theirs.get(p)!.push(['mine', id, a, b]);
        }
      }
    });
    if (echo.length) this.say({ room: echo });
    for (const [p, events] of theirs) if (events.length) p.arrives(events);
  }

  join() {
    const taken = phones.filter((p) => p.in).map((p) => p.person.seat);
    const free = Array.from({ length: seats }, (_, i) => i).find((i) => !taken.includes(i));
    this.person.seat = this.watch || free === undefined ? null : free;
    const first = phones.find((p) => p.in && p !== this);
    if (first) {
      first.state.forEach((it, key) => this.state.set(key, it));
      first.mine.forEach((all, id) => this.mine.set(id, new Map(all)));
    }
    const was = host();
    this.in = true;
    this.say({ room: [['here', this.here()]] });
    for (const after of [500, 1500, 4000]) setTimeout(() => this.in && this.say({ room: [['clock', clock()]] }), after);
    for (const p of phones)
      if (p !== this && p.in) p.arrives([['in', this.person], ...(host() !== was ? [['host', host()!.person.id]] : [])]);
  }
  leave() {
    if (!this.in) return;
    this.in = false;
    const { id } = this.person;
    for (const p of phones) {
      p.mine.delete(id);
      if (p.in)
        p.arrives([
          ['out', id],
          ['host', host()?.person.id ?? null],
        ]);
    }
  }

  hears(raw: unknown) {
    this.bridge.hear(raw);
    const m = JSON.parse(raw as string) as Said;
    this.said.push(m);
    if (m.type === 'error') this.errors.push(m);
    if (m.type === 'store') this.box[String(m.key)] = m.value;
    if (m.type === 'share') this.say({ id: m.id, value: true });
    if (m.type === 'room' && this.hello.caps) this.do(m.do as unknown[][]);
    if (m.type !== 'ask' || !this.hello.caps) return;
    const answers: Record<string, () => unknown> = {
      player: () => ({ id: this.person.id, name: this.person.name, avatar: this.person.avatar, look: this.person.look }),
      share: () => true,
      invite: () => true,
      score: () => {
        const board = String(m.board ?? '');
        this.scores[board] = Math.max(this.scores[board] ?? -Infinity, Number(m.score));
        return { best: this.scores[board], rank: 1 };
      },
      scores: () => Object.values(this.scores).map((score) => ({ rank: 1, name: this.person.name, score, me: true })),
      join: () => {
        this.join();
        return true;
      },
      leave: () => {
        this.leave();
        return true;
      },
    };
    this.say({ id: m.id, value: answers[m.what!]?.() });
  }
}
/** Whoever sits in the lowest seat. */
const host = () => phones.filter((p) => p.in && p.person.seat !== null).sort((a, b) => a.person.seat! - b.person.seat!)[0];

const phones: Phone[] = given.map(({ hello, watch, avatar, look }, i) => new Phone(i, hello, !!watch, avatar, look));
phones.forEach((phone, i) => {
  const { width, height } = given[i];
  const hole = document.createElement('div');
  hole.style.cssText = `position:relative;flex:none;overflow:hidden;width:${width * scale}px;height:${height * scale}px`;
  phone.frame.setAttribute('sandbox', 'allow-scripts');
  phone.frame.setAttribute('allow', '');
  phone.frame.referrerPolicy = 'no-referrer';
  phone.frame.style.cssText = `position:absolute;left:0;top:0;border:0;width:${width}px;height:${height}px;transform:scale(${scale});transform-origin:0 0`;
  phone.frame.src = `${src}#${i}`;
  hole.append(phone.frame);
  document.body.append(hole);
});
addEventListener('message', (e) => {
  const phone = phones.find((p) => p.frame.contentWindow === e.source);
  if (!phone || phone.port || (e.data as Said)?.zwo !== 'here') return;
  phone.said.push(e.data as Said);
  const { port1, port2 } = new MessageChannel();
  phone.port = port1;
  port1.onmessage = (m) => phone.hears(m.data);
  phone.frame.contentWindow!.postMessage({ zwo: 'hello', hello: { ...phone.hello, store: phone.box } }, '*', [port2]);
});
setInterval(() => phones.forEach((p) => p.tick()), PACE);

Object.assign(window, {
  app: {
    phones,
    net,
    count: (i: number, type: string) => phones[i].said.filter((m) => m.type === type).length,
    say: (i: number, m: object) => phones[i].say(m),
    fall: (i: number, ms: number) => {
      phones[i].falls();
      setTimeout(() => phones[i].back(), ms);
    },
    out: (i: number) => {
      phones[i].leave();
      phones[i].say({ room: [['end', 'removed']] });
    },
  },
});
