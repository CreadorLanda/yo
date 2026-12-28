import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';

import type { MakaCard, PlayTable } from '../data/api/play';
import {
  accessKey,
  bankOf,
  clockText,
  doorKey,
  faceGrid,
  facesOf,
  firstName,
  GAME_IDS,
  GAME_PLAYERS,
  gameNameKey,
  gameWord,
  gonePieces,
  handLayout,
  knownGames,
  MAKA,
  newerTable,
  readGameId,
  RELEASED,
  seatsOf,
  sharing,
  sortHand,
  stillPlaying,
  trackPieces,
  tilesAt,
  turnLeft,
} from '../data/play-model';
import { buildPlayCaption, parseStoryCaption } from '../data/story-composition';

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const table = (over: Partial<PlayTable>) => ({ id: 't1', version: 1, people: [], ...over }) as unknown as PlayTable;
const person = (user_id: string, seat: number) => ({ user_id, seat, name: user_id, username: user_id });

describe('which game', () => {
  test('the ids are the ones the server stores, and the four that every app has are among them', () => {
    expect([...GAME_IDS]).toEqual(['uno', 'burro', 'sueca', 'ludo', 'irrites', 'life', 'chess', 'checkers', 'connect4']);
    expect([...RELEASED]).toEqual(['uno', 'chess', 'checkers', 'connect4']);
  });

  test('an old card opens as Maka, and a game yet to come breaks nothing', () => {
    expect(['uno', 'chess'].map(readGameId)).toEqual([MAKA, 'chess']);
    expect(['poker', '', null, 7, { game: 'chess' }].map(readGameId)).toEqual([null, null, null, null, null]);
    expect(knownGames([{ game: 'poker' }, { game: MAKA }])).toEqual([{ game: MAKA }]);
    expect(gameNameKey('uno')).toBe('play.game_maka');
    expect(gameNameKey('poker')).toBe('play.title');
  });

  test('the app and the server count the same people', () => {
    const dir = new URL('../../server/internal/modules/play/engine/', import.meta.url);
    const seats: Record<string, number[]> = {};
    for (const file of readdirSync(dir)) {
      const m = /func \((\w+)Rules\) Seats\(\) \(int, int\) \{ return (\d+), (\d+) \}/.exec(readFileSync(new URL(file, dir), 'utf8'));
      if (m) seats[m[1]] = [Number(m[2]), Number(m[3])];
    }
    expect(Object.keys(seats).sort()).toEqual(GAME_IDS.map(gameWord).sort());
    for (const id of GAME_IDS) expect(seats[gameWord(id)]).toEqual([GAME_PLAYERS[id].min, GAME_PLAYERS[id].max]);
  });
});

describe('a table on screen', () => {
  test('an older copy never undoes a move, a different table always shows', () => {
    const now = table({ version: 5 });
    expect(newerTable(now, table({ version: 4 }))).toBe(now);
    expect(newerTable(now, table({ version: 6 })).version).toBe(6);
    expect(newerTable(now, table({ id: 't2', version: 1 })).id).toBe('t2');
  });

  test('faces go round the table from my left, and I am last', () => {
    const people = [person('a', 0), person('me', 1), person('b', 2), person('c', 3)];
    expect(facesOf(table({ people } as never), 'me').map((p) => p.user_id)).toEqual(['b', 'c', 'a', 'me']);
  });

  test('a short name falls back to the username', () => {
    expect(firstName({ name: 'Ana Lopes', username: 'ana' })).toBe('Ana');
    expect(firstName({ name: '  ', username: 'ana' })).toBe('ana');
    expect(firstName(undefined)).toBe('');
  });
});

describe('the clocks', () => {
  const start = Date.parse('2026-01-01T00:00:00Z');
  const match = {
    turn: 'a',
    turn_started_at: '2026-01-01T00:00:00Z',
    turn_deadline: '2026-01-01T00:00:20Z',
    view: { players: ['a', 'b'], bank_ms: [20000, 90000] },
  } as never;

  test('the turn drains, allows for a wrong phone clock, and stops at zero', () => {
    expect(turnLeft(match, start + 5000, 0)).toEqual({ ms: 15000, part: 0.75 });
    expect(turnLeft(match, start, 5000)?.ms).toBe(15000);
    expect(turnLeft(match, start + 60000, 0)).toEqual({ ms: 0, part: 0 });
  });

  test('only the side to move loses time', () => {
    expect(bankOf(match, 0, start + 5000, 0)).toBe(15000);
    expect(bankOf(match, 1, start + 5000, 0)).toBe(90000);
    expect(clockText(61000)).toBe('1:01');
  });
});

