import { createChannelPost, sentChannelPost } from '@/data/api/channels';
import { uploadMedia } from '@/data/api/media';
import type { PostOnItsWay } from '@/data/channel-thread';
import { postSent } from '@/data/channel-store';
import { Gone, makeOutbox, type OnItsWay } from '@/data/open-outbox';
import { forgetOnItsWay, keepOnItsWay, leftOnItsWay } from '@/data/on-its-way';
import { shareOut } from '@/data/share-out';
import { prepareVideo } from '@/data/video-upload';

/** What was published in a channel and is on its way. The file on the phone is kept for the ones that went. */
const box = makeOutbox<PostOnItsWay, { id: string; file?: string }>({
  disk: { keep: (id, it) => keepOnItsWay('channel', id, it), forget: forgetOnItsWay, left: () => leftOnItsWay('channel') },
  async go(channel, w, keep) {
    let { media_url, media_id } = w;
    let went = w.file?.uri;
    if (w.file && !media_url) {
      let file = w.file;
      if (file.wear) {
        const { wear, ...bare } = file;
        const worn = await prepareVideo(bare.uri, { spanMs: bare.durationMs ?? 0, wear });
        file = { ...bare, uri: worn.uri, mime: 'video/mp4', durationMs: worn.durationMs ?? bare.durationMs };
        // Once is enough, however often it has to be sent.
        if (!keep({ file })) throw new Gone();
      }
      const { uri, mime, width, height, durationMs } = file;
      went = uri;
      const up = await uploadMedia({ uri, mimeType: mime, width, height, durationMs });
      media_url = up.url;
      media_id = up.id;
      if (!keep({ media_url, media_id })) throw new Gone();
    }
    const post = await createChannelPost(channel, { text: w.text, post_type: w.type, media_url, client_id: w.id });
    return {
      sent: { id: post.id, file: went },
      after: () => {
        postSent(channel, post);
        void shareOut({ apps: w.apps }, { kind: 'post', caption: w.text, mediaIds: media_id ? [media_id] : [] });
      },
    };
  },
});

export const useChannelOutbox = box.use;
export const retryPost = box.retry;
export const dropPost = box.drop;
export const resetChannelOutbox = box.reset;
/** What the app was closed on (#815). How many are there to be tried again. */
export const restoreChannelPosts = () => box.restore((channel, w) => sentChannelPost(channel, w.id).then(() => true, () => false));
export const publishInChannel = (channel: string, post: Omit<PostOnItsWay, keyof OnItsWay | 'media_url' | 'media_id'>): void =>
  box.add(channel, { ...post, text: post.text.trim() });
