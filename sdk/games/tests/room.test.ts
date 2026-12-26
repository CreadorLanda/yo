import { expect, test } from 'bun:test';
import type { Player } from '../src/types';
import { PEOPLE, table } from './page';

type Do = { do: unknown[][] };
const ops = (said: { type?: string }[]) => said.filter((m) => m.type === 'room').map((m) => (m as unknown as Do).do);

test('knows who is there, by seat, who watches, who decides and who I am', async () => {
  const people = [{ id: 'w', name: 'Wanda', seat: null }, ...[...PEOPLE].reverse()];
  const { room } = await table({ people });
  expect(room.players.map((p) => p.id)).toEqual(['a', 'b', 'c']);
  expect(room.watchers.map((p) => [p.name, p.watching, p.seat])).toEqual([['Wanda', true, null]]);
  expect([room.me.id, room.me.isMe, room.me.isHost, room.isHost]).toEqual(['b', true, false, false]);
  expect([room.host?.id, room.host?.isHost, room.host?.isMe]).toEqual(['a', true, false]);
  expect(new Set(room.players.map((p) => p.color)).size).toBe(3);
});

test('asking twice gives the same room, and leaving it gives another', async () => {
  const app = await table();
  expect(await app.zwo.rooms.join()).toBe(app.room);
  const ended: string[] = [];
  app.room.on('end', (why) => ended.push(why));
  app.room.set('last', 1);
  app.room.leave();
  app.room.leave();
  await app.pass();
  expect(ended).toEqual(['left']);
  // What was set before leaving still goes, and before the word that it leaves.
  expect(app.said.map((m) => m.type)).toEqual(['room', 'ask']);
  expect(app.said[1].what).toBe('leave');
  const again = app.zwo.rooms.join();
  await app.pass();
  app.answer('join', true);
  app.events(['here', { me: 'a', people: [PEOPLE[0]], host: 'a', state: {}, mine: {}, seed: 1, clock: 0 }]);
  const other = await again;
  expect(other).not.toBe(app.room);
  expect(other!.me.id).toBe('a');
});

test('what was there before is there, and is no news', async () => {
  const { room } = await table({ state: { round: 3, gone: null }, mine: { a: { x: 1 }, b: { x: 2 } } });
  expect(room.get('round', 1)).toBe(3);
  expect(room.get('gone', 'none')).toBe('none');
  expect(room.all()).toEqual({ round: 3 });
  expect(room.players.map((p) => p.get('x', 0))).toEqual([1, 2, 0]);
});

test('each player has their look, and another one when they changed it', async () => {
  const look = '1.s2h7k1f3t8b0o4w5n10.D9553F.F1E7D2';
  const { room, events } = await table({ people: PEOPLE.map((p) => (p.id === 'a' ? { ...p, look } : p)) });
  expect(room.players.map((p) => p.look)).toEqual([look, undefined, undefined]);
  events(['in', { ...PEOPLE[2], look }], ['in', PEOPLE[0]]);
  expect(room.players.map((p) => p.look)).toEqual([undefined, undefined, look]);
});

test('people come, go, sit and take over, in the order in which it was told', async () => {
  const app = await table();
  const heard: string[] = [];
  app.room.on('join', (p) => heard.push(`join ${p.name} ${app.room.players.length}`));
  app.room.on('leave', (p) => heard.push(`leave ${p.name} ${app.room.players.length}`));
  app.room.on('seat', (p) => heard.push(`seat ${p.name} ${p.seat}`));
  app.room.on('host', (p) => heard.push(`host ${p?.name ?? 'nobody'} ${app.room.isHost}`));
  app.events(
    ['in', { id: 'd', name: 'Dito', seat: null }],
    ['seat', 'd', 3],
    ['out', 'a'],
    ['host', 'b'],
    ['out', 'nobody'],
    ['seat', 'nobody', 2],
  );
  expect(heard).toEqual(['join Dito 3', 'seat Dito 3', 'leave Ana 3', 'host Bento true']);
  // The same person, for as long as they are there.
  const [me] = app.room.players;
  app.events(['in', { id: 'b', name: 'Bento M.', seat: 1 }]);
  expect(app.room.players[0]).toBe(me);
  expect(me.name).toBe('Bento M.');
});

test('a name or a look that comes late, or is another one, is told, and the same again is not', async () => {
  const app = await table();
  const heard: unknown[] = [];
  app.room.on('person', (p) => heard.push([p.name, p.look, p.seat]));
  app.room.on('join', () => heard.push('join'));
  app.room.on('seat', () => heard.push('seat'));
  const [ana] = app.room.players;
  const look = '1.s2h3k1f0t2b1o0w0.5B3DF5.FFB90F';
  const again = ['in', { id: 'a', name: ana.name, seat: 0, look }];
  app.events(again, again, ['in', { id: 'a', name: 'Mango', seat: 4, look }], ['in', { id: 'z', name: 'Zé', seat: 5, look }]);
  expect(heard).toEqual([['Ana', look, 0], 'seat', ['Mango', look, 4], 'join']);
});

