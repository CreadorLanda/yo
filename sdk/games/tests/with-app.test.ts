/**
 * The SDK on top of what the app really runs (mobile/data/web-games/room.ts), over the bad network that the app's own
 * tests have. What is held here is that the two agree: games that heard the same story believe the same.
 */
import { afterAll, expect, test } from 'bun:test';
import { roomCore, type RoomEvent } from '../../../mobile/data/web-games/room';
import { luck, World, type Phone } from '../../../mobile/__tests__/support/room-net';
import { roomOf, type Here } from '../src/room';
import type { Room } from '../src/types';

type Seat = { phone: Phone; room: Room | undefined; heard: unknown[]; backs: boolean[] };
const copy = <T>(it: T): T => JSON.parse(JSON.stringify(it)) as T;
const real = performance.now;
afterAll(() => {
  performance.now = real;
});

/** Phones with the SDK in them. Their games open as they are let in. */
function open(seed: number) {
  const world = new World(luck(seed));
  performance.now = () => world.t;
  const seats: Seat[] = [];
  const add = (name: string, seat: number | null) => {
    const phone = world.phone(name, seat);
    const it: Seat = { phone, room: undefined, heard: [], backs: [] };
    let hear: (events: unknown[][]) => void = () => {};
    const tell = (events: readonly RoomEvent[]) => {
      let all: unknown[][] = copy(events.map((event) => [...event]));
      if (!it.room) {
        const at = all.findIndex(([kind]) => kind === 'here');
        if (at < 0) return;
        const made = roomOf(
          all[at][1] as Here,
          (ops) => phone.core.do(copy(ops)),
          () => {},
        );
        it.room = made.room;
        hear = made.hear;
        made.room.on('message', (_, data) => it.heard.push(data));
        made.room.on('back', ({ missed }) => it.backs.push(missed));
        made.room.turns();
        all = all.slice(at + 1);
      }
      hear(all);
    };
    phone.core = roomCore({
      me: { who: phone.who, person: { ...phone.person } },
      wire: {
        send: (data, how) => world['carry'](phone, data, how),
        again() {
          world.drop(phone, 0);
          world.at(300, () => !phone.off && !phone.up && world.connect(phone));
        },
      },
      tell,
      now: () => world.t + phone.skew,
      random: world.luck.next,
    });
    seats.push(it);
    world.connect(phone);
    return it;
  };
  /** The world goes in steps of a frame, and between two of them the games do what they left for after. */
  const run = async (ms: number, each?: () => void) => {
    for (let t = 0; t < ms; t += 16) {
      world.run(16);
      each?.();
      for (let i = 0; i < 4; i++) await Promise.resolve();
    }
  };
  /** Until every one of them is in, which takes the first ones a few seconds. */
  const arrive = async () => {
    for (let i = 0; i < 60 && seats.some((s) => !s.room); i++) await run(250);
    await run(500);
  };
  return { world, seats, add, run, arrive };
}

/** What a game believes, as text. */
const beliefs = (room: Room) => {
  const { player, count } = room.turns();
  return JSON.stringify({
    host: room.host?.id,
    people: [...room.players, ...room.watchers].map((p) => [p.id, p.seat, p.away, p.get('x', null)]).sort(),
    state: Object.entries(room.all()).sort(),
    turn: [player?.id, count],
    luck: room.random('same'),
  });
};

test('two games play in turns, each answering the other at once', async () => {
  const { add, run, arrive } = open(3);
  const [a, b] = [add('Nzinga', 0), add('Beto', 1)];
  await arrive();
  let played = 0;
  for (const { room } of [a, b])
    room!.on('turn', (player) => {
      // Answered in the very moment it is heard, which is when two writes are the closest.
      if (player?.isMe && played < 40) {
        played++;
        room!.turns().next();
      }
    });
  a.room!.turns().next();
  await run(20_000);
  expect(played).toBe(40);
  expect([a.room!.turns().count, b.room!.turns().count]).toEqual([41, 41]);
  expect(beliefs(a.room!)).toBe(beliefs(b.room!));
});

test('of two who write at once under the same name, every game ends with the same one', async () => {
  const { add, run, arrive } = open(4);
  const all = [add('Nzinga', 0), add('Beto', 1), add('Yara', 2), add('Tina', null)];
  await arrive();
  for (let i = 0; i < 30; i++) {
    for (const { room, phone } of all) if (!room!.me.watching) room!.set('ball', `${phone.person.name} ${i}`);
    await run(700);
    const balls = new Set(all.map(({ room }) => room!.get('ball')));
    expect(balls.size, `after ${i}: ${[...balls].join(' and ')}`).toBe(1);
  }
});

test('what somebody moves is seen to move, at the pace it moved', async () => {
  const { add, run, arrive } = open(5);
  const [a, b] = [add('Nzinga', 0), add('Beto', 1)];
  await arrive();
  let t = 0;
  const seen: number[] = [];
  await run(6000, () => {
    a.room!.me.set('x', (t += 16));
    seen.push(b.room!.smooth(b.room!.players[0], 'x', 0));
  });
  const tail = seen.slice(100);
  const steps = tail.slice(1).map((x, i) => x - tail[i]);
  expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
  const spread = Math.sqrt(steps.reduce((sum, s) => sum + (s - 16) ** 2, 0) / steps.length) / 16;
  expect(spread).toBeLessThan(0.45);
});

/** More of them, to look for what one in a thousand would show: STORIES=3000 bun test with-app */
const STORIES = Number(process.env.STORIES ?? 80);

test('whatever happens, when it calms down every game believes the same', async () => {
  for (let seed = 1; seed <= STORIES; seed++) {
    const { world, seats, add, run, arrive } = open(seed * 101);
    const dice = luck(seed);
    const names = ['Nzinga', 'Beto', 'Yara', 'Kiala', 'Zola'];
    const many = dice.whole(2, 4);
    for (let i = 0; i < many; i++) add(names[i], i);
    if (dice.chance(0.4)) add('Tina', null);
    await arrive();
    const until = world.t + 14_000;
    let late = dice.chance(0.5);
    while (world.t < until) {
      const { room, phone } = dice.pick(seats);
      if (room && !phone.off) {
        const what = dice.next();
        if (what < 0.35) room.set(dice.pick(['ball', 'round', 'map']), dice.whole(0, 50));
        else if (what < 0.4) room.set('ball');
        else if (what < 0.7) room.me.set('x', dice.whole(0, 500));
        else if (what < 0.85) room.send(dice.whole(0, 9));
        else if (what < 0.93) room.turns().isMine && room.turns().next();
        else if (what < 0.96) world.fall(phone, dice.between(300, 9000), dice.chance(0.5));
        else if (what < 0.97 && seats.filter((s) => !s.phone.off).length > 2) world.leave(phone);
      }
      if (late && dice.chance(0.02)) {
        late = false;
        add('Zola', 4);
      }
      await run(dice.between(16, 260));
    }
    // Whoever watches cannot ask for what they missed: they go out and come in again, at most every fifteen seconds.
    await run(36_000);
    const here = seats.filter((s) => !s.phone.off);
    const all = here.map(({ room }) => beliefs(room!));
    expect(new Set(all).size, `story ${seed}:\n${here.map((s, i) => `${s.phone.person.name} ${all[i]}`).join('\n')}`).toBe(1);
  }
});
