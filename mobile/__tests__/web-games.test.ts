import { threadOf } from '../data/creations/thread';
import { expect, test } from 'bun:test';

import { capsOf, gameBridge, joinEvents, OPENS_WITHIN, putInBox, readHeard, restAfter, restsAfterNo, saidByGame, SILENT_FOR } from '../data/web-games/bridge';
import { COVER_CUT, COVER_SHAPE, coverFor, drawnLine, packPlay, readPlay, readWebGames, type WebGame, webPlayOf } from '../data/web-games/model';

const RAW = {
  id: 'papagaio', release: '1.0.0', name: 'Papagaio', about: { pt: 'Fica no vento e sobe', en: 'Stay in the wind' },
  url: '/g/papagaio/0123456789abcdef/', entry: 'index.html', cover: 'cover-{hue}-{scheme}.webp', line: [[500, 700], [600, 500]],
  orientation: 'portrait', players: { min: 1, max: 1 }, permissions: ['storage', 'share'], age_rating: '4+', size: 60000,
};
const API = 'https://api.example';
const [GAME] = readWebGames({ games: [RAW] }, API) as [WebGame];

test('a game of the list has a whole address, on the server or on a host of its own', () => {
  expect(GAME.url).toBe('https://api.example/g/papagaio/0123456789abcdef/');
  expect(GAME.page).toBe('https://api.example/g/papagaio/0123456789abcdef/index.html');
  expect(readWebGames({ games: [{ ...RAW, url: 'https://games.example/g/papagaio/0123456789abcdef/' }] }, API)[0].url).toBe('https://games.example/g/papagaio/0123456789abcdef/');
});

test('what is wrong in the list is left out, and the rest stays', () => {
  const bad = [
    null, 3, {}, { ...RAW, id: '../x' }, { ...RAW, id: 'Papagaio' }, { ...RAW, name: '' }, { ...RAW, url: 'javascript:alert(1)//' }, { ...RAW, url: 'data:text/html,x' },
    { ...RAW, entry: '../../api/x' }, { ...RAW, cover: 'https://evil.example/{hue}{scheme}.webp' }, { ...RAW, about: null },
  ];
  expect(readWebGames({ games: [...bad, RAW] }, API).map((g) => g.id)).toEqual(['papagaio']);
  for (const nothing of [null, undefined, {}, { games: 'x' }, 'x']) expect(readWebGames(nothing, API)).toEqual([]);
  // One with no thread of its own, or with one that cannot be drawn, has the one that its name gives.
  for (const line of [undefined, null, 'x', [[1, 2]]]) expect(readWebGames({ games: [{ ...RAW, line }] }, API)[0].line).toEqual(threadOf('papagaio'));
});

test('the cover is the one closest to the theme', () => {
  const name = (main: string, dark = false) => coverFor(GAME, main, dark).split('/').pop();
  expect(name('#5B3DF5')).toBe('cover-0-light.webp');
  expect(name('#9680FF', true)).toBe('cover-0-dark.webp');
  // Black, white and greys have a cover without colour.
  for (const grey of ['#171717', '#FAFAFA', '#888888', 'nonsense']) expect(name(grey)).toBe('cover-n-light.webp');
  // Every theme of the app falls on one of the twelve, and neighbours do not all share one.
  const all = ['#F97366', '#65A30D', '#0D9488', '#E879F9', '#0A84FF', '#E2622B', '#E86FA0'].map((c) => Number(/cover-(\d+)-/.exec(name(c)!)?.[1]));
  for (const k of all) expect(k).toBeWithin(0, 12);
  expect(new Set(all).size).toBeGreaterThan(5);
});

test('a line lands on a piece of the cover where it was over the whole', () => {
  const h = 200 / COVER_SHAPE;
  const top = h * COVER_CUT;
  const { d, end, length } = drawnLine([[500, 700], [500, 500]], 200, h, top);
  expect(end).toEqual({ x: 100, y: 0.5 * h - top });
  expect(length).toBeCloseTo(0.2 * h, 0);
  expect(d.startsWith('M100 ')).toBe(true);
});