test('nobody is sitting any more, and that is told too', async () => {
  const app = await table();
  const heard: (string | undefined)[] = [];
  app.room.on('host', (p: Player | null) => heard.push(p?.name));
  app.events(['seat', 'a', null], ['seat', 'b', null], ['seat', 'c', null], ['host', null], ['host', null], ['seat', 'b', 0], ['host', 'b']);
  expect(heard).toEqual([undefined, 'Bento']);
  expect(app.room.isHost).toBe(true);
});

test('what is yours is up to 8 KB in all, and more than that is not seen here either', async () => {
  const { room, said, pass } = await table();
  room.me.set('map', 'x'.repeat(5000));
  room.me.set('more', 'y'.repeat(5000));
  expect([(room.me.get('map') as string).length, room.me.get('more')]).toEqual([5000, undefined]);
  // Something else under the same name takes its place, and what was taken out makes room.
  room.me.set('map', 'z'.repeat(8000));
  room.me.set('map');
  room.me.set('more', 'y'.repeat(5000));
  await pass();
  expect(ops(said)[0].map((op: unknown[]) => [op[0], op[1], (op[2] as string | undefined)?.length])).toEqual([
    ['mine', 'map', undefined],
    ['mine', 'more', 5000],
  ]);
  room.set('map', 'x'.repeat(10_000));
  expect((room.get('map') as string).length).toBe(10_000);
});

test('a game may do as much as it likes in a frame, and it goes as one message with the last of each thing', async () => {
  const { room, said, pass } = await table();
  for (let i = 0; i < 50; i++) {
    room.me.set('at', [i, i]);
    room.set('round', i);
  }
  room.send({ hit: 1 });
  room.me.set('at', [99, 99]);
  room.me.set('at', [100, 100]);
  await pass();
  // What was set before the message goes before it, and what was set after it goes after.
  expect(ops(said)).toEqual([
    [
      ['mine', 'at', [49, 49]],
      ['set', 'round', 49],
      ['msg', { hit: 1 }, {}],
      ['mine', 'at', [100, 100]],
    ],
  ]);
  said.length = 0;
  room.me.set('at', [100, 100]);
  room.set('round', 49);
  await pass();
  expect(said).toEqual([]);
});

test('what is sent is what it was then, whatever the game does with it after', async () => {
  const { room, said, pass } = await table();
  const board = [1, 2, 3];
  room.set('board', board);
  room.send(board);
  board[0] = 9;
  expect(room.get('board')).toEqual([1, 2, 3]);
  await pass();
  expect(ops(said)[0]).toEqual([
    ['set', 'board', [1, 2, 3]],
    ['msg', [1, 2, 3], {}],
  ]);
  // Changed in place and set again, as beginners do: it goes.
  said.length = 0;
  const mine = room.get<number[]>('board')!;
  mine[1] = 7;
  room.set('board', mine);
  await pass();
  expect(ops(said)[0]).toEqual([['set', 'board', [1, 7, 3]]]);
});

test('a message goes to whom it says, and may be allowed to get lost', async () => {
  const { room, said, pass } = await table();
  room.send('hi', { to: room.players[0] });
  room.send('all of you', { to: room.players, fast: true });
  await pass();
  expect(ops(said)[0]).toEqual([
    ['msg', 'hi', { to: ['a'] }],
    ['msg', 'all of you', { to: ['a', 'b', 'c'], fast: true }],
  ]);
});

test('messages that came before the game was listening wait for it', async () => {
  const app = await table();
  for (let i = 0; i < 400; i++) app.events(['msg', 'a', i]);
  const heard: unknown[] = [];
  app.room.on('message', (from, data) => heard.push(`${from.name} ${data}`));
  await app.pass();
  expect(heard.length).toBe(256);
  expect(heard[0]).toBe('Ana 0');
  app.events(['msg', 'c', 'now'], ['msg', 'nobody', 'x']);
  expect(heard.at(-1)).toBe('Cátia now');
});

