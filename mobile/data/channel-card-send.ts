import { setPostCard } from '@/data/api/channels';
import { uploadMedia } from '@/data/api/media';
import { lacksCard, type PostCardDTO } from '@/data/channel-card';
import { b64urlToBytes } from '@/data/crypto/encoding';
import { deleteTempFile, writeTempFile } from '@/data/file-bytes';
import { firstLink, type LinkPreview } from '@/data/link-preview';
import { fetchLinkPreview } from '@/data/link-preview-fetch';
import type { ChannelPost } from '@/data/mock';
import { isDefinitiveFailure, retryDelayMs } from '@/data/outbox-policy';

/**
 * The link card of a channel post. The post goes at once; the phone of whoever
 * wrote it reads the page and adds the card, so neither our server nor the
 * people who follow the channel ever ask the site for it.
 */

const TRIES = 4;
/** Post and link: being made, or a page without a card, which is not read at every visit. */
const asked = new Set<string>();

/**
 * Make the card of a post and add it. `show` gets the card as soon as it is
 * made, before the server has it, or null when the page has none; `waited` is
 * whether followers keep a place for it, or have the card of another link.
 */
export async function addPostCard(
  postId: string,
  text: string,
  show: (card: LinkPreview | null) => void,
  waited = true,
): Promise<void> {
  const url = firstLink(text);
  const key = `${postId} ${url}`;
  if (!url || asked.has(key)) return;
  asked.add(key);
  const card = await fetchLinkPreview(url);
  show(card);
  if (!card) {
    if (waited) await setPostCard(postId, {}).catch(() => {});
    return;
  }
  const { image, ...words } = card;
  const body: PostCardDTO = { ...words };
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    try {
      // The last try goes without the picture: the words of the card matter more.
      if (image && attempt < TRIES) body.image ??= await uploadPicture(image);
      await setPostCard(postId, body);
      // Its link can be edited away and back.
      asked.delete(key);
      return;
    } catch (err) {
      if (isDefinitiveFailure(err)) {
        if (!body.image) return;
        body.image = undefined;
        await setPostCard(postId, { ...words }).catch(() => {});
        return;
      }
      if (attempt < TRIES) await new Promise((r) => setTimeout(r, retryDelayMs(attempt)));
    }
  }
  asked.delete(key);
}

/** The small picture the card was made with, on our server like the channel's others. */
async function uploadPicture(dataUri: string): Promise<string> {
  const uri = await writeTempFile('link-card.jpg', b64urlToBytes(dataUri.slice(dataUri.indexOf(',') + 1)));
  try {
    return (await uploadMedia({ uri, mimeType: 'image/jpeg' })).url;
  } finally {
    deleteTempFile(uri);
  }
}

/** Cards for my posts of the last day that have none: the app closed, or had no network, before they were made. */
export function addMissingCards(posts: ChannelPost[], me: string, show: (postId: string, card: LinkPreview | null) => void): void {
  for (const p of posts) if (lacksCard(p, me)) void addPostCard(p.id, p.text, (card) => show(p.id, card), false);
}

export function resetPostCards(): void {
  asked.clear();
}
