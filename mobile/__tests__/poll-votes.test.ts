import { beforeEach, expect, test } from 'bun:test';

import { createVoter, pressed, tallied, type Poll } from '@/data/poll-votes';

const poll = (multi = false): Poll => ({ kind: 'poll', question: '?', multi, options: ['a', 'b', 'c'].map((id) => ({ id, text: id, votes: 0 })) });
const chosen = (p: Poll) => p.options.filter((o) => o.voted).map((o) => o.id);
const votes = (p: Poll) => p.options.map((o) => o.votes);

test('a press chooses, takes back, and in a poll of one answer moves the vote', () => {
  const a = pressed(poll(), 'a');
  expect([chosen(a), votes(a)]).toEqual([['a'], [1, 0, 0]]);
  expect([chosen(pressed(a, 'b')), votes(pressed(a, 'b'))]).toEqual([['b'], [0, 1, 0]]);
  expect([chosen(pressed(a, 'a')), votes(pressed(a, 'a'))]).toEqual([[], [0, 0, 0]]);
  expect(chosen(pressed(pressed(poll(true), 'a'), 'c'))).toEqual(['a', 'c']);
});

test('somebody else votes: the counts change, and what I voted stays', () => {
  const mine = pressed(poll(), 'a');
  const now = tallied(mine, { a: 1, b: 4 });
  expect([chosen(now), votes(now)]).toEqual([['a'], [1, 4, 0]]);
});

let screen: Poll;
let sent: string[][] = [];
let refused = 0;
let answer: ((v: { counts: Record<string, number>; mine: string[] }) => void)[] = [];
let refuse: (() => void)[] = [];
const voter = () =>
  createVoter({
    send: (_, ids) => {
      sent.push(ids);
      return new Promise((done, no) => {
        answer.push(done);
        refuse.push(() => no(new Error('no')));
      });
    },
    // A screen that draws later than it is told, as React does.
    show: (_, change) => void setTimeout(() => (screen = change(screen)), 0),
    refused: () => (refused += 1),
  });
const beat = () => new Promise((r) => setTimeout(r, 5));
beforeEach(() => {
  [screen, sent, refused, answer, refuse] = [poll(true), [], 0, [], []];
});

test('every vote is sent, whether or not the screen has been drawn (#814)', async () => {
  const vote = voter();
  void vote('1', screen, 'a');
  expect(sent).toEqual([['a']]);
  answer[0]({ counts: { a: 3 }, mine: ['a'] });
  await beat();
  expect([chosen(screen), votes(screen)]).toEqual([['a'], [3, 0, 0]]);
});

test('presses one after another go one at a time, and the last is what stays', async () => {
  const vote = voter();
  void vote('1', screen, 'a');
  void vote('1', screen, 'b');
  void vote('1', screen, 'a');
  expect(sent).toHaveLength(1);
  await beat();
  expect(chosen(screen)).toEqual(['b']);
  answer[0]({ counts: { a: 1 }, mine: ['a'] });
  await beat();
  expect(sent).toEqual([['a'], ['b']]);
  answer[1]({ counts: { b: 2 }, mine: ['b'] });
  await beat();
  expect([chosen(screen), votes(screen)]).toEqual([['b'], [0, 2, 0]]);
});

test('one that is refused goes back to how it was, is said, and can be tried again', async () => {
  const vote = voter();
  void vote('1', screen, 'a');
  refuse[0]();
  await beat();
  expect([chosen(screen), votes(screen), refused]).toEqual([[], [0, 0, 0], 1]);
  void vote('1', screen, 'c');
  expect(sent.at(-1)).toEqual(['c']);
});

test('a vote that arrived stays when the one after it is refused', async () => {
  let n = 0;
  let shown = poll(false);
  let letGo = () => {};
  const press = createVoter({
    send: async () => {
      if (++n === 2) throw new Error('refused');
      await new Promise<void>((done) => (letGo = done));
      return { counts: { a: 1, b: 0 }, mine: ['a'] };
    },
    show: (_, change) => void (shown = change(shown)),
    refused: () => {},
  });
  const first = press('m', shown, 'a');
  await press('m', shown, 'b');
  letGo();
  await first;
  expect(chosen(shown)).toEqual(['a']);
});