test('a play comes out of a message as it went in', () => {
  const card = { title: 'Três toques', text: '3 rolhas', line: [[500, 700], [300, 400]], data: { v: 1, play: 14 } };
  const play = packPlay('trumuno', card)!;
  expect(play).toEqual({ id: 'trumuno', title: 'Três toques', text: '3 rolhas', line: [[500, 700], [300, 400]], data: { v: 1, play: 14 } });
  expect(readPlay(JSON.parse(JSON.stringify(play)))).toEqual(play);
  // An invitation is only the name of the game.
  expect(readPlay({ id: 'trumuno' })).toEqual({ id: 'trumuno' });
});

test('a play in a message is somebody else’s word', () => {
  for (const bad of [null, 'trumuno', {}, { id: 7 }, { id: '../../x' }, { id: 'x'.repeat(80) }]) expect(readPlay(bad)).toBeNull();
  const got = readPlay({ id: 'trumuno', title: 'a\nb\u202e'.padEnd(500, 'x'), text: 9, line: [[-50, 4000], [NaN, 3], [500, 500]], data: 'x'.repeat(9000), more: 1 })!;
  expect(got.title!.length).toBeLessThanOrEqual(40);
  expect(got.title).not.toMatch(/[\n\u202e]/);
  expect(got.text).toBeUndefined();
  // A line with something that is no number is no line.
  expect(got.line).toBeUndefined();
  expect(got.data).toBeUndefined();
  expect('more' in got).toBe(false);
  expect(readPlay({ id: 'trumuno', line: [[-50, 4000], [500, 500]] })!.line).toEqual([[0, 1000], [500, 500]]);
  expect(readPlay({ id: 'trumuno', line: Array(65).fill([1, 1]) })!.line).toBeUndefined();
  // Too much to send is refused where it is made, and not cut in the middle.
  expect(packPlay('trumuno', { title: 'x', text: 'y', data: 'x'.repeat(9000) })).toBeNull();
  expect(packPlay('trumuno', null)).toBeNull();
});

test('a game is only heard when it says something known', () => {
  expect(readHeard({ zwo: 'here', v: 1 })).toEqual({ type: 'here' });
  for (const type of ['painted', 'alive']) expect(readHeard({ type })).toEqual({ type } as never);
  expect(readHeard({ type: 'haptic', kind: 'win' })).toEqual({ type: 'haptic', kind: 'win' });
  expect(readHeard({ type: 'store', key: 'best', value: 3 })).toEqual({ type: 'store', key: 'best', value: 3 });
  expect(readHeard({ type: 'share', id: 4, card: { title: 'a', text: 'b' } })).toEqual({ type: 'share', id: 4, card: { title: 'a', text: 'b' } });
  for (const bad of [
    null, 'alive', 5, [], { type: 'contacts' }, { type: 'haptic', kind: 'long' }, { type: 'store', key: '__proto__', value: 1 }, { type: 'store', key: 'a b', value: 1 },
    { type: 'store', key: 'x'.repeat(41), value: 1 }, { type: 'store', key: 4, value: 1 }, { type: 'share', card: {} }, { type: 'share', id: 'x', card: {} }, { zwo: 'here', v: 9 },
  ]) expect(readHeard(bad)).toBeNull();
});

