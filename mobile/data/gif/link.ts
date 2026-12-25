import type { MediaAttachment } from '@/data/mock';

/**
 * A GIF from the search (#751), as it travels between phones.
 *
 * The provider does not let its files be copied, so a message carries the link
 * and the phone that reads it asks the provider for the file. That request
 * tells whoever is at the other end the reader's network address, so only the
 * provider's own file servers will do: a link to anywhere else is never loaded
 * by itself, whatever the message says it is.
 */
export type GifLink = { url: string; w?: number; h?: number };

/** The whole beginning is compared, so neither a user name, a port nor a longer host gets past it. */
const FILES = /^https:\/\/static[12]?\.klipy\.com\/[^\s\\]*$/;
const MAX_URL = 2048;
const MAX_SIDE = 20_000;

export function isGifLink(url: string): boolean {
  return url.length <= MAX_URL && FILES.test(url);
}

/** What another phone wrote, as it may be shown. */
export function sanitizeGif(raw: unknown): GifLink | null {
  if (!raw || typeof raw !== 'object') return null;
  const { url, w, h } = raw as Record<string, unknown>;
  if (typeof url !== 'string' || !isGifLink(url)) return null;
  const side = (n: unknown): n is number => typeof n === 'number' && n > 0 && n <= MAX_SIDE;
  return side(w) && side(h) ? { url, w: Math.round(w), h: Math.round(h) } : { url };
}

/** A GIF from the search, as the picture of a message (#751). */
export const gifMedia = (gif: GifLink): MediaAttachment => ({
  type: 'image',
  uri: gif.url,
  gif: true,
  ...(gif.w && gif.h ? { width: gif.w, height: gif.h } : {}),
});
