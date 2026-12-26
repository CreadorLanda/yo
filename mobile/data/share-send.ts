import { getCurrentUser } from '@/data/auth-store';
import { getCachedChat } from '@/data/chat-store';
import { encodeTextBody, firstLink, type LinkPreview } from '@/data/link-preview';
import { queueMediaMessage, queueTextMessage, subscribeOutbox } from '@/data/outbox';
import type { MediaJob } from '@/data/outbox-media';
import { partsOf } from '@/data/share-in';
import { prepareForChat, type NotSent } from '@/data/share-prepare';
import type { SharedFile } from '@/modules/shared-files';

/** Something went into no chat: said once, whatever the number of messages. */
type Failed = (chatId: string) => void;

export type Prepared = { jobs: MediaJob[]; notSent: { file: SharedFile; why: NotSent }[] };

let made = 0;
/** Several are made in the same millisecond, and each is a message of its own. */
const newId = () => `tmp_${Date.now()}_${made++}`;

/** Everything made ready, one at a time: decoding several photos at once is a lot of memory. */
export async function prepareShared(files: readonly SharedFile[], onDone?: (count: number) => void): Promise<Prepared> {
  const out: Prepared = { jobs: [], notSent: [] };
  for (const [i, file] of files.entries()) {
    const job = await prepareForChat(file, newId()).catch(() => 'unreadable' as const);
    if (typeof job === 'string') out.notSent.push({ file, why: job });
    else out.jobs.push(job);
    onDone?.(i + 1);
  }
  return out;
}

/**
 * Puts it all in the outbox of each chat. From there it goes like any other
 * message: sealed for each chat, sent when there is a connection, and kept
 * with a retry if it is refused. Resolves when it is written down, so the chat
 * opened next already shows it. A card that is still being made follows its
 * message, but not to a chat that asks before opening a link.
 */
export async function queueShared(
  chatIds: readonly string[],
  jobs: readonly MediaJob[],
  text: string,
  link: { preview: LinkPreview | null; loading: boolean },
  failed: Failed,
): Promise<void> {
  const me = getCurrentUser()?.id;
  if (!me) throw new Error('no_session');
  for (const chatId of chatIds) {
    const parts = partsOf(jobs, text).map((part) => ({ ...part, id: newId() }));
    watch(chatId, parts.map((p) => p.id), failed);
    for (const part of parts) {
      if ('job' in part) await queueMediaMessage({ id: part.id, chatId, senderId: me, job: part.job });
      else {
        const card = link.preview && firstLink(part.text) === link.preview.url ? link.preview : null;
        const waits = link.loading && getCachedChat(chatId)?.privacy?.links_require_confirmation === false;
        await queueTextMessage({ id: part.id, chatId, senderId: me, text: encodeTextBody(part.text, card, null, undefined, undefined, waits) });
      }
    }
  }
}

/** The person has left for another screen, so a refusal has to be told. */
function watch(chatId: string, ids: string[], failed: Failed): void {
  const left = new Set(ids);
  const stop = subscribeOutbox(chatId, (event) => {
    if (event.outcome === 'retry' || !left.delete(event.messageId)) return;
    if (event.outcome === 'gave_up') failed(chatId);
    if (left.size === 0 || event.outcome === 'gave_up') stop();
  });
}
