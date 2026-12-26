import { beforeEach, expect, mock, test } from 'bun:test';

/** Answering an event with and without a network, on fakes of the edges. */

class ApiError extends Error {
  constructor(public status: number) {
    super(String(status));
  }
}

let online = true;
let refuse = 0;
const sent: string[] = [];
const alerts: string[] = [];
const disk = new Map<string, any>();
let reopen = () => {};
let gate: Promise<void> | null = null;

mock.module('react-native', () => ({ AppState: { addEventListener: () => ({ remove() {} }) } }));
mock.module('@/i18n', () => ({ t: (k: string) => k }));
mock.module('@/data/dialog-store', () => ({ appAlert: (title: string) => alerts.push(title) }));
mock.module('@/data/realtime-keeper', () => ({ onRealtimeOpen: (fn: () => void) => ((reopen = fn), () => {}) }));
mock.module('@/data/api/messages', () => ({
  answerEvent: async (_chat: string, id: number, answer: string) => {
    await gate;
    if (!online) throw new Error('Network request failed');
    if (refuse) throw new ApiError(refuse);
    sent.push(`${id}:${answer}`);
    return { counts: { going: answer === 'going' ? 2 : 1, maybe: answer === 'maybe' ? 1 : 0, no: 0 }, mine: answer };
  },
}));
mock.module('@/data/db/events', () => ({
  loadEventRows: async () => [...disk.values()],
  saveEventRow: async (row: any) => {
    disk.set(row.messageId, { ...row, chatId: row.chatId || disk.get(row.messageId)?.chatId || '' });
  },
}));

const { answerEvent, ensureEventAnswersRunning, resetEventAnswers } = await import('../data/event-rsvp');
const { noteTally, tallyOf, withAnswer } = await import('../data/event-tally');

const settle = () => new Promise((r) => setTimeout(r, 5));
const view = (id: string) => tallyOf(id)?.view;

beforeEach(async () => {
  resetEventAnswers();
  await settle();
  online = true;
  refuse = 0;
  gate = null;
  sent.length = 0;
  alerts.length = 0;
  disk.clear();
});

test('an answer on its way is counted in, once', () => {
  const server = { counts: { going: 1, maybe: 1, no: 0 }, mine: 'maybe' as const };
  expect(withAnswer(server, 'going')).toEqual({ counts: { going: 2, maybe: 0, no: 0 }, mine: 'going' });
  expect(withAnswer(server, '')).toEqual({ counts: { going: 1, maybe: 0, no: 0 }, mine: '' });
  expect(withAnswer(server, 'maybe')).toBe(server);
  expect(withAnswer(server, undefined)).toBe(server);
});

test('an answer goes out and the server has the last word', async () => {
  noteTally(7, { counts: { going: 1, maybe: 0, no: 0 }, mine: '' });
  answerEvent('c', '7', 'going');
  expect(view('7')).toEqual({ counts: { going: 2, maybe: 0, no: 0 }, mine: 'going' });
  await settle();
  expect(sent).toEqual(['7:going']);
  expect(tallyOf('7')?.pending).toBeUndefined();
});

test('without a network it shows, is kept, survives the app closing, and is sent after', async () => {
  noteTally(7, { counts: { going: 1, maybe: 0, no: 0 }, mine: '' });
  online = false;
  answerEvent('c', '7', 'maybe');
  await settle();
  expect(view('7')?.mine).toBe('maybe');
  expect(disk.get('7')).toMatchObject({ chatId: 'c', pending: 'maybe' });

  // Someone else's answer arrives: the numbers move, mine stays.
  noteTally(7, { counts: { going: 3, maybe: 0, no: 0 } });
  expect(view('7')).toEqual({ counts: { going: 3, maybe: 1, no: 0 }, mine: 'maybe' });
  await settle();

  const kept = new Map(disk);
  resetEventAnswers();
  await settle();
  kept.forEach((v, k) => disk.set(k, v));
  ensureEventAnswersRunning();
  await settle();
  expect(view('7')?.mine).toBe('maybe');
  expect(sent).toEqual([]);

  online = true;
  reopen();
  await settle();
  expect(sent).toEqual(['7:maybe']);
  expect(disk.get('7').pending).toBeUndefined();
});

test('changed while the first was on its way: both reach the server, in order', async () => {
  noteTally(7, { counts: { going: 1, maybe: 0, no: 0 }, mine: '' });
  let open = () => {};
  gate = new Promise((r) => (open = r));
  answerEvent('c', '7', 'going');
  answerEvent('c', '7', 'maybe');
  open();
  await settle();
  expect(sent.at(-1)).toBe('7:maybe');
  expect(view('7')?.mine).toBe('maybe');
});

test('refused for good: back to what it was, and said', async () => {
  noteTally(7, { counts: { going: 1, maybe: 0, no: 0 }, mine: '' });
  refuse = 404;
  answerEvent('c', '7', 'going');
  await settle();
  expect(view('7')).toEqual({ counts: { going: 1, maybe: 0, no: 0 }, mine: '' });
  expect(alerts).toHaveLength(1);
});
