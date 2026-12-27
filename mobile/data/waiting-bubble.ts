import { mediaFileURL } from '@/data/api/media';
import type { PendingSend } from '@/data/db/messages';
import { gifMedia } from '@/data/gif/link';
import { decodeTextBody } from '@/data/link-preview';
import type { Message } from '@/data/mock';
import type { MediaJob } from '@/data/outbox-media';
import { replyOfQuoted } from '@/data/quoted-reply';

/** The bubble fields a queued media send shows while it waits. */
export function jobBubble(job: MediaJob): Partial<Message> {
  if (job.kind === 'document') {
    return {
      attachment: {
        kind: 'document',
        name: job.name ?? '',
        ext: job.doc?.ext ?? '',
        sizeLabel: job.doc?.sizeLabel ?? '',
      },
    };
  }
  return {
    media: {
      type: job.kind,
      uri: job.uploaded ? mediaFileURL(job.uploaded.url) : job.uri,
      durationSec: job.durationMs ? Math.round(job.durationMs / 1000) : undefined,
      ...(job.width && job.height ? { width: job.width, height: job.height } : {}),
      ...(job.gif ? { gif: true } : {}),
      ...(job.uploaded
        ? { key: job.uploaded.key, mime: job.mimeType, sizeBytes: job.uploaded.sizeBytes }
        : {}),
    },
  };
}

/** What a queued send says, when its chat is opened again before it went. */
export function waitingBubble(p: Pick<PendingSend, 'text' | 'job'> & { senderId?: string | null }): Partial<Message> & { text: string } {
  const body = decodeTextBody(p.text);
  const quoted = p.job?.quoted ?? body.quoted;
  return {
    text: body.text,
    ...(body.gif ? { media: gifMedia(body.gif) } : {}),
    ...(body.preview ? { linkPreview: body.preview } : {}),
    ...(body.waits ? { linkWait: true } : {}),
    ...(body.story ? { storyReply: body.story } : {}),
    ...(body.replies ? { moreReplyIds: body.replies } : {}),
    ...(body.mod ? { mod: body.mod } : {}),
    ...(p.job ? jobBubble(p.job) : {}),
    ...(quoted ? { quoted, replyTo: replyOfQuoted(quoted, true, p.senderId) } : {}),
  };
}

/**
 * A send that landed: the server's message, saying what the bubble that waited
 * for it already said. The server cannot echo back what it never decrypted,
 * and the quote it returns is only an id. A picture with no words has none:
 * taking the server's then put its sealed body under it.
 */
export function landed(
  mapped: Message,
  waiting: Message | undefined,
  uploaded?: Pick<NonNullable<MediaJob['uploaded']>, 'url' | 'key' | 'sizeBytes'>,
): Message {
  if (!waiting) return mapped;
  const { replyTo, moreReplies, moreReplyIds, attachment, media, linkPreview, linkWait, storyReply, mentions, mod, quoted } = waiting;
  return {
    ...mapped,
    text: waiting.text,
    ...(replyTo ? { replyTo } : {}),
    ...(moreReplies ? { moreReplies, moreReplyIds } : {}),
    ...(mod ? { mod } : {}),
    ...(quoted ? { quoted } : {}),
    // The card, too: it was left out here, and went from the screen as the
    // message arrived.
    ...(linkPreview ? { linkPreview } : {}),
    ...(linkWait ? { linkWait } : {}),
    ...(storyReply ? { storyReply } : {}),
    ...(mentions?.length ? { mentions } : {}),
    // Same for a photo, voice note or document: what the bubble shows is
    // already on it, and the file now lives on the server.
    ...(attachment ? { attachment } : {}),
    ...(media
      ? { media: uploaded ? { ...media, uri: mediaFileURL(uploaded.url), key: uploaded.key, sizeBytes: uploaded.sizeBytes } : media }
      : {}),
  };
}