test('what I set is there at once, and everybody hears of it once, me included', async () => {
  const app = await table();
  const heard: unknown[][] = [];
  app.room.on('state', (key, value, by) => heard.push([key, value, by?.id]));
  app.room.on('player', (p, key, value) => heard.push([p.id, key, value]));
  app.room.set('round', 2);
  app.room.me.set('ready', true);
  expect([app.room.get('round', 1), app.room.me.get('ready', false)]).toEqual([2, true]);
  await app.pass();
  // The app says it back, in the order in which it counts.
  app.events(['set', 'round', 2, 'b'], ['set', 'round', 3, 'a'], ['mine', 'a', 'ready', true], ['mine', 'b', 'ready', false]);
  expect(heard).toEqual([
    ['round', 2, 'b'],
    ['b', 'ready', true],
    ['round', 3, 'a'],
    ['a', 'ready', true],
  ]);
  // Written again and still the same, it is no news.
  app.events(['set', 'round', 3, 'c']);
  expect(heard.length).toBe(4);
  // Nobody else says what is mine.
  expect(app.room.me.get('ready', false)).toBe(true);
  // Taken out: nothing in the place of the value, on the way there and on the way back.
  app.said.length = 0;
  app.room.set('round');
  app.room.me.set('ready', null);
  app.events(['mine', 'a', 'ready']);
  await app.pass();
  expect(ops(app.said)).toEqual([
    [
      ['set', 'round'],
      ['mine', 'ready'],
    ],
  ]);
  expect([app.room.get('round', 'none'), app.room.players[0].get('ready', 'none'), app.room.me.get('ready', 'none')]).toEqual([
    'none',
    'none',
    'none',
  ]);
});

test('when two write the same thing at once, the app says which one stands', async () => {
  const app = await table();
  const seen: unknown[] = [];
  app.room.on('state', (_, value) => seen.push(value));
  app.room.set('ball', 'mine');
  await app.pass();
  // Theirs was already on its way here. Mine got to the app after it, so it is the one that stands.
  app.events(['set', 'ball', 'theirs', 'a']);
  expect(app.room.get('ball')).toBe('theirs');
  app.events(['set', 'ball', 'mine', 'b']);
  expect(app.room.get('ball')).toBe('mine');
  expect(seen).toEqual(['mine', 'theirs', 'mine']);
});

test('what somebody else answers a moment later is not taken for something older', async () => {
  const app = await table();
  app.room.set('turn', 'yours');
  await app.pass(120);
  app.events(['set', 'turn', 'mine again', 'a']);
  expect(app.room.get('turn')).toBe('mine again');
});

test('an older word of mine, said back late, does not undo a newer one', async () => {
  const app = await table();
  const seen: unknown[] = [];
  app.room.on('state', (_, value) => seen.push(value));
  app.room.set('round', 1);
  await app.pass(10);
  app.room.set('round', 2);
  await app.pass(10);
  app.events(['set', 'round', 1, 'b']);
  expect(app.room.get('round')).toBe(2);
  app.events(['set', 'round', 2, 'b']);
  expect(seen).toEqual([1, 2]);
  // Long after, whatever the app says of it is how it is.
  await app.pass(1100);
  app.events(['set', 'round', 1, 'b']);
  expect(app.room.get('round')).toBe(1);
});

test('somebody whose network fell is still there, marked as away, until they are back or gone', async () => {
  const app = await table({ mine: { a: { x: 4 } } });
  const heard: string[] = [];
  for (const event of ['join', 'leave', 'away', 'host'] as const)
    app.room.on(event, (p: Player | null) => heard.push(`${event} ${p?.id} ${p?.away}`));
  const [ana] = app.room.players;
  app.events(['out', 'a', true], ['host', 'b']);
  expect([ana.away, app.room.players.length, ana.get('x', 0), app.room.isHost]).toEqual([true, 3, 4, true]);
  app.events(['in', { id: 'a', name: 'Ana', seat: 0 }], ['host', 'a']);
  expect([ana.away, app.room.players[0] === ana]).toEqual([false, true]);
  app.events(['out', 'a', true], ['out', 'a']);
  expect(app.room.players.map((p) => p.id)).toEqual(['b', 'c']);
  expect(heard).toEqual([
    'away a true',
    'host b false',
    'away a false',
    'host a false',
    'away a true',
    'leave a true',
    'host b false',
  ]);
});

test('after the network fell, only what is different is told', async () => {
  const app = await table({ state: { round: 1, map: 'sea' }, mine: { a: { x: 1 }, c: { x: 5 } } });
  const heard: unknown[] = [];
  for (const event of ['join', 'leave', 'host', 'seat'] as const) app.room.on(event, (p: Player | null) => heard.push([event, p?.id]));
  app.room.on('state', (key, value) => heard.push(['state', key, value]));
  app.room.on('player', (p, key, value) => heard.push(['player', p.id, key, value]));
  app.room.on('back', (how) => heard.push(['back', how]));
  app.room.me.set('x', 3);
  await app.pass();
  heard.length = 0;
  const { me } = app.room;
  app.events(
    [
      'here',
      {
        me: 'b',
        people: [PEOPLE[1], PEOPLE[2], { id: 'd', name: 'Dito', seat: 3 }],
        host: 'b',
        state: { round: 4 },
        mine: { c: { x: 5, y: 1 }, b: { x: 2 } },
        seed: 7,
        clock: 60_000,
      },
    ],
    ['back', { missed: true }],
  );
  expect(heard).toEqual([
    ['leave', 'a'],
    ['host', 'b'],
    ['join', 'd'],
    ['player', 'c', 'y', 1],
    ['state', 'map', undefined],
    ['state', 'round', 4],
    ['back', { missed: true }],
  ]);
  expect(app.room.me).toBe(me);
  // Where I am is known better here.
  expect(me.get('x', 0)).toBe(3);
});

