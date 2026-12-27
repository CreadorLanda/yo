import { describe, expect, test } from 'bun:test';

import type { CheckersView, ChessView, Connect4View, LudoView, MakaView, PlayMatch, PlayTable } from '../data/api/play';
import { foresee, plyOf } from '../data/play-ahead';
import { MAKA, playersOf } from '../data/play-model';

/** The table as it will be once my move gets there, so that nobody waits for the network to see it. */
const NOW = Date.UTC(2026, 11, 24, 12);
const iso = (ms: number) => new Date(NOW + ms).toISOString();
const sq = (name: string) => 'abcdefgh'.indexOf(name[0]) + (8 - Number(name[1])) * 8;
const at = (board: string, name: string) => board[sq(name)];
const put = (pieces: Record<string, string>) => {
  const b = Array<string>(64).fill('.');
  for (const [name, p] of Object.entries(pieces)) b[sq(name)] = p;
  return b.join('');
};
const tableOf = (game: string, view: object, over: Partial<PlayMatch> = {}) =>
  ({ id: 't', version: 5, game, status: 'playing', people: [], match: { view, turn: 'me', over: false, turn_started_at: iso(-4000), turn_deadline: iso(56_000), ...over } }) as unknown as PlayTable;
const duel = { players: ['me', 'you'], bank_ms: [60_000, 90_000], side: 0, draw_by: -1, plies: 10 };
const chess = (pieces: Record<string, string>, legal: Record<string, string[]>, more: Partial<ChessView> = {}) =>
  tableOf('chess', {
    ...duel, board: put(pieces), last: [], check: false, moves: [], taken: '',
    legal: Object.fromEntries(Object.entries(legal).map(([f, to]) => [String(sq(f)), to.map(sq)])),
    ...more,
  });
const move = (from: string, to: string, promo?: string) => ({ type: 'move', from: sq(from), to: sq(to), ...(promo ? { promo } : {}) });
const seen = <T,>(t: PlayTable | null) => t!.match!.view as T;

describe('chess', () => {
  const table = chess({ e2: 'P', e8: 'k', e1: 'K' }, { e2: ['e3', 'e4'] }, { check: true, draw_by: 1 });

  test('the piece is there, it is the other’s turn, and nothing more can be moved', () => {
    const next = foresee(table, 'me', move('e2', 'e4'), NOW)!;
    const v = seen<ChessView>(next);
    expect([at(v.board, 'e2'), at(v.board, 'e4')]).toEqual(['.', 'P']);
    expect(v).toMatchObject({ last: [sq('e2'), sq('e4')], plies: 11, legal: {}, check: false, draw_by: -1 });
    expect(next.match!.turn).toBe('you');
    expect(plyOf(next)).toBe(11);
  });

  test('my clock stops where it was and the other’s starts', () => {
    const next = foresee(table, 'me', move('e2', 'e4'), NOW)!;
    expect(seen<ChessView>(next).bank_ms).toEqual([56_000, 90_000]);
    expect(next.match).toMatchObject({ turn_started_at: iso(0), turn_deadline: iso(90_000) });
  });

  test('what is taken goes to the side, also in passing', () => {
    const plain = foresee(chess({ e4: 'P', d5: 'p' }, { e4: ['d5'] }, { taken: 'n' }), 'me', move('e4', 'd5'), NOW);
    expect(seen<ChessView>(plain).taken).toBe('np');
    const passing = seen<ChessView>(foresee(chess({ e5: 'P', d5: 'p' }, { e5: ['d6'] }), 'me', move('e5', 'd6'), NOW));
    expect([at(passing.board, 'd6'), at(passing.board, 'd5'), passing.taken]).toEqual(['P', '.', 'p']);
  });

  test('the rook goes with the king, on both sides', () => {
    const v = (to: string) => seen<ChessView>(foresee(chess({ e1: 'K', a1: 'R', h1: 'R' }, { e1: ['g1', 'c1'] }), 'me', move('e1', to), NOW)).board;
    expect(['e1', 'f1', 'g1', 'h1'].map((n) => at(v('g1'), n)).join('')).toBe('.RK.');
    expect(['a1', 'b1', 'c1', 'd1', 'e1'].map((n) => at(v('c1'), n)).join('')).toBe('..KR.');
  });

  test('a pawn becomes what was chosen, in its own colour', () => {
    const white = foresee(chess({ a7: 'P' }, { a7: ['a8'] }), 'me', move('a7', 'a8', 'n'), NOW);
    expect(at(seen<ChessView>(white).board, 'a8')).toBe('N');
    const black = foresee(chess({ a2: 'p' }, { a2: ['a1'] }, { side: 1, players: ['you', 'me'] }), 'me', move('a2', 'a1', 'q'), NOW);
    expect(at(seen<ChessView>(black).board, 'a1')).toBe('q');
  });

  test('what is not a move of mine now is left to the server', () => {
    expect(foresee(table, 'me', move('e2', 'e5'), NOW)).toBeNull();
    expect(foresee(table, 'me', { type: 'draw_offer' }, NOW)).toBeNull();
    expect(foresee({ ...table, match: { ...table.match!, turn: 'you' } }, 'me', move('e2', 'e4'), NOW)).toBeNull();
    expect(foresee({ ...table, match: { ...table.match!, over: true } }, 'me', move('e2', 'e4'), NOW)).toBeNull();
  });
});

