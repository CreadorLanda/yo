import { expect, mock, test } from 'bun:test';

/** What a message that this phone cannot open is announced as (#814). */
let opened: string | Error = '';
mock.module('expo-notifications', () => ({}));
mock.module('@/data/delivery-ack', () => ({ ackDelivered: () => {} }));
mock.module('@/data/api/messages', () => ({ listMessages: async () => [] }));
mock.module('@/data/message-map', () => ({
  decryptMessageContent: async () => {
    if (opened instanceof Error) throw opened;
    return opened;
  },
}));
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => ({ id: 'me', username: 'eu' }), bootstrapAuth: async () => null }));
mock.module('@/data/chat-prefs', () => ({ bootstrapChatPrefs: async () => true, getChatPrefs: () => ({ locked: false }) }));
mock.module('@/data/chat-lock', () => ({ isRevealed: () => true }));
mock.module('@/data/chat-store', () => ({ getCachedChat: () => ({ type: 'direct' }), hydrateChats: async () => {} }));
mock.module('@/data/mention-store', () => ({ recordMention: () => {} }));
mock.module('@/data/activity-store', () => ({ recordMentionActivity: () => {} }));
mock.module('@/i18n', () => ({ t: (k: string) => k, getLocale: () => 'pt' }));
const { buildMessageNotice } = await import('@/data/notification-builder');
const says = async (text: string | Error) => {
  opened = text;
  return (await buildMessageNotice({ type: 'message.new', chat_id: 'c', message_id: '1', sender_id: 'ana', sender_name: 'Ana', content: 'soc1.x', encrypted: '1' }))?.body;
};

test('no notification shows words that nobody wrote', async () => {
  for (const it of ['[encrypted message — missing keys]', '[encrypted message — cannot decrypt]', '[encrypted message — replay rejected]', '[encrypted]', 'soc1.abc', 'soc1g.abc', new Error('no')])
    expect(await says(it)).toBe('push.new_message');
  expect(await says('Olá!')).toBe('Olá!');
});
