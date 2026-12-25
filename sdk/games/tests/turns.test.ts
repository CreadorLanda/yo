import { expect, test } from 'bun:test';
import type { App } from './page';
import { PEOPLE, table } from './page';
import type { Room } from '../src/types';

type Do = { type?: string; do?: [string, string, unknown][] };

/** Phones around one app that puts what they write in order and says it to all of them. */
async function phones(ids: string[]) {
  const all: { id: string; app: App & { room: Room } }[] = [];
  // Each page takes the globals for itself, so they are made one after the other and only then used.
  for (const id of ids) all.push({ id, app: await table({ me: id, people: PEOPLE.filter((p) => ids.includes(p.id)) }) });
  const carry = async () => {
    for (let again = true; again; ) {
      again = false;
      for (const { id, app } of all) {
        await Promise.resolve();
        await Promise.resolve();
        for (const m of app.said.splice(0) as Do[])
          for (const [kind, key, value] of m.do ?? []) {
            again = true;
            for (const other of all) if (kind === 'set') other.app.events(['set', key, value, id]);
          }
      }
    }
  };
  const tell = (...events: unknown[][]) => all.forEach(({ app }) => app.events(...events));
  const leave = async (id: string) => {
    all.splice(
      all.findIndex((p) => p.id === id),
      1,
    );
    tell(['out', id]);
    await carry();
  };
  return { all, carry, tell, leave, of: (id: string) => all.find((p) => p.id === id)!.app.room };
}
const whose = ({ all }: Awaited<ReturnType<typeof phones>>) => new Set(all.map(({ app }) => app.room.turns().player?.id));

test('the lowest seat begins, and the turn goes round', async () => {
  const net = await phones(['a', 'b', 'c']);
  expect([...whose(net)]).toEqual(['a']);
  const order: (string | undefined)[] = [];
  for (let i = 0; i < 4; i++) {
    const { player } = net.of('b').turns();
    order.push(player?.id);
    net.of(player!.id).turns().next();
    await net.carry();
    expect(whose(net).size).toBe(1);
  }
  expect(order).toEqual(['a', 'b', 'c', 'a']);
  expect(net.of('c').turns().count).toBe(4);
  expect(net.of('b').turns().isMine).toBe(true);
});

test('nobody plays for another, except the host, and a turn can be given', async () => {
  const net = await phones(['a', 'b', 'c']);
  net.of('b').turns().next();
  await net.carry();
  expect([...whose(net)]).toEqual(['a']);
  net.of('a').turns().next(net.of('a').players[2]);
  await net.carry();
  expect([...whose(net)]).toEqual(['c']);
  // The host, for one who takes too long.
  net.of('a').turns().next();
  await net.carry();
  expect([...whose(net)]).toEqual(['a']);
});

test('whoever leaves in their turn holds nobody back, and does not take it again when they return', async () => {
  const net = await phones(['a', 'b', 'c']);
  net.of('a').turns().next();
  await net.carry();
  const heard: (string | undefined)[] = [];
  net.of('c').turns();
  net.of('c').on('turn', (p) => heard.push(p?.id));
  await net.leave('b');
  expect([...whose(net)]).toEqual(['c']);
  expect(heard).toEqual(['c']);
  net.tell(['in', { id: 'b', name: 'Bento', seat: 1 }]);
  await net.carry();
  expect([...whose(net)]).toEqual(['c']);
});

test('somebody whose network fell keeps their turn: a phone put down for a moment costs nobody the game', async () => {
  const net = await phones(['a', 'b']);
  net.of('a').turns().next();
  await net.carry();
  expect([...whose(net)]).toEqual(['b']);
  net.tell(['out', 'b', true]);
  await net.carry();
  expect(net.of('a').turns().player?.id).toBe('b');
  expect(net.of('a').turns().isMine).toBe(false);
  // When the seat is given up after all, it goes on.
  await net.leave('b');
  expect([...whose(net)]).toEqual(['a']);
});

test('when it is the host that leaves in their turn, the next one has it and is the host', async () => {
  const net = await phones(['a', 'b', 'c']);
  net.of('a').turns();
  await net.leave('a');
  expect([...whose(net)]).toEqual(['b']);
  net.of('b').turns().next();
  await net.carry();
  net.of('c').turns().next();
  await net.carry();
  expect([...whose(net)]).toEqual(['b']);
});

test('a turn is told once, to everybody, also to whoever gave it', async () => {
  const net = await phones(['a', 'b']);
  const heard: string[] = [];
  for (const { id, app } of net.all) {
    app.room.turns();
    app.room.on('turn', (p) => heard.push(`${id}: ${p?.id}`));
  }
  net.of('a').turns().next();
  await net.carry();
  expect(heard.sort()).toEqual(['a: b', 'b: b']);
});

test('alone in a room, it is always my turn', async () => {
  const net = await phones(['a']);
  net.of('a').turns().next();
  await net.carry();
  expect([net.of('a').turns().isMine, net.of('a').turns().count]).toEqual([true, 1]);
});