describe('cards and faces in the space there is', () => {
  test('a hand is held by colour, then value, wild cards last', () => {
    const card = (id: number, color: string, value: string) => ({ id, color, value }) as unknown as MakaCard;
    const hand = [card(1, '', '+4'), card(2, 'b', '3'), card(3, 'r', 'skip'), card(4, 'r', '2')];
    expect(sortHand(hand).map((c) => c.id)).toEqual([4, 3, 2, 1]);
  });

  test('a hand overlaps to fit, and scrolls before the corners are covered', () => {
    expect(handLayout(7, 360, 80).scrolls).toBe(false);
    const many = handLayout(25, 360, 80);
    expect(many.scrolls).toBe(true);
    expect(many.step).toBeGreaterThan(80 * 0.4);
  });

  test('faces never spill out of their row', () => {
    for (let n = 1; n <= 6; n += 1) {
      const g = faceGrid(n, 360, 500, 8);
      const rows = Math.ceil(n / g.columns);
      expect(g.w * g.columns + 8 * (g.columns - 1)).toBeLessThanOrEqual(360.01);
      expect(g.h * rows + 8 * (rows - 1)).toBeLessThanOrEqual(500.01);
    }
  });
});

describe('a chess piece keeps its name when it moves', () => {
  const put = (pieces: Record<number, string>) =>
    Array.from({ length: 64 }, (_, i) => pieces[i] ?? '.').join('');

  test('a plain move and a capture', () => {
    const before = trackPieces([], put({ 0: 'r', 8: 'P', 16: 'p' }), []);
    const pawn = before.find((p) => p.sq === 8)?.key;
    const after = trackPieces(before, put({ 0: 'r', 16: 'P' }), [8, 16]);
    expect(after.find((p) => p.sq === 16)?.key).toBe(pawn);
    expect(after).toHaveLength(2);
  });

  test('castling moves two, and a pawn that promotes is the same piece', () => {
    const before = trackPieces([], put({ 60: 'K', 63: 'R', 8: 'P' }), []);
    const key = (list: typeof before, sq: number) => list.find((p) => p.sq === sq)?.key;
    const castled = trackPieces(before, put({ 62: 'K', 61: 'R', 8: 'P' }), [60, 62]);
    expect(key(castled, 62)).toBe(key(before, 60));
    expect(key(castled, 61)).toBe(key(before, 63));
    const promoted = trackPieces(castled, put({ 62: 'K', 61: 'R', 0: 'Q' }), [8, 0]);
    expect(key(promoted, 0)).toBe(key(before, 8));
  });

  test('names are never shared', () => {
    const list = trackPieces([], put({ 1: 'n', 2: 'n', 3: 'n' }), []);
    expect(new Set(list.map((p) => p.key)).size).toBe(3);
  });
});

test('a table shared on a story comes back as the same table', () => {
  const story = parseStoryCaption('text', buildPlayCaption(' Quem joga? ', 'abc', MAKA));
  expect(story.displayCaption).toBe('Quem joga?');
  expect(story.stickers?.[0]).toMatchObject({ type: 'play', tableId: 'abc', game: MAKA });
});

/**
 * Wiring that only breaks on a phone, so it is checked against the source.
 */
describe('on a phone', () => {
  test('the browser pieces are there before livekit-client loads', () => {
    const src = read('../data/play-media.ts');
    const audio = src.indexOf("from '@/data/play-audio'");
    expect(audio).toBeGreaterThan(-1);
    expect(audio).toBeLessThan(src.indexOf("from 'livekit-client'"));
    expect(read('../data/play-audio.ts')).toContain('@livekit/react-native');
  });

  test("the system's banner does not cover the app's own", () => {
    const src = read('../data/push.ts');
    expect(src).toMatch(/const quiet = .*type\?\.startsWith\('play\.'\)/);
    expect(src).toContain("if (quiet && AppState.currentState === 'active')");
  });
});

test("a chat's table says it is only for that chat", () => {
  expect(accessKey({ access: 'friends', from_chat: true })).toBe('play.only_chat');
  expect(accessKey({ access: 'friends' })).toBe('play.access_friends');
  expect(accessKey({ access: 'ask', from_chat: true })).toBe('play.access_ask');
});