describe('damas', () => {
  const damas = (pieces: Record<string, string>, legal: CheckersView['legal']) => tableOf('checkers', { ...duel, board: put(pieces), last_path: [], last_taken: [], legal });

  test('it goes over the ones it takes and is crowned only where it stops', () => {
    const path = ['c5', 'e7', 'g5'].map(sq);
    const v = seen<CheckersView>(foresee(damas({ c5: 'w', d6: 'b', f6: 'b' }, [{ path, taken: ['d6', 'f6'].map(sq) }]), 'me', { type: 'move', path }, NOW));
    expect(['c5', 'd6', 'f6', 'g5'].map((n) => at(v.board, n)).join('')).toBe('...w');
    expect(v).toMatchObject({ last_path: path, last_taken: ['d6', 'f6'].map(sq), legal: [], plies: 11 });
    const end = ['b7', 'a8'].map(sq);
    expect(at(seen<CheckersView>(foresee(damas({ b7: 'w' }, [{ path: end }]), 'me', { type: 'move', path: end }, NOW)).board, 'a8')).toBe('W');
  });
});

describe('4 in a row', () => {
  const rack = (board: string, legal: number[]) => tableOf('connect4', { ...duel, bank_ms: [0, 0], board, last: -1, legal });
  const empty = '.'.repeat(42);

  test('the button falls to the lowest hole there is', () => {
    const first = seen<Connect4View>(foresee(rack(empty, [3]), 'me', { type: 'drop', col: 3 }, NOW));
    expect([first.last, first.board[38], first.legal, first.plies]).toEqual([38, '0', [], 11]);
    const second = seen<Connect4View>(foresee(rack(first.board, [3]), 'me', { type: 'drop', col: 3 }, NOW));
    expect(second.last).toBe(31);
    expect(foresee(rack(empty, [2]), 'me', { type: 'drop', col: 3 }, NOW)).toBeNull();
  });
});

