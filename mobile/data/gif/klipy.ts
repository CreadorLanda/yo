import { isGifLink, type GifLink } from '@/data/gif/link';

/**
 * Looking for a GIF at KLIPY (#751).
 *
 * The phone asks them itself: their rules leave out going through our servers.
 * So nothing goes with it that says who is asking. The results are shown in
 * the order they come, which they ask for too.
 */

const API = 'https://api.klipy.com/api/v1';
const EACH_PAGE = 24;
/** A GIF above this is sent in a smaller size: whoever gets it pays for it. */
const MAX_SENT = 2_500_000;

export type GifHit = {
  id: string;
  title: string;
  /** Of the small one: the shape it has on the wall. */
  w: number;
  h: number;
  small: string;
  send: Required<GifLink>;
};
export type GifPage = { gifs: GifHit[]; more: boolean };

export function findUrl(key: string, { q, page, lang }: { q: string; page: number; lang: string }): string {
  const what = q.trim();
  const ask: [string, string][] = [
    ...(what ? [['q', what] as [string, string]] : []),
    ['page', String(page)],
    ['per_page', String(EACH_PAGE)],
    // They go by country, and English is not one.
    ['locale', lang === 'en' ? 'us' : lang],
    ['content_filter', 'high'],
    ['format_filter', 'webp,gif'],
  ];
  return `${API}/${encodeURIComponent(key)}/gifs/${what ? 'search' : 'trending'}?${ask.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}

type File = { url: string; w: number; h: number; size: number };

/** One size of a GIF, in the lighter of the formats it has. */
function fileOf(raw: unknown): File | null {
  if (!raw || typeof raw !== 'object') return null;
  const formats = raw as Record<string, { url?: unknown; width?: unknown; height?: unknown; size?: unknown } | undefined>;
  for (const it of [formats.webp, formats.gif]) {
    const [w, h] = [Number(it?.width), Number(it?.height)];
    if (typeof it?.url === 'string' && isGifLink(it.url) && w > 0 && h > 0) return { url: it.url, w, h, size: Number(it.size) || 0 };
  }
  return null;
}

/** An answer of theirs. Throws when it is not one. */
export function readPage(raw: unknown): GifPage {
  const answer = raw as { result?: unknown; data?: { data?: unknown; has_next?: unknown } } | null;
  const list = answer?.data?.data;
  if (answer?.result !== true || !Array.isArray(list)) throw new Error('not an answer');
  const gifs = (list as ({ slug?: unknown; title?: unknown; file?: Record<string, unknown> } | null)[]).flatMap((it): GifHit[] => {
    if (typeof it?.slug !== 'string' || !it.file) return [];
    const [hd, md, sm, xs] = ['hd', 'md', 'sm', 'xs'].map((size) => fileOf(it.file?.[size]));
    const small = sm ?? xs ?? md ?? hd;
    if (!small) return [];
    const send = [md, sm, xs].find((f) => f && f.size <= MAX_SENT) ?? small;
    return [{ id: it.slug, title: typeof it.title === 'string' ? it.title : '', w: small.w, h: small.h, small: small.url, send: { url: send.url, w: send.w, h: send.h } }];
  });
  return { gifs, more: answer.data?.has_next === true };
}

export async function findGifs(key: string, ask: { q: string; page: number; lang: string }, signal?: AbortSignal): Promise<GifPage> {
  // Not through our own client: it would send them the person's session.
  const res = await fetch(findUrl(key, ask), { signal, credentials: 'omit' });
  if (!res.ok) throw new Error(`gif search: ${res.status}`);
  return readPage(await res.json());
}
