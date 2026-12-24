import { beforeEach, expect, mock, test } from 'bun:test';

/** Moves on their way to the server: in the order they were made, and sent again when the network lost them. */
const sent: { id: string; move: Record<string, unknown> }[] = [];
let answers: (() => Promise<void>)[] = [];
mock.module('@/data/api/play', () => ({
  playMove: (id: string, move: Record<string, unknown>) => {
    sent.push({ id, move });
    return (answers.shift() ?? (async () => {}))();
  },
}));
mock.module('@/data/connection', () => ({ isNetworkError: (e: unknown) => /net|timed out/.test((e as Error).message) }));
const { sendMove } = await import('../data/play-send');

const lost = async () => { throw new Error('net'); };
const refused = async () => { throw new Error('illegal_move'); };
beforeEach(() => { sent.length = 0; answers = []; });

test('one the network lost is sent again, the very same', async () => {
  answers = [lost, lost];
  await sendMove('t', { type: 'move', from: 1, ply: 3 }, [1, 1, 1]);
  expect(sent.map((s) => s.move)).toEqual(Array(3).fill({ type: 'move', from: 1, ply: 3 }));
});

test('one that was refused is not, and it says so', async () => {
  answers = [refused];
  expect(sendMove('t', { type: 'move', ply: 3 }, [1, 1])).rejects.toThrow('illegal_move');
  await Bun.sleep(10);
  expect(sent).toHaveLength(1);
});

test('without a turn on it the server could not tell it is the same one: sent once', async () => {
  answers = [lost];
  expect(sendMove('t', { type: 'draw_offer' }, [1, 1])).rejects.toThrow('net');
  await Bun.sleep(10);
  expect(sent).toHaveLength(1);
});

test('it gives up in the end', async () => {
  answers = [lost, lost, lost, lost];
  expect(sendMove('t', { type: 'move', ply: 1 }, [1, 1])).rejects.toThrow('net');
  await Bun.sleep(15);
  expect(sent).toHaveLength(3);
});

test('a second move waits for the first, also when that one fails; another table does not', async () => {
  let first = () => {};
  answers = [() => new Promise<void>((_, no) => { first = () => no(new Error('illegal_move')); })];
  const one = sendMove('t', { type: 'play', ply: 1 }, []).catch(() => 'no');
  const two = sendMove('t', { type: 'draw' }, []);
  await sendMove('other', { type: 'play', ply: 1 }, []);
  expect(sent.map((s) => s.id)).toEqual(['t', 'other']);
  first();
  expect(await one).toBe('no');
  await two;
  expect(sent.map((s) => s.move.type)).toEqual(['play', 'play', 'draw']);
});

const silence = () => new Promise<void>(() => {});

test('one that nobody ever answers is given up on and sent again, and holds back none of the next', async () => {
  answers = [silence];
  void sendMove('t', { type: 'move', from: 1, ply: 10 }, [1], 20);
  await sendMove('t', { type: 'move', from: 2, ply: 12 }, [1], 20);
  expect(sent.map((s) => s.move.from)).toEqual([1, 1, 2]);
});

test('and one that cannot be sent twice says that it was lost, and lets the next go', async () => {
  answers = [silence];
  const first = sendMove('t', { type: 'draw_offer' }, [1], 20);
  const next = sendMove('t', { type: 'resign' }, [1], 20);
  expect(first).rejects.toThrow('timed out');
  await next;
  expect(sent.map((s) => s.move.type)).toEqual(['draw_offer', 'resign']);
});
