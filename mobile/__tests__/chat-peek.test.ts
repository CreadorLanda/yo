import { expect, test } from 'bun:test';

import type { MessageDTO } from '@/data/api/messages';
import { canPeek, peekContent, selectPeek } from '@/data/chat-peek';

const msg = (id: number, extra: Partial<MessageDTO> = {}) =>
  ({ id, chat_id: 'c', content: 'x', message_type: 'text', created_at: '2026-01-01T00:00:00Z', ...extra }) as MessageDTO;

test('a locked chat has no peek until it is revealed', () => {
  expect(canPeek({ locked: false, revealed: false })).toBe(true);
  expect(canPeek({ locked: true, revealed: false })).toBe(false);
  expect(canPeek({ locked: true, revealed: true })).toBe(true);
});

test('the peek is the last three messages, oldest first, without deleted ones or notices', () => {
  const list = [msg(5), msg(1), msg(4, { deleted_at: '2026-01-02' }), msg(3), msg(2, { message_type: 'system' }), msg(6)];
  expect(selectPeek(list).map((m) => m.id)).toEqual([3, 5, 6]);
  expect(selectPeek([msg(1)]).map((m) => m.id)).toEqual([1]);
  expect(selectPeek([])).toEqual([]);
});

test('text shows its words; a sealed or machine body shows nothing', () => {
  expect(peekContent(msg(1), 'olá')).toEqual({ kind: 'text', text: 'olá' });
  expect(peekContent(msg(1), '[encrypted]')).toEqual({ kind: 'generic' });
  expect(peekContent(msg(1), 'soc1.abc.def')).toEqual({ kind: 'generic' });
  expect(peekContent(msg(1), null)).toEqual({ kind: 'generic' });
  expect(peekContent(msg(1), '{"kind":"poll"}')).toEqual({ kind: 'generic' });
});

test('media shows a label, with its caption when it has one', () => {
  const photo = msg(1, { message_type: 'image' });
  expect(peekContent(photo, '{"url":"u","caption":" oi "}')).toMatchObject({ kind: 'label', caption: 'oi' });
  expect(peekContent(photo, '{"url":"u"}')).toMatchObject({ kind: 'label', caption: undefined });
  expect(peekContent(msg(2, { message_type: 'audio' }), null)).toMatchObject({ kind: 'label' });
});

test('a view-once message never shows its content', () => {
  expect(peekContent(msg(1, { view_limit: 1 }), 'segredo')).toEqual({ kind: 'generic' });
  const photo = peekContent(msg(2, { message_type: 'image', view_limit: 1 }), '{"url":"u","caption":"segredo"}');
  expect(photo).toMatchObject({ kind: 'label' });
  expect((photo as { caption?: string }).caption).toBeUndefined();
});

// The peek is read-only by construction: nothing in it may reach the calls that
// mark a chat read or send a receipt (#500).
test('the peek sheet never marks anything read or acknowledges delivery', async () => {
  const src = await Bun.file(new URL('../components/chat/chat-peek-sheet.tsx', import.meta.url)).text();
  for (const forbidden of ['markRead', 'ackDelivered', 'ackRead', 'delivery-ack', 'sendReceipt', 'setLastRead']) {
    expect(src.includes(forbidden)).toBe(false);
  }
  // It reads the thread and nothing else from the messages API.
  expect(src).toContain("listMessages(chatId, 8)");
});