test('what a game asks for is one of a few things, and each is read whole', () => {
  const ask = (what: unknown, more: object = {}) => readHeard({ type: 'ask', id: 7, what, ...more });
  for (const what of ['player', 'join', 'leave', 'invite']) expect(ask(what)).toEqual({ type: 'ask', id: 7, what } as never);
  // The same as when it was the only thing to ask.
  expect(ask('share', { card: { title: 'a', text: 'b' } })).toEqual({ type: 'share', id: 7, card: { title: 'a', text: 'b' } });
  expect(ask('score', { score: 12.5, board: 'duels' })).toEqual({ type: 'ask', id: 7, what: 'score', score: 12.5, board: 'duels' });
  expect(ask('scores')).toEqual({ type: 'ask', id: 7, what: 'scores', scope: 'chat', limit: 20 });
  expect(ask('scores', { scope: 'all', limit: 5000 })).toEqual({ type: 'ask', id: 7, what: 'scores', scope: 'all', limit: 100 });
  // It is answered that this cannot be done, and not left waiting.
  for (const bad of [ask('contacts'), ask(undefined), ask('score'), ask('score', { score: '9' }), ask('score', { score: Infinity }), ask('score', { score: 1, board: '../x' }), ask('scores', { board: 4 })])
    expect(bad).toEqual({ type: 'ask', id: 7, what: null });
  // With no number there is nobody to answer.
  expect(readHeard({ type: 'ask', what: 'player' })).toBeNull();
  expect(readHeard({ type: 'room', do: [['msg', 1]] })).toEqual({ type: 'room', do: [['msg', 1]] });
  expect(readHeard({ type: 'room', do: 'x' })).toBeNull();
  expect(readHeard({ type: 'progress', done: 7 })).toEqual({ type: 'progress', done: 1 });
  expect(readHeard({ type: 'exit' })).toEqual({ type: 'exit' });
});

test('a game can ask for what is in its manifest, as far as it works here', () => {
  const all = ['profile.basic', 'share', 'rooms', 'leaderboard'];
  const here = { send: true, rooms: true };
  expect(capsOf({ asks: all, seats: 2, boards: [{}] }, here)).toEqual(['player', 'share', 'join', 'leave', 'invite', 'score', 'scores']);
  expect(capsOf({ asks: [], seats: 2, boards: [{}] }, here)).toEqual([]);
  expect(capsOf({ asks: all, seats: 1, boards: [] }, here)).toEqual(['player', 'share']);
  expect(capsOf({ asks: all, seats: 2, boards: [{}] }, { send: false, rooms: false })).toEqual(['player', 'score', 'scores']);
});

test('what a game says in a room is counted apart, and what is not heard is told', () => {
  let now = 0;
  let dropped = 0;
  const heard: string[] = [];
  const line = gameBridge((m) => heard.push(m.type), () => now, { onDropped: () => dropped++ });
  const move = said({ type: 'room', do: [['mine', 'x', 1]] });
  // A minute of a game that says where it is in every frame, and that it is alive, and touches the phone.
  for (let i = 0; i < 3600; i++) {
    now += 1000 / 60;
    line.hear(move);
    if (i % 60 === 0) line.hear(said({ type: 'alive' }));
    if (i % 3 === 0) line.hear(said({ type: 'haptic', kind: 'light' }));
  }
  expect([heard.length, dropped]).toEqual([3600 + 60 + 1200, 0]);
  // One that shouts there is still heard when it asks for something else.
  heard.length = 0;
  for (let i = 0; i < 2000; i++) line.hear(move);
  expect(heard.length).toBeLessThanOrEqual(241);
  expect(dropped).toBeGreaterThan(1700);
  line.hear(said({ type: 'alive' }));
  expect(heard.at(-1)).toBe('alive');
  // What makes no sense in a room was not done either.
  dropped = 0;
  now += 60_000;
  line.hear('{"type":"room","do":5}');
  expect(dropped).toBe(1);
});

test('of what happened in a frame, a value goes once, and in its place', () => {
  expect(joinEvents([['set', 'a', 1, 'x'], ['set', 'b', 1, 'x'], ['set', 'a', 2, 'x'], ['mine', 'x', 'a', 1], ['mine', 'y', 'a', 1], ['mine', 'x', 'a', 2]])).toEqual([
    ['set', 'b', 1, 'x'], ['set', 'a', 2, 'x'], ['mine', 'y', 'a', 1], ['mine', 'x', 'a', 2],
  ]);
  // Somebody spoke between the two: what they said may be about the first.
  const told = [['set', 'a', 1, 'x'], ['msg', 'x', 'look'], ['set', 'a', 2, 'x']] as Parameters<typeof joinEvents>[0];
  expect(joinEvents(told)).toEqual([...told]);
});

