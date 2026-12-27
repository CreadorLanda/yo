// Only for games/bench: what waits to be sent, in memory, in the place of the
// database of a phone (mobile/data/db/messages.ts).
import type { PendingSend } from '@/data/db/messages';

const queue = new Map<string, PendingSend>();

type New = Pick<PendingSend, 'id' | 'chatId' | 'senderId' | 'text' | 'replyToId' | 'createdAt'> & Partial<Pick<PendingSend, 'messageType' | 'job'>>;
export async function insertPendingMessage(m: New) {
  queue.set(m.id, { ...m, messageType: m.messageType ?? 'text', job: m.job ?? null, attempts: 0, status: 'sending' });
}
export async function deletePendingSend(id: string) {
  const job = queue.get(id)?.job ?? null;
  queue.delete(id);
  return job;
}
export const listChatsWithPendingSends = async () => [...new Set([...queue.values()].map((m) => m.chatId))];
export const listPendingSends = async (chatId: string) => [...queue.values()].filter((m) => m.chatId === chatId && m.status === 'sending');
export async function markSendGivenUp(id: string) {
  const m = queue.get(id);
  if (m) m.status = 'failed';
}
export async function markSendSucceeded(id: string) {
  queue.delete(id);
}
export async function recordSendAttemptFailed(id: string) {
  const m = queue.get(id);
  if (m) m.attempts++;
  return m?.attempts ?? 1;
}
export async function saveUploadedMedia(id: string, uploaded: NonNullable<PendingSend['job']>['uploaded']) {
  const m = queue.get(id);
  if (m?.job) m.job.uploaded = uploaded;
}
export async function resetFailedSend(id: string) {
  const m = queue.get(id);
  if (m) Object.assign(m, { attempts: 0, status: 'sending' });
}
export const senderOfServerMessage = async () => null;
export type { PendingSend };
