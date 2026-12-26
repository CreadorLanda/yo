import { AppState } from 'react-native';

import { ApiError } from '@/data/api/client';
import { replyInInbox, type InboxMessageDTO } from '@/data/api/inbox';
import { uploadMedia } from '@/data/api/media';
import { notifyOfInbox } from '@/data/inbox-notification';
import { inboxThread, putInboxThread } from '@/data/inbox-store';
import type { Waiting } from '@/data/inbox-thread';
import { inboxAppName } from '@/data/inbox-window';
import { Gone, makeOutbox } from '@/data/open-outbox';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/** Written in a notification, it can fail with nobody in the app to see it. */
function tell(thread: string, what: string): void {
  if (AppState.currentState === 'active') {
    showToast(what, 'error', 4800);
    return;
  }
  const row = inboxThread(thread);
  void notifyOfInbox(thread, row?.app ?? '', row?.name || t('inbox.someone'), what).catch(() => {});
}

/** What was written to someone on Instagram or Facebook (#337) and is on its way. */
const box = makeOutbox<Waiting, InboxMessageDTO>({
  async go(thread, w, keep) {
    let media = w.media_id;
    if (w.photo && !media) {
      const { uri, width, height, mime } = w.photo;
      media = (await uploadMedia({ uri, width, height, mimeType: mime })).id;
      if (!keep({ media_id: media })) throw new Gone();
    }
    const { message, thread: row } = await replyInInbox(thread, {
      ...(media ? { media_id: media } : { text: w.text }),
      ...(w.reply_to ? { reply_to: w.reply_to } : {}),
    });
    return {
      // The app itself can take a while to have it. The photo stays the one on
      // the phone: the app's own copy would blink in its place.
      sent:
        w.photo && !message.url
          ? { ...message, attachment: message.attachment ?? 'photo', url: w.photo.uri, width: w.photo.width, height: w.photo.height }
          : message,
      after: () => putInboxThread(row),
    };
  },
  onFail(thread, e) {
    const row = inboxThread(thread);
    const code = e instanceof ApiError ? e.code : '';
    if (code === 'window_closed') {
      if (row) putInboxThread({ ...row, reply_until: undefined });
      tell(thread, t('inbox.closed_title'));
      return;
    }
    const known = { reply_unknown: 'inbox.reply_unknown', try_later: 'inbox.try_later' }[code ?? ''];
    tell(thread, t(known ?? 'inbox.reply_failed', { name: inboxAppName(row?.app ?? '') }));
  },
});

export const useInboxOutbox = box.use;
export const retryInInbox = box.retry;
export const dropFromInbox = box.drop;
export const resetInboxOutbox = box.reset;

/** Write to someone there: a photo, its words after it, or only words. The apps take one thing in a message. */
export function sendToInbox(thread: string, what: { text?: string; photo?: Waiting['photo']; reply_to?: string }): void {
  const text = what.text?.trim() ?? '';
  const parts: Pick<Waiting, 'text' | 'photo'>[] = [...(what.photo ? [{ text: '', photo: what.photo }] : []), ...(text ? [{ text }] : [])];
  parts.forEach((part, i) => box.add(thread, { ...part, ...(i === 0 && what.reply_to ? { reply_to: what.reply_to } : {}) }));
}
