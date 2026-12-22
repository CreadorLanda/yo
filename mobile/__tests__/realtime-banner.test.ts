import { expect, test } from 'bun:test';

import { bannerPayloadFromEvent } from '@/data/realtime-banner';

const evt = (payload: Record<string, unknown>) => ({ chat_id: 'c1', payload: { id: 7, chat_id: 'c1', ...payload } });
const open = { appState: 'active' };

test('a message from someone else becomes the banner, with its envelope to decrypt', () => {
  const p = bannerPayloadFromEvent(evt({ sender_id: 'bob', sender_name: 'Bob', content: 'soc1.abc', message_type: 'text' }), 'me', open);
  expect(p).toMatchObject({ type: 'message.new', chat_id: 'c1', message_id: '7', sender_name: 'Bob', content: 'soc1.abc', encrypted: '1' });
  expect(p?.muted).toBeUndefined();
});

test('group envelopes count as encrypted', () => {
  expect(bannerPayloadFromEvent(evt({ sender_id: 'bob', content: 'soc1g.xyz' }), 'me', open)?.encrypted).toBe('1');
});

test('nothing for our own message, a system line, a call or a deleted message', () => {
  expect(bannerPayloadFromEvent(evt({ sender_id: 'me', content: 'soc1.a' }), 'me', open)).toBeNull();
  expect(bannerPayloadFromEvent(evt({ sender_id: 'bob', message_type: 'system' }), 'me', open)).toBeNull();
  expect(bannerPayloadFromEvent(evt({ sender_id: 'bob', message_type: 'call' }), 'me', open)).toBeNull();
  expect(bannerPayloadFromEvent(evt({ sender_id: 'bob', deleted_at: 'x' }), 'me', open)).toBeNull();
});

test('in the background the push handles it', () => {
  expect(bannerPayloadFromEvent(evt({ sender_id: 'bob', content: 'soc1.a' }), 'me', { appState: 'background' })).toBeNull();
});

test('a muted chat passes encrypted text on as muted, and drops the rest', () => {
  const later = new Date(Date.now() + 60_000).toISOString();
  expect(bannerPayloadFromEvent(evt({ sender_id: 'bob', content: 'soc1.a' }), 'me', { ...open, mutedUntil: later })?.muted).toBe('1');
  expect(bannerPayloadFromEvent(evt({ sender_id: 'bob', content: 'plain' }), 'me', { ...open, mutedUntil: later })).toBeNull();
  const past = new Date(Date.now() - 60_000).toISOString();
  expect(bannerPayloadFromEvent(evt({ sender_id: 'bob', content: 'soc1.a' }), 'me', { ...open, mutedUntil: past })?.muted).toBeUndefined();
});

test('plain text is never passed on raw', () => {
  expect(bannerPayloadFromEvent(evt({ sender_id: 'bob', content: 'hello' }), 'me', open)?.content).toBe('');
});

test('no banner when the account turned these notifications off', () => {
  const msg = evt({ sender_id: 'bob', content: 'soc1.a' });
  expect(bannerPayloadFromEvent(msg, 'me', { ...open, noticesOn: false })).toBeNull();
  expect(bannerPayloadFromEvent(msg, 'me', { ...open, noticesOn: true })).not.toBeNull();
});