describe('Maka', () => {
  const card = (id: number, value: string, color?: string) => ({ id, value, ...(color ? { color } : {}) });
  const maka = (hand: object[], more: Partial<MakaView> = {}, who = ['me', 'ana', 'rui']) =>
    tableOf(MAKA, {
      seats: who.map((user_id) => ({ user_id, cards: user_id === 'me' ? hand.length : 5, called: false })),
      hand, playable: hand.map((c) => (c as { id: number }).id), can_draw: true, can_pass: false, can_call: false, exposed: 'ana',
      top: card(1, '5', 'r'), color: 'r', dir: 1, deck_size: 40, event: { seq: 20, kind: 'draw', by: 'rui' }, ...more,
    });
  const play = (hand: object[], id: number, more?: Partial<MakaView>, who?: string[], color?: string) =>
    foresee(maka(hand, more, who), 'me', { type: 'play', card: id, ...(color ? { color } : {}) }, NOW)!;
  const rest = [card(8, '1', 'g'), card(9, '2', 'g')];

  test('the card is on the pile and out of the hand, and the next one is up', () => {
    const next = play([card(7, '9', 'r'), ...rest], 7);
    const v = seen<MakaView>(next);
    expect(v.hand.map((c) => c.id)).toEqual([8, 9]);
    expect(v).toMatchObject({ top: { id: 7 }, color: 'r', playable: [], can_draw: false, exposed: '', event: { seq: 21, kind: 'play', by: 'me', card: { id: 7 } } });
    expect(v.seats[0].cards).toBe(2);
    expect(next.match!.turn).toBe('ana');
  });

  test('a wild one takes the colour that was chosen, and not without one', () => {
    expect(seen<MakaView>(play([card(7, 'wild'), ...rest], 7, {}, undefined, 'b')).color).toBe('b');
    expect(foresee(maka([card(7, 'wild'), ...rest]), 'me', { type: 'play', card: 7 }, NOW)).toBeNull();
  });

  test('with two left and the turn mine again it may be said already', () => {
    const says = (hand: object[], id: number) => seen<MakaView>(play(hand, id, {}, ['me', 'ana'])).can_call;
    expect(says([card(7, 'skip', 'r'), card(8, '1', 'r'), card(9, '2', 'g')], 7)).toBe(true);
    // Neither of them could go down.
    expect(says([card(7, 'skip', 'r'), ...rest], 7)).toBe(false);
    expect(says([card(7, '9', 'r'), card(8, '1', 'r'), card(9, '2', 'g')], 7)).toBe(false);
  });

  test('turning round, skipping and giving cards', () => {
    const back = play([card(7, 'reverse', 'r'), ...rest], 7);
    expect([seen<MakaView>(back).dir, back.match!.turn]).toEqual([-1, 'rui']);
    const two = play([card(7, 'reverse', 'r'), ...rest], 7, {}, ['me', 'ana']);
    expect([two.match!.turn, seen<MakaView>(two).event.target]).toEqual(['me', 'ana']);
    const skip = play([card(7, 'skip', 'r'), ...rest], 7);
    expect([skip.match!.turn, seen<MakaView>(skip).event.target]).toEqual(['rui', 'ana']);
    const four = play([card(7, '+4'), ...rest], 7, {}, undefined, 'g');
    expect(seen<MakaView>(four)).toMatchObject({ deck_size: 36, event: { target: 'ana', count: 4 } });
    expect(seen<MakaView>(four).seats[1].cards).toBe(9);
    expect(four.match!.turn).toBe('rui');
  });

  test('equal cards together: the last says the colour, and what they do adds up', () => {
    const set = (value: string, more: number[], who?: string[]) =>
      foresee(maka([card(7, value, 'r'), card(8, value, 'b'), card(9, value, 'y'), card(10, '1', 'g'), card(11, '4', 'g')], {}, who), 'me', { type: 'play', card: 7, more }, NOW)!;
    const four = ['me', 'ana', 'rui', 'eva'];
    const plus = set('+2', [9, 8], four);
    expect(seen<MakaView>(plus)).toMatchObject({ top: { id: 8 }, color: 'b', deck_size: 34, event: { target: 'ana', count: 6, card: { id: 8 } } });
    expect(seen<MakaView>(plus).hand.map((c) => c.id)).toEqual([10, 11]);
    expect(seen<MakaView>(plus).event.cards).toHaveLength(3);
    expect(plus.match!.turn).toBe('rui');
    // As the server counts them: `TestMakaSets`.
    expect([set('skip', [8], four).match!.turn, set('skip', [8, 9]).match!.turn, set('skip', [8], ['me', 'ana']).match!.turn]).toEqual(['eva', 'me', 'me']);
    expect([set('reverse', [8], four).match!.turn, set('reverse', [8, 9], four).match!.turn]).toEqual(['ana', 'eva']);
    expect(foresee(maka([card(7, '2', 'r'), ...rest]), 'me', { type: 'play', card: 7, more: [8] }, NOW)).toBeNull();
  });

  test('the last card is left for the server to end the game with', () => {
    const v = seen<MakaView>(play([card(7, '9', 'r')], 7));
    expect(v.hand).toEqual([]);
  });

  test('letting it go passes the turn; a drawn card only the server knows', () => {
    const next = foresee(maka(rest, { can_pass: true, drew: 8 }), 'me', { type: 'pass' }, NOW)!;
    expect([next.match!.turn, seen<MakaView>(next).event.kind, seen<MakaView>(next).drew]).toEqual(['ana', 'pass', undefined]);
    expect(foresee(maka(rest), 'me', { type: 'draw' }, NOW)).toBeNull();
  });
});

