import { mediaFileURL } from '@/data/api/media';
import { firstLink, sanitizePreview, type LinkPreview } from '@/data/link-preview';
import type { ChannelPost } from '@/data/mock';

/** A post's link card as the server keeps it. The picture is one of our own media paths. */
export type PostCardDTO = { url: string; title: string; site?: string; description?: string; image?: string };

const OUR_PICTURE = /^\/api\/media\/[0-9a-f-]{36}(\/file)?$/i;

/** A card as it may be shown. A picture from anywhere else would tell that site who reads the channel. */
export function postCard(raw: unknown): LinkPreview | undefined {
  const card = sanitizePreview(raw);
  if (!card) return undefined;
  const { image } = raw as PostCardDTO;
  delete card.image;
  return typeof image === 'string' && OUR_PICTURE.test(image) ? { ...card, image: mediaFileURL(image) } : card;
}

/** The post's card, while its link is the one in the words: they can be edited after it was made. */
export function cardOf(post: Pick<ChannelPost, 'text' | 'linkPreview'>): LinkPreview | undefined {
  return post.linkPreview && post.linkPreview.url === firstLink(post.text) ? post.linkPreview : undefined;
}

/** A post of mine that should have a card and has none. The server takes one at any time; older posts are left as they are. */
export function lacksCard(post: ChannelPost, me: string, now = Date.now()): boolean {
  return (
    post.authorId === me &&
    post.type !== 'game' &&
    !!firstLink(post.text) &&
    !cardOf(post) &&
    now - Date.parse(post.createdAt ?? '') < 24 * 3_600_000
  );
}
