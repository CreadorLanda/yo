// Rooms on a page by itself: the tabs of a browser that have the same `?room=` in their address play together. It does
// what the app does, at the pace of the app, so that what looks right here looks right there.
import { hint, manifest } from './hint';
import { join, type Op } from './ops';

type Someone = { id: string; name: string; seat: number | null };
type Written = { value: unknown; at: number; by: string };
type Said = {
  from: Someone;
  /** Just came, and asks who is there. */
  hi?: true;
  /** The answer to that, for one tab: all that the one who answers knows. */
  to?: string;
  state?: [string, Written][];
  mine?: [string, unknown][];
  seed?: number;
  born?: number;
  /** What was done, and when for each thing that was set. */
  ops?: [Op, at: number][];
  out?: true;
};

const SEATS = 8;
/** As the app: twenty packets a second. */
const PACE = 50;
/** Tabs of one browser answer in a few milliseconds. */
const LISTEN = 150;

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export function tabs(name: string | null, person: string, tell: (events: unknown[][]) => void) {
  const people = new Map<string, Someone>();
  const state = new Map<string, Written>();
  const mine = new Map<string, Map<string, unknown>>();
  let seed = Math.floor(Math.random() * 2 ** 32);
  let born = Date.now();
  let written = 0;
  let host: string | undefined;
  let line: BroadcastChannel | undefined;
  let getUp = () => {};
  let here = false;
  let me: Someone = { id: 'alone', name: person, seat: 0 };

  const say = (said: Omit<Said, 'from'>) => line?.postMessage({ from: me, ...said } as Said);
  /** Whoever sits in the lowest seat decides. */
  const elect = (): unknown[][] => {
    const [first] = [...people.values()].filter((p) => p.seat !== null).sort((a, b) => a.seat! - b.seat!);
    if (first?.id === host) return [];
    host = first?.id;
    return [['host', host]];
  };
  const write = (key: string, value: unknown, at: number, by: string): unknown[][] => {
    const was = state.get(key);
    if (was && (was.at > at || (was.at === at && was.by > by))) return [];
    written = Math.max(written, at);
    state.set(key, { value, at, by });
    return [['set', key, value, by]];
  };
  const own = (id: string) => {
    if (!mine.has(id)) mine.set(id, new Map());
    return mine.get(id)!;
  };
  const gone = (id: string): unknown[][] => {
    if (!people.delete(id)) return [];
    mine.delete(id);
    return [['out', id], ...elect()];
  };

  const hear = ({ from, hi, to, ops, out, ...all }: Said) => {
    const events: unknown[][] = [];
    if (out) events.push(...gone(from.id));
    else if (hi) {
      // The same seat again: the tab that had it was closed without a word.
      events.push(...gone(from.id), ['in', from]);
      people.set(from.id, from);
      events.push(...elect());
      say({ to: from.id, state: [...state], mine: [...own(me.id)], seed, born });
    } else if (to === me.id) {
      people.set(from.id, from);
      for (const [key, value] of all.mine ?? []) own(from.id).set(key, value);
      for (const [key, it] of all.state ?? []) write(key, it.value, it.at, it.by);
      // The room is as old as its oldest tab.
      if (all.born! < born) [born, seed] = [all.born!, all.seed!];
    }
    for (const [[kind, ...rest], at] of ops ?? []) {
      if (!people.has(from.id)) break;
      if (kind === 'set') events.push(...write(rest[0] as string, rest[1], at, from.id));
      else if (kind === 'mine') {
        own(from.id).set(rest[0] as string, rest[1]);
        events.push(['mine', from.id, ...rest]);
      } else {
        const only = (rest[1] as { to?: string[] } | undefined)?.to;
        if (!only || only.includes(me.id)) events.push(['msg', from.id, rest[0]]);
      }
    }
    if (here && events.length) tell(events);
  };

  /** A seat is a lock that the browser gives to one tab at a time, and takes back when the tab goes. */
  const sit = async (room: string, seats: number): Promise<number | null> => {
    for (let seat = 0; seat < seats; seat++) {
      const got = await new Promise<boolean>((done, no) => {
        navigator.locks
          .request(`${room} ${seat}`, { ifAvailable: true }, (lock) => {
            done(!!lock);
            return lock ? new Promise<void>((free) => (getUp = free)) : undefined;
          })
          .catch(no);
      });
      if (got) return seat;
    }
    return null;
  };

  const enter = async () => {
    if (!name) hint('You are alone in this room. To try it with others, open this page in two tabs, both with ?room=1 at the end of the address.');
    else {
      const room = `zwo ${location.pathname} ${name}`;
      try {
        const most = (await manifest())?.players?.max;
        const watches = new URLSearchParams(location.search).has('watch');
        const seat = watches ? null : await sit(room, Math.min(SEATS, most ?? SEATS));
        me = {
          id: seat === null ? `watcher ${Math.random().toString(36).slice(2)}` : `player ${seat + 1}`,
          name: person === 'Player' ? `${seat === null ? 'Watcher' : 'Player'} ${(seat ?? 0) + 1}` : person,
          seat,
        };
        line = new BroadcastChannel(room);
        line.onmessage = ({ data }) => hear(data as Said);
      } catch {
        hint('Tabs cannot play together at this address. Open the page from http://localhost, in a browser that is up to date.');
      }
    }
    people.set(me.id, me);
    if (line) {
      say({ hi: true });
      addEventListener('pagehide', leave);
      await wait(LISTEN);
    }
    elect();
    here = true;
    const values = Object.fromEntries([...state].map(([key, { value }]) => [key, value]));
    const theirs = Object.fromEntries([...mine].map(([id, all]) => [id, Object.fromEntries(all)]));
    tell([['here', { me: me.id, seat: me.seat, people: [...people.values()], host, state: values, mine: theirs, seed, clock: Date.now() - born }]]);
  };

  let packet: Op[] = [];
  let sent = 0;
  const send = () => {
    sent = Date.now();
    say({ ops: packet.map((op) => [op, op[0] === 'set' ? (state.get(op[1] as string)?.at ?? 0) : 0]) });
    packet = [];
  };
  function leave() {
    if (!here) return;
    here = false;
    removeEventListener('pagehide', leave);
    say({ out: true });
    line?.close();
    getUp();
  }

  return {
    joined: enter(),
    do(ops: readonly Op[]) {
      if (!here) return;
      for (const op of ops) {
        if (op[0] === 'set') tell(write(op[1] as string, op[2], Math.max(Date.now(), written + 1), me.id));
        else if (op[0] === 'mine') own(me.id).set(op[1] as string, op[2]);
        if (!packet.length) setTimeout(send, Math.max(0, sent + PACE - Date.now()));
        join(packet, op);
      }
    },
    leave() {
      leave();
      tell([['end', 'left']]);
    },
  };
}
