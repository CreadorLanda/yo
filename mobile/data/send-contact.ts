/**
 * Sends a contact card into a chat from outside that chat's screen (#563),
 * the way the attachment sheet does inside it: end-to-end encrypted, as a
 * `contact` message.
 */
import { sendMessage } from '@/data/api/messages';
import type { ContactCard } from '@/data/contact-card';
import { refreshChats } from '@/data/chat-store';
import { encryptForChat } from '@/data/outbox';

export async function sendContactCard(chatId: string, card: ContactCard): Promise<void> {
  await sendMessage(chatId, await encryptForChat(chatId, JSON.stringify(card)), 'contact');
  await refreshChats();
}

/** Sends plain text (an invite link, say) into a chat from outside it. */
export async function sendTextToChat(chatId: string, text: string): Promise<void> {
  await sendMessage(chatId, await encryptForChat(chatId, text), 'text');
  await refreshChats();
}
