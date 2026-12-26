import { describe, expect, mock, test } from 'bun:test';

import { applyReceipts, receiptLog, withEdit } from '@/data/message-events';
import type { Message } from '@/data/mock';

mock.module('@/i18n', () => ({ t: (key: string) => key }));

const { appendLinked } = await import('@/data/reply-link');

const msg = (id: string, over: Partial<Message> = {}): Message => ({ id, text: id, fromMe: true, timestamp: '10:00', ...over });

test('an edit changes the words and keeps what only this phone knows', () => {
  const shown = msg('1', { status: 'read', isStarred: true, viewsLeft: 1, expiresAt: '2026-12-25T10:00:00Z', linkPreview: { url: 'u' } as never, linkWait: true });
  const next = withEdit(shown, msg('1', { text: 'new', status: 'sent', isStarred: false }));
  expect(next).toMatchObject({ text: 'new', status: 'read', isStarred: true, viewsLeft: 1, expiresAt: '2026-12-25T10:00:00Z' });
  expect([next.linkPreview, next.linkWait]).toEqual([undefined, undefined]);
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

describe('a receipt that beats its message', () => {
  test('ticks it when it lands, and only it', () => {
    const log = receiptLog();
    log.add({ message_id: 8, status: 'delivered' });
    const list = [msg('7', { status: 'sent' }), msg('8', { status: 'sent' })];
    expect(log.over(list).map((m) => m.status)).toEqual(['sent', 'delivered']);
    log.add({ message_id: 9, status: 'read', earlier: [{ message_id: 7 }] });
    expect(log.over(list).map((m) => m.status)).toEqual(['read', 'delivered']);
  });
  test('never walks a tick back, and changes nothing when there is nothing to change', () => {
    const log = receiptLog();
    log.add({ message_id: 8, status: 'delivered' });
    const read = [msg('8', { status: 'read' })];
    expect(log.over(read)).toBe(read);
    const delivered = [msg('8', { status: 'delivered' })];
    expect(log.over(delivered)).toBe(delivered);
  });
  test('keeps only the last ones', () => {
    const log = receiptLog(2);
    for (const message_id of [1, 2, 3]) log.add({ message_id, status: 'read' });
    const list = ['1', '2', '3'].map((id) => msg(id, { status: 'sent' }));
    expect(log.over(list).map((m) => m.status)).toEqual(['sent', 'read', 'read']);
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