test('a game that says how much it has loaded is waited for, and not for ever', () => {
  let now = 0;
  const line = gameBridge(() => {}, () => now);
  for (let i = 1; i <= 8; i++) {
    now += OPENS_WITHIN - 1000;
    expect(line.trouble()).toBeNull();
    line.hear(said({ type: 'progress', done: i / 10 }));
  }
  // The same number again is no news.
  now += OPENS_WITHIN - 1000;
  line.hear(said({ type: 'progress', done: 0.8 }));
  now += 2000;
  expect(line.trouble()).toBe('late');
  line.open();
  for (let i = 1; i <= 100; i++) {
    now += OPENS_WITHIN - 1000;
    line.hear(said({ type: 'progress', done: i / 100 }));
  }
  expect(line.trouble()).toBe('late');
});

test('in a web view only the page of the game has a voice', () => {
  // An iPhone gives the address of the page that spoke.
  expect(saidByGame(GAME.page, GAME, false)).toBe(true);
  expect(saidByGame(`${GAME.page}#x`, GAME, false)).toBe(true);
  // Android gives its origin, and a closed page has none. An old one gives the address too.
  expect(saidByGame('null', GAME, true)).toBe(true);
  expect(saidByGame(GAME.page, GAME, true)).toBe(true);
  for (const android of [true, false])
    for (const from of ['https://evil.example', 'https://evil.example/g/papagaio/0123456789abcdef/', 'https://api.example', 'https://api.example/g/trumuno/0123456789abcdef/', '', 'about:blank', undefined as never])
      expect(saidByGame(from, GAME, android)).toBe(false);
  expect(saidByGame('null', GAME, false)).toBe(false);
});

/** As it comes from the page of a game. */
const said = (m: unknown) => JSON.stringify(m);

test('what a game says is measured before it is read', () => {
  const heard: string[] = [];
  const line = gameBridge((m) => heard.push(m.type), () => 0);
  line.hear(said({ type: 'store', key: 'big', value: 'x'.repeat(70_000) }));
  expect(heard).toEqual(['store']);
  line.hear(said({ type: 'store', key: 'big', value: 'x'.repeat(200_000) }));
  // Only text can be measured, and what is no JSON says nothing.
  line.hear({ type: 'alive' });
  for (const bad of ['', '{', 'alive', '[]', 'null']) line.hear(bad);
  expect(heard).toEqual(['store']);
  line.hear(said({ type: 'alive' }));
  expect(heard).toEqual(['store', 'alive']);
  // Past what it may say, it is not even read.
  let read = 0;
  const parse = JSON.parse;
  JSON.parse = (...given: Parameters<typeof parse>) => (read++, parse(...given));
  for (let i = 0; i < 5000; i++) line.hear(said({ type: 'alive' }));
  JSON.parse = parse;
  expect(read).toBeLessThanOrEqual(120);
});

test('a refused game waits longer each time before it can ask again', () => {
  expect([1, 2, 3, 4].map(restAfter)).toEqual([1500, 3000, 6000, 12_000]);
  expect(restAfter(40)).toBe(60_000);
  let t = 0;
  const rest = restsAfterNo(() => t);
  const after = (ms: number) => ((t += ms), rest.mayAsk());
  rest.heard(false);
  expect([after(1400), after(100)]).toEqual([false, true]);
  rest.heard(false);
  expect([after(2900), after(100)]).toEqual([false, true]);
  // One that left it alone for minutes begins again, and a yes forgets all of them.
  t += 130_000;
  rest.heard(false);
  expect(after(1500)).toBe(true);
  rest.heard(false);
  rest.heard(true);
  expect(rest.mayAsk()).toBe(true);
});