test('who is left out of it is told so, and not that they need to be friends', () => {
  expect(doorKey({ can: 'friends_only', from_chat: true })).toBe('play.chat_only');
  expect(doorKey({ can: 'friends_only' })).toBe('play.friends_only');
  expect(doorKey({ can: 'join', from_chat: true })).toBe('play.join');
  expect(doorKey({ can: 'pending' })).toBe('play.asked');
});

test('the seats of a game are its players: who watches from the table takes none', () => {
  const people = ['a', 'b', 'c', 'd', 'e', 'f'];
  expect(seatsOf(MAKA, people)).toEqual(['a', 'b', 'c', 'd']);
  expect(seatsOf(MAKA, ['a'])).toEqual(['a', null, null, null]);
  expect(seatsOf('chess', people)).toEqual(['a', 'b']);
  expect(seatsOf('connect4', [])).toEqual([null, null]);
});

test("sharing a chat's table opens its door to whoever will see it, contacts too", () => {
  const chat = { access: 'friends', from_chat: true } as const;
  // Friends are of a table of mine, but not of one that belongs to a chat.
  expect(sharing(chat, true, 'contacts')).toBe('opens');
  expect(sharing(chat, true, 'public')).toBe('opens');
  expect(sharing({ access: 'friends', from_chat: false }, true, 'contacts')).toBe('as_is');
  expect(sharing({ access: 'friends', from_chat: false }, true, 'public')).toBe('opens');
  for (const access of ['ask', 'open'] as const) expect(sharing({ access, from_chat: true }, true, 'public')).toBe('as_is');
});

test('whoever cannot open its door does not share an invitation nobody can use', () => {
  expect(sharing({ access: 'friends', from_chat: true }, false, 'contacts')).toBe('no');
  expect(sharing({ access: 'friends', from_chat: true }, false, 'public')).toBe('no');
  expect(sharing({ access: 'ask', from_chat: true }, false, 'contacts')).toBe('as_is');
  expect(sharing({ access: 'friends', from_chat: false }, false, 'contacts')).toBe('as_is');
});

test('the invitations follow that rule, and say what will happen', async () => {
  const src = await Bun.file('components/play/table-sheets.tsx').text();
  expect(src).toContain("sharing(table, host, visibility) === 'opens'");
  expect(src).toContain('play.share_chat_note');
});

test('leaving costs nothing to whoever is already out, or only watches', () => {
  const at = (seat: object, status = 'playing') =>
    table({ status, max_players: 6, match: { view: { seats: [{ user_id: 'a', cards: 2, place: 0, gone: false }, { user_id: 'b', cards: 2, place: 0, gone: false, ...seat }] } } } as unknown as Partial<PlayTable>);
  expect(stillPlaying(at({}), 'b')).toBe(true);
  expect(stillPlaying(at({ place: 1 }), 'b')).toBe(false);
  expect(stillPlaying(at({ gone: true }), 'b')).toBe(false);
  expect(stillPlaying(at({}), 'z')).toBe(false);
  expect(stillPlaying(at({}, 'finished'), 'b')).toBe(false);
});

describe('what leaves a board', () => {
  test('the one that was taken, where it was; not the one that moved', () => {
    const before = trackPieces([], 'P.p.', []);
    const after = trackPieces(before, '..P.', [0, 2]);
    expect(gonePieces(before, after)).toEqual([{ key: 'p2', piece: 'p', sq: 2 }]);
    expect(gonePieces(after, trackPieces(after, '..Q.', [2, 2]))).toEqual([]);
  });
});

test('a turn that began after the clock was last read has no more than all of its time', () => {
  const match = { over: false, turn_started_at: '2026-12-24T12:00:01.000Z', turn_deadline: '2026-12-24T12:10:01.000Z' } as never;
  expect(turnLeft(match, Date.parse('2026-12-24T12:00:00.600Z'), 0)).toEqual({ ms: 600_000, part: 1 });
});

test('where each face is, for a card to fly there', () => {
  const [a, b] = tilesAt(2, { columns: 2, w: 100, h: 80 }, { w: 208, h: 80 }, 8);
  expect([a, b]).toEqual([{ x: 0, y: 0, w: 100, h: 80 }, { x: 108, y: 0, w: 100, h: 80 }]);
  // The last row is in the middle, and so are all of them together.
  const three = tilesAt(3, { columns: 2, w: 100, h: 80 }, { w: 208, h: 268 }, 8);
  expect(three[2]).toEqual({ x: 54, y: 138, w: 100, h: 80 });
  expect(three[0].y).toBe(50);
});