test('the people at the table do not change', () => {
  const t = chess({ e2: 'P' }, { e2: ['e4'] });
  expect(playersOf(foresee(t, 'me', move('e2', 'e4'), NOW)!)).toEqual(['me', 'you']);
  expect(foresee(t, 'me', move('e2', 'e4'), NOW)!.version).toBe(5);
});

describe('ludo', () => {
  const ludo = (pieces: number[][], die: number, more: Partial<LudoView> = {}) =>
    tableOf('ludo', {
      seats: pieces.map((p, i) => ({ user_id: ['me', 'you', 'she'][i], color: [0, 1, 2][i], pieces: p, place: 0, gone: false })),
      phase: 'move', ply: 30, die, can_roll: false, movable: [0, 1], blocks: false, event: { seq: 8, kind: 'roll', by: 'me', die, from: 0, to: 0 }, ...more,
    });
  const go = (table: PlayTable, piece = 0) => foresee(table, 'me', { type: 'move', piece }, NOW);

  test('the piece sets off with the finger, and the turn is the next one’s', () => {
    const next = go(ludo([[3, -1], [-1, -1]], 4))!;
    expect(seen<LudoView>(next)).toMatchObject({
      seats: [{ pieces: [7, -1] }, { pieces: [-1, -1] }], ply: 31, phase: 'roll', movable: [], can_roll: false,
      event: { seq: 9, kind: 'move', by: 'me', die: 4, piece: 0, from: 3, to: 7 },
    });
    expect(seen<LudoView>(next).event.again).toBeUndefined();
    expect([next.match!.turn, plyOf(next)]).toEqual(['you', 31]);
  });

  test('whoever stood there goes home and I throw again, except where they are safe', () => {
    // My 20 is the square where the second colour is at 7, and my 21 is a star.
    const table = ludo([[17, 18], [7, 8]], 3);
    const hit = go(table)!;
    expect(seen<LudoView>(hit)).toMatchObject({ seats: [{ pieces: [20, 18] }, { pieces: [-1, 8] }], can_roll: true, event: { sent: [{ by: 'you', piece: 0, from: 7 }], again: true } });
    expect(hit.match!.turn).toBe('me');
    const safe = seen<LudoView>(go(table, 1));
    expect([safe.seats[1].pieces, safe.event.sent, safe.can_roll]).toEqual([[7, 8], undefined, false]);
  });

  test('a six takes one out and throws again; whoever left or is done has no turn', () => {
    expect(seen<LudoView>(go(ludo([[-1, 5], [1, 1]], 6)))).toMatchObject({ seats: [{ pieces: [0, 5] }, {}], can_roll: true });
    const table = ludo([[3, 5], [1, 1], [1, 1]], 2);
    seen<LudoView>(table).seats[1].gone = true;
    expect(go(table)!.match!.turn).toBe('she');
  });

  test('what fell, and who has finished, only the server knows', () => {
    expect(foresee(ludo([[3, 5], [1, 1]], 2, { phase: 'roll', can_roll: true, movable: [] }), 'me', { type: 'roll' }, NOW)).toBeNull();
    expect(go(ludo([[54, 56], [1, 1]], 2))).toBeNull();
    expect(go(ludo([[3, 5], [1, 1]], 2, { movable: [1] }))).toBeNull();
  });
});