test('a game that shouts is not heard any more, and one that speaks is', () => {
  let now = 0;
  const heard: string[] = [];
  const line = gameBridge((m) => heard.push(m.type), () => now);
  for (let i = 0; i < 10_000; i++) line.hear(said({ type: 'haptic', kind: 'light' }));
  expect(heard.length).toBeLessThanOrEqual(120);
  // Ten seconds at twenty a second.
  heard.length = 0;
  for (let i = 0; i < 200; i++) {
    now += 50;
    line.hear(said({ type: 'haptic', kind: 'light' }));
  }
  expect(heard.length).toBe(200);
});

test('a page of the house may be given more time to be silent', () => {
  let now = 0;
  const line = gameBridge(() => {}, () => now, { silent: 20_000 });
  line.hear(said({ type: 'painted' }));
  now += SILENT_FOR * 2;
  expect(line.trouble()).toBeNull();
  now += 20_000;
  expect(line.trouble()).toBe('stuck');
});

test('the silence of a game counts from the last word, and not while it is paused', () => {
  let now = 0;
  const line = gameBridge(() => {}, () => now);
  line.hear(said({ type: 'painted' }));
  now += SILENT_FOR - 1;
  expect(line.trouble()).toBeNull();
  now += 2;
  expect(line.trouble()).toBe('stuck');
  line.hear(said({ type: 'alive' }));
  expect(line.trouble()).toBeNull();
  line.pause(true);
  now += SILENT_FOR * 10;
  expect(line.trouble()).toBeNull();
  // Back from the pause it has all its time again.
  line.pause(false);
  now += SILENT_FOR - 1;
  expect(line.trouble()).toBeNull();
  now += 2;
  expect(line.trouble()).toBe('stuck');
});

test('a game has its time to open, and nothing counts while nobody looks', () => {
  let now = 5000;
  const line = gameBridge(() => {}, () => now);
  now += OPENS_WITHIN - 1000;
  // The phone rings, and the app is away for longer than any game takes.
  line.pause(true);
  line.pause(true);
  now += OPENS_WITHIN * 3;
  expect(line.trouble()).toBeNull();
  line.pause(false);
  now += 999;
  expect(line.trouble()).toBeNull();
  now += 2;
  expect(line.trouble()).toBe('late');
  // It was only slow.
  line.hear(said({ type: 'painted' }));
  expect(line.trouble()).toBeNull();
  // Opened anew it begins again, whatever the one before had said.
  now += SILENT_FOR * 4;
  line.open();
  expect(line.trouble()).toBeNull();
  now += OPENS_WITHIN + 1;
  expect(line.trouble()).toBe('late');
});

test('what a game keeps has an end', () => {
  const box = putInBox({}, 'best', 12)!;
  expect(box).toEqual({ best: 12 });
  expect(putInBox(box, 'best', undefined)).toEqual({});
  expect(putInBox(box, 'big', 'x'.repeat(70_000))).toBeNull();
  let full: Record<string, unknown> | null = {};
  for (let i = 0; i < 64; i++) full = putInBox(full!, `k${i}`, i);
  expect(putInBox(full!, 'one-more', 1)).toBeNull();
  expect(putInBox(full!, 'k3', 9)!.k3).toBe(9);
  const loop: Record<string, unknown> = {};
  loop.me = loop;
  expect(putInBox({}, 'loop', loop)).toBeNull();
});

test('of all the messages in a chat, only one that brings a play is a web game', () => {
  const play = { id: 'trumuno', title: 'O pneu', text: '3 rolhas' };
  const words = { name: 'Trumuno', tagline: '', color: '#000', icon: 'x' };
  expect(webPlayOf({ kind: 'game', game: 'web', web: play, ...words })).toEqual(play);
  // Anything at all may be written in a message by an app that is not this one.
  expect(webPlayOf({ kind: 'game', game: 'web', ...words })).toBeNull();
  expect(webPlayOf({ kind: 'game', game: 'web', web: 'trumuno' as never, ...words })).toBeNull();
  expect(webPlayOf({ kind: 'game', game: 'bowling', web: play, ...words })).toBeNull();
  expect(webPlayOf({ kind: 'nudge' } as never)).toBeNull();
  expect(webPlayOf(undefined)).toBeNull();
});
