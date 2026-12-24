import { describe, expect, mock, test } from 'bun:test';

import { applyReceipts, withEdit } from '@/data/message-events';
import type { Message } from '@/data/mock';

mock.module('@/i18n', () => ({ t: (key: string) => key }));

const { appendLinked } = await import('@/data/reply-link');

const msg = (id: string, over: Partial<Message> = {}): Message => ({ id, text: id, fromMe: true, timestamp: '10:00', ...over });

test('an edit changes the words and keeps what only this phone knows', () => {
  const shown = msg('1', { status: 'read', isStarred: true, viewsLeft: 1, expiresAt: '2026-12-25T10:00:00Z', linkPreview: { url: 'u' } as never });
  const next = withEdit(shown, msg('1', { text: 'new', status: 'sent', isStarred: false }));
  expect(next).toMatchObject({ text: 'new', status: 'read', isStarred: true, viewsLeft: 1, expiresAt: '2026-12-25T10:00:00Z' });
  expect(next.linkPreview).toBeUndefined();
});

describe('receipts', () => {
  const list = [msg('1', { status: 'sent' }), msg('2', { status: 'sent' }), msg('3', { status: 'sent' })];
  test('one that reads a message ticks the ones it covers', () => {
    const next = applyReceipts(list, {
      message_id: 3, status: 'read', read_by: 1, recipients: 1,
      earlier: [{ message_id: 1, read_by: 1, delivered_to: 1, recipients: 1 }],
    });
    expect(next.map((m) => m.status)).toEqual(['read', 'sent', 'read']);
  });
  test('about nothing on screen, the list stays the same one', () => {
    expect(applyReceipts(list, { message_id: 9, status: 'read' })).toBe(list);
  });
});

describe('live messages keep the server order', () => {
  test('one opened late goes where it belongs', () => {
    const next = appendLinked([msg('5'), msg('7'), msg('tmp_1')], msg('6'));
    expect(next.map((m) => m.id)).toEqual(['5', '6', '7', 'tmp_1']);
  });
  test('the newest goes last, after what is still being sent', () => {
    expect(appendLinked([msg('5'), msg('tmp_1')], msg('8')).map((m) => m.id)).toEqual(['5', 'tmp_1', '8']);
  });
});
