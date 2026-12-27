/** Phones at one table, with everything but LiveKit and the server: the key, the seals, who is there, and the room. */
import type { PlayPerson, WebTable } from '@/data/api/play';
import { personIn } from '@/data/mods/ids';
import type { Line, LineEars, Topic } from '@/data/web-games/line';
import type { RoomEvent } from '@/data/web-games/room';
import { tableSession, type Session } from '@/data/web-games/session';
import type { Card } from '@/data/web-games/who';

import { Game, luck } from './room-net';

export type Phone = { who: string; session: Session; game: Game; ears: LineEars; up: boolean; near: Set<string>; /** LiveKit lets it send. */ may: boolean; online: boolean; shown: Card; changes: number };

export function world(seed: number, { game = 'trumuno', origin = 'table', seats = 2 }: { game?: string; origin?: WebTable['origin']; seats?: number } = {}) {
  const dice = luck(seed);
  let t = 1_700_000_000_000;
  let n = 0;
  const jobs: { at: number; n: number; run: () => void }[] = [];
  const after = (ms: number, run: () => void) => void jobs.push({ at: t + ms, n: n++, run });
  const phones: Phone[] = [];
  /** Every byte that the server passed on. */
  const passed: { from: string; topic: Topic; bytes: Uint8Array; to?: readonly string[] }[] = [];
  const net = { delay: 60, jitter: 20, /** What is lost on the way. */ loses: (_: { from: string; topic: Topic; to?: readonly string[] }) => false };
  const person = (who: string, seat: number, watching = false): PlayPerson =>
    ({ user_id: who, name: `${who[0].toUpperCase()}${who.slice(1)} Silva`, username: who, avatar: who === 'beto' ? 'https://x/beto.jpg' : '', seat, wins: 0, media_ok: true, ready: false, friend: true, watching });
  let table = {
    id: 'table-1', host_id: 'nzinga', game: `web:${game}`, web: { id: game, build: 'b', name: 'Trumuno', seats }, access: 'friends', origin, status: 'lobby', from_chat: true,
    version: 1, people: [], requests: [], can_run: false, media_open: true, min_players: 1, max_players: seats, now: '',
  } as unknown as WebTable;
  /** The server says who sits where, and everybody at the table hears of it. */
  const sit = (people: [who: string, seat: number][]) => {
    table = { ...table, version: table.version + 1, people: people.map(([who, seat]) => person(who, seat)).sort((a, b) => a.seat - b.seat) };
    const next = table;
    for (const p of phones) after(dice.between(5, 150), () => p.session.update(next));
  };
  /** Whoever is heard is there, also before the line says so (line.ts). */
  const came = (p: Phone, who: string) => {
    if (p.near.has(who)) return;
    p.near.add(who);
    p.ears.came(who);
  };
  const alive = (p: Phone) => p.up && p.online;
  const carry = (from: Phone, topic: Topic, bytes: Uint8Array, how: { to?: readonly string[]; fast?: boolean } = {}) => {
    if (!alive(from)) return;
    if (net.loses({ from: from.who, topic, to: how.to })) return;
    passed.push({ from: from.who, topic, bytes, to: how.to });
    for (const to of phones) if (to !== from && to.up && (!how.to || how.to.includes(to.who))) after(net.delay + (how.fast ? dice.between(0, net.jitter) : 0), () => alive(to) && (came(to, from.who), to.ears.heard(from.who, topic, bytes)));
  };
  const connect = (p: Phone) => {
    p.up = true;
    for (const other of phones) if (other !== p && other.up) {
      came(p, other.who);
      after(dice.between(5, 80), () => other.up && p.up && came(other, p.who));
    }
    p.ears.open();
  };
  const cut = (p: Phone, notices: number) => {
    p.up = false;
    after(notices, () => !p.up && (p.near.clear(), p.ears.fell()));
    for (const other of phones) if (other !== p) after(notices + 300, () => !p.up && other.near.delete(p.who) && other.ears.went(p.who));
  };
  const add = (who: string, { opened = false, shown = { name: who, picture: true }, everybody = false, slow = 0 }: { opened?: boolean; shown?: Card; everybody?: boolean; /** How long its line takes to open, in ms. */ slow?: number } = {}) => {
    const phone = { who, up: false, near: new Set(), may: true, online: true, shown, changes: 0, game: new Game(() => t) } as Phone;
    phones.push(phone);
    phone.session = tableSession({
      table, me: who, opened, everybody,
      line: (ears): Line => {
        phone.ears = ears;
        after(slow + dice.between(100, 400), () => connect(phone));
        return {
          send: (topic, bytes, how) => carry(phone, topic, bytes, how),
          maySend: () => phone.may,
          again: () => {
            cut(phone, 0);
            after(300, () => connect(phone));
          },
          close: () => cut(phone, 0),
        };
      },
      // The sessions of messages, as far as this goes: only the one it is for can open it, and knows who it is from.
      sealTo: async (to, text) => Buffer.from(JSON.stringify([who, to, Buffer.from(text).toString('base64')])).toString('base64'),
      openFrom: async (from, box) => {
        const [by, to, text] = JSON.parse(Buffer.from(box, 'base64').toString()) as string[];
        if (to !== who || by !== from) throw new Error('not for me');
        return Buffer.from(text, 'base64').toString();
      },
      card: () => phone.shown,
      picture: async (url) => `data:image/jpeg;base64,${Buffer.from(url).toString('base64')}`,
      tell: (events: readonly RoomEvent[]) => phone.game.hear(events),
      changed: () => phone.changes++,
      reachable: async () => phone.online,
      now: () => t,
      random: dice.next,
    });
    return phone;
  };
  const run = async (ms: number) => {
    const end = t + ms;
    while (t < end) {
      t += 50;
      for (const job of jobs.filter((j) => j.at <= t).sort((a, b) => a.at - b.at || a.n - b.n)) {
        jobs.splice(jobs.indexOf(job), 1);
        job.run();
      }
      for (const p of phones) p.session.tick();
      for (let i = 0; i < 6; i++) await Promise.resolve();
    }
  };
  const did = (p: Phone, ...ops: unknown[][]) => {
    for (const op of ops) p.game.did(op);
    p.session.do(ops);
  };
  return { add, sit, run, did, net, phones, passed, connect, cut, dice, after, table: () => table };
}
export const said = (p: Phone) => p.game.heard.map((m) => m.data);
