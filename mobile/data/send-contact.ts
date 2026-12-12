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
