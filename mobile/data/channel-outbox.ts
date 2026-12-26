import { createChannelPost } from '@/data/api/channels';
import { uploadMedia } from '@/data/api/media';
import type { PostOnItsWay } from '@/data/channel-thread';
import { mergeChannelPost } from '@/data/channel-store';
import { Gone, makeOutbox, type OnItsWay } from '@/data/open-outbox';
import { shareOut } from '@/data/share-out';

/** What was published in a channel and is on its way. The file on the phone is kept for the ones that went. */
const box = makeOutbox<PostOnItsWay, { id: string; file?: string }>({
  async go(channel, w, keep) {
    let { media_url, media_id } = w;
    if (w.file && !media_url) {
      const { uri, mime, width, height, durationMs } = w.file;
      const up = await uploadMedia({ uri, mimeType: mime, width, height, durationMs });
      media_url = up.url;
      media_id = up.id;
      if (!keep({ media_url, media_id })) throw new Gone();
    }
    const post = await createChannelPost(channel, { text: w.text, post_type: w.type, media_url });
    return {
      sent: { id: post.id, file: w.file?.uri },
      after: () => {
        mergeChannelPost(channel, post);
        void shareOut({ apps: w.apps }, { kind: 'post', caption: w.text, mediaIds: media_id ? [media_id] : [] });
      },
    };
  },
});

export const useChannelOutbox = box.use;
export const retryPost = box.retry;
export const dropPost = box.drop;
export const resetChannelOutbox = box.reset;
export const publishInChannel = (channel: string, post: Omit<PostOnItsWay, keyof OnItsWay | 'media_url' | 'media_id'>): void =>
  box.add(channel, { ...post, text: post.text.trim() });