test('whoever watches changes nothing, and is told why', async () => {
  const app = await table({ me: 'w', people: [...PEOPLE, { id: 'w', name: 'Wanda', seat: null }] });
  expect(app.room.me.watching).toBe(true);
  app.room.send(1);
  app.room.set('a', 1);
  app.room.me.set('a', 1);
  app.room.turns().next();
  await app.pass();
  expect(app.said).toEqual([]);
  expect(app.room.get('a')).toBeUndefined();
  expect(app.words.filter((w) => w.includes('watching')).length).toBeGreaterThan(1);
  app.events(['seat', 'w', 3]);
  app.room.set('a', 1);
  await app.pass();
  expect(ops(app.said)).toEqual([[['set', 'a', 1]]]);
});

test('what cannot go to a room is refused in words, and nothing breaks', async () => {
  const app = await table();
  const round: { self?: unknown } = {};
  round.self = round;
  app.room.send(round);
  app.room.send('x'.repeat(20_000));
  app.room.set('fn', () => 1);
  app.room.players[0].get('x');
  (app.room.players[0] as unknown as { set: (k: string, v: unknown) => void }).set('x', 1);
  await app.pass();
  expect(app.said).toEqual([]);
  expect(app.words.length).toBe(4);
  app.room.me.set('x', NaN);
  expect(app.words.at(-1)).toContain('NaN');
  app.events(['slow'], ['slow']);
  expect(app.words.filter((w) => w.includes('60 messages')).length).toBe(1);
  // From another version of the app.
  app.events(['dance', 1, 2], ['set', 'ok', 1, 'a']);
  expect(app.room.get('ok')).toBe(1);
});

test('after the end nothing is heard and nothing goes', async () => {
  const app = await table();
  const heard: unknown[] = [];
  app.room.on('end', (why) => heard.push(why));
  app.room.on('message', () => heard.push('message'));
  app.events(['end', 'lost'], ['msg', 'a', 1]);
  app.events(['msg', 'a', 1], ['end', 'left']);
  app.room.send(1);
  await app.pass();
  expect(heard).toEqual(['lost']);
  expect(ops(app.said)).toEqual([]);
});

test('the clock is the one of the room, and never goes back', async () => {
  const app = await table({ clock: 5000 });
  const first = app.room.time();
  expect(Math.abs(first - 5000)).toBeLessThan(5);
  await app.pass(250);
  expect(app.room.time() - first).toBe(250);
  app.events(['here', { me: 'b', people: PEOPLE, host: 'a', state: {}, mine: {}, seed: 7, clock: 5100 }]);
  expect(app.room.time() - first).toBe(250);
  await app.pass(1000);
  expect(Math.abs(app.room.time() - 6100)).toBeLessThan(5);
  // The host's clock is the right one, and the app says when this one drifted from it.
  app.events(['clock', 9000]);
  expect(Math.abs(app.room.time() - 9000)).toBeLessThan(5);
  app.events(['clock', 8000]);
  expect(Math.abs(app.room.time() - 9000)).toBeLessThan(5);
  // Two halves of a room that lost each other met, and this one moved to the other, whose clock is behind.
  app.events(['here', { me: 'b', people: PEOPLE, host: 'a', state: {}, mine: {}, seed: 8, clock: 2000 }]);
  expect(Math.abs(app.room.time() - 2000)).toBeLessThan(5);
});

test('numbers are the same on every phone, and a name gives its own to whoever comes late', async () => {
  const draw = (seed: number) =>
    table({ seed }).then(({ room }) => ({ room, series: Array.from({ length: 5 }, () => room.random()) }));
  const [one, two, other] = [await draw(7), await draw(7), await draw(8)];
  expect(one.series).toEqual(two.series);
  expect(one.series).not.toEqual(other.series);
  const late = await table({ seed: 7 });
  expect(late.room.random('round 3')).toBe(one.room.random('round 3'));
  expect(late.room.random('round 3')).not.toBe(late.room.random('round 4'));
  // Even: as many in each tenth, with names that differ in one letter too.
  for (const pick of [() => late.room.random(), (i: number) => late.room.random(`card ${i}`)]) {
    const tenths = new Array<number>(10).fill(0);
    for (let i = 0; i < 20_000; i++) tenths[Math.floor(pick(i) * 10)]++;
    for (const n of tenths) expect(Math.abs(n - 2000)).toBeLessThan(200);
  }
});
