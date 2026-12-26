import { expect, test } from 'bun:test';

import { mergeBanner } from '@/data/in-app-banner';
import { mergeLines, newestIncoming, stillPending } from '@/data/mini-chat';

const notice = (chatId: string, messageId: number, body = 'hi') => ({
  chatId,
  messageId,
  title: 'Ana',
  body,
  senderName: 'Ana',
});

test('more from the same chat updates the banner in place (#656)', () => {
  const first = mergeBanner(null, notice('c1', 1), 7);
  expect(first).toEqual({ id: 7, notice: notice('c1', 1), count: 1 });
  const second = mergeBanner(first, notice('c1', 2, 'again'), 8);
  expect(second.id).toBe(7);
  expect(second.count).toBe(2);
  expect(second.notice.body).toBe('again');
  // The same message twice changes nothing.
  expect(mergeBanner(second, notice('c1', 2, 'again'), 9)).toBe(second);
});

test('another chat takes the banner over (#656)', () => {
  const first = mergeBanner(null, notice('c1', 1), 1);
  const other = mergeBanner(first, notice('c2', 5), 2);
  expect(other).toEqual({ id: 2, notice: notice('c2', 5), count: 1 });
});

const line = (id: number, mine: boolean, text = '', createdAt = '2026-12-20T12:00:00Z') => ({ id, mine, text, createdAt });

test('mini chat pages merge oldest first, once each', () => {
  expect(mergeLines([line(3, false), line(1, true)], [line(2, false), line(3, false)]).map((l) => l.id)).toEqual([1, 2, 3]);
});

test('reading marks the newest message from someone else', () => {
  expect(newestIncoming([line(1, false), line(2, false), line(3, true)])).toBe(2);
  // As the server sends a page: newest first.
  expect(newestIncoming([line(3, true), line(2, false), line(1, false)])).toBe(2);
  expect(newestIncoming([line(4, true)])).toBeNull();
});

test('a reply stays pending until the server returns it', () => {
  const at = Date.parse('2026-12-20T12:00:00Z');
  const pending = [{ text: 'ok', at }, { text: 'later', at }];
  expect(stillPending(pending, [line(9, true, 'ok', '2026-12-20T12:00:01Z')])).toEqual([{ text: 'later', at }]);
  // Someone else's "ok" is not mine.
  expect(stillPending(pending, [line(9, false, 'ok', '2026-12-20T12:00:01Z')])).toHaveLength(2);
});
