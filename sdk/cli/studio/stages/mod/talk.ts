import type { Entry, Placed } from '@/data/mods/host';
import type { Message } from '../../mod-phone/line.ts';
import { Net, NETS, realClock, type Clock, type NetId } from '../../phones/net.ts';
import type { Seat } from '../../phones/table.ts';
import { store } from '../../store.ts';
import type { Ties } from '../stage.ts';

/** What reaches a phone from the chat. */
export type Heard = { message: Message } | { placed: Placed };
type Member = {
  net: NetId;
  up: boolean;
  hear: (it: Heard) => void;
  /** Of everything that was said, how much it has, and how much is on its way to it. */
  has: number;
  sent: number;
  /** What it said while it had no network, which leaves when it has one again. */
  waits: Message[];
};

/** The server, which is nobody's phone: it is reached as quickly as the phone's own network goes. */
const SERVER = 0;
const KEPT = 2000;

/**
 * The chat that the phones are in, as a mod knows it. What is said goes through
 * one place that puts it in order and keeps it, as on the server: so a phone that
 * was away gets what it missed, and what a whole chat shares is the same for all.
 */
export class Talk implements Ties {
  readonly now = store<{ seated: ReadonlyMap<number, Seat>; decides: ReadonlySet<number>; turn: number }>({
    seated: new Map(),
    decides: new Set(),
    turn: 0,
  });
  /** The actions on what is shared, for whoever looks. */
  readonly shared = store<{ list: readonly Placed[] }>({ list: [] });
  private readonly net: Net;
  private readonly members = new Map<number, Member>();
  private readonly ears = new Set<(from: number) => void>();
  private log: { from: number; it: Heard }[] = [];
  /** How much of the beginning of the log is gone. */
  private gone = 0;
  private seq = 0;

  constructor(clock: Clock = realClock, random: () => number = Math.random) {
    this.net = new Net(clock, random);
    this.net.put(SERVER, { delay: 0, jitter: 0, loss: 0 });
  }

  /** Somebody opens the chat, with what was said in it before. */
  join(id: number, net: NetId, reached: boolean, hear: Member['hear']): { messages: Message[]; shared: Placed[] } {
    const has = this.gone + this.log.length;
    this.members.set(id, { net, up: reached, hear, has, sent: has, waits: [] });
    this.net.put(id, reached ? NETS[net] : null);
    this.changed();
    return {
      messages: this.log.flatMap(({ it }) => ('message' in it ? [it.message] : [])),
      shared: this.log.flatMap(({ it }) => ('placed' in it ? [it.placed] : [])),
    };
  }
  leave(id: number): void {
    this.members.delete(id);
    this.net.drop(id);
    this.changed();
  }
  reach(id: number, net: NetId, yes: boolean): void {
    const m = this.members.get(id);
    if (!m) return;
    if (net !== 'none') m.net = net;
    m.up = yes;
    this.net.put(id, yes ? NETS[m.net] : null);
    // What was on its way when it fell never got there.
    m.sent = m.has;
    if (yes) {
      for (const message of m.waits.splice(0)) this.say(id, message);
      this.give(id, m);
    }
    this.changed();
  }

  /** A message. Without a network it waits on the phone, as any message does. */
  say(id: number, message: Message): void {
    const m = this.members.get(id);
    if (!m) return;
    if (!m.up) return void m.waits.push(message);
    this.spoke(id);
    this.net.send(id, SERVER, false, () => this.put(id, { message }));
  }
  /** Something done to what a whole chat shares. False when it did not leave the phone: then it is taken back there. */
  act(id: number, by: string, entry: Entry): boolean {
    if (!this.members.get(id)?.up) return false;
    this.spoke(id);
    this.net.send(id, SERVER, false, () => {
      const placed: Placed = { ...entry, seq: ++this.seq, at: Date.now(), by };
      this.shared.set({ list: [...this.shared.get().list, placed].slice(-KEPT) });
      this.put(id, { placed });
    });
    return true;
  }
  private put(from: number, it: Heard): void {
    this.log.push({ from, it });
    const over = this.log.length - KEPT;
    if (over > 0) {
      this.log = this.log.slice(over);
      this.gone += over;
    }
    for (const [id, m] of this.members) if (m.up) this.give(id, m);
  }
  /** Everything that a phone does not have yet, in its order. */
  private give(id: number, m: Member): void {
    for (let n = Math.max(m.sent, this.gone); n < this.gone + this.log.length; n++) {
      const { from, it } = this.log[n - this.gone];
      m.sent = n + 1;
      this.net.send(SERVER, id, false, () => {
        if (this.members.get(id) !== m || m.has > n) return;
        m.has = n + 1;
        // Whoever said it has it already. Of what is shared they are told its place.
        if (from !== id || 'placed' in it) m.hear(it);
      });
    }
  }

  clear(): void {
    this.gone += this.log.length;
    this.log = [];
    this.shared.set({ list: [] });
  }

  delay = (a: number, b: number): number => this.net.between(a, SERVER) + this.net.between(SERVER, b);
  hearWords = (ear: (from: number) => void): (() => void) => {
    this.ears.add(ear);
    return () => void this.ears.delete(ear);
  };
  private spoke(id: number): void {
    for (const ear of this.ears) ear(id);
  }
  private changed(): void {
    const seated = new Map([...this.members].sort(([a], [b]) => a - b).map(([id, m]): [number, Seat] => [id, m.up ? 'sits' : 'fell']));
    this.now.set({ seated: seated.size > 1 ? seated : new Map(), decides: new Set(), turn: this.now.get().turn + 1 });
  }
}
