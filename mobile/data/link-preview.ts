/**
 * Link previews, sender side (#353).
 *
 * The sender's device reads the page and builds the card. The card then
 * travels inside the end-to-end encrypted body, so the server never learns
 * which link it is, and the receiver never fetches the page just to draw it. A
 * card that is not ready when the message goes follows it (`link-card.ts`).
 *
 * Pure on purpose: the wire format and the HTML reading are tested without a
 * device. The fetching lives in `link-preview-fetch.ts`.
 */

import { decodeBotBody, isInteractiveBody } from '@/data/bot-message';
import { sanitizeGif, type GifLink } from '@/data/gif/link';
import { normalizeUrl } from '@/data/link-policy';
import { readModRef, type ModRef } from '@/data/mods/message';
import { sanitizeQuoted, type Quoted } from '@/data/quoted';

export type LinkPreview = {
  /** The page the card opens, already normalised. */
  url: string;
  title: string;
  description?: string;
  /** Site name, or the host when the page names none. */
  site: string;
  /** A small JPEG thumbnail as a data URI, made on the sender's device. */
  image?: string;
};

/**
 * The story a private reply answers (#522).
 *
 * Travels inside the encrypted body like the link card, so the server never
 * learns which story someone answered. Only ids: the thumbnail is fetched
 * through the media cache, and stops showing once the story has gone.
 */
export type StoryReplyRef = {
  id: string;
  kind: 'image' | 'video' | 'text' | 'other';
  /** Media id of the story's picture or video, when it has one. */
  media?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A story reference as it may be shown; anything malformed is dropped. */
export function sanitizeStoryRef(raw: unknown): StoryReplyRef | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !UUID.test(r.id)) return null;
  const kind = r.kind === 'image' || r.kind === 'video' || r.kind === 'text' ? r.kind : 'other';
  const media = typeof r.media === 'string' && UUID.test(r.media) ? r.media : undefined;
  return media ? { id: r.id, kind, media } : { id: r.id, kind };
}

/** Most messages one reply can answer. */
export const MAX_REPLY_QUOTES = 10;

/**
 * The other messages a reply answers, beyond the one in `reply_to_id` (#377).
 *
 * The first quote stays where it always was, so an app from before this shows
 * it and the words. The rest travel sealed with the text: the server does not
 * need them, and learns nothing new.
 */
export function sanitizeReplyIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const ids = raw.filter((v): v is number => Number.isSafeInteger(v) && v > 0);
  return [...new Set(ids)].slice(0, MAX_REPLY_QUOTES - 1);
}

/** Marks a text body that carries a preview. Plain text stays plain text. */
const BODY_TAG = 'zl1';

const MAX_TITLE = 200;
const MAX_DESCRIPTION = 300;
const MAX_SITE = 80;
/** A thumbnail bigger than this is dropped rather than sent. */
export const MAX_IMAGE_CHARS = 32 * 1024;

const DATA_IMAGE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/**
 * The text body of a message with its preview. Without a preview the body is
 * the text itself, exactly as before, so a message without a link reads the
 * same on every version of the app.
 */
export function encodeTextBody(
  text: string,
  preview?: LinkPreview | null,
  story?: StoryReplyRef | null,
  replies?: number[],
  /** A GIF from the search (#751): it is all there is, and its link takes the place of the words. */
  link?: GifLink,
  /** Its card is still being made and comes after it: whoever gets it keeps a place. */
  waits?: boolean,
  /** The mod that these words came from, and what it draws in their place. */
  mod?: ModRef | null,
  /** The imported message that it answers (#771). */
  quoted?: Quoted,
): string {
  const clean = preview ? sanitizePreview(preview) : null;
  const ref = story ? sanitizeStoryRef(story) : null;
  const others = sanitizeReplyIds(replies);
  const gif = link ? sanitizeGif(link) : null;
  const by = mod ? readModRef(mod) : null;
  const answers = quoted ? sanitizeQuoted(quoted) : null;
  const wait = !!waits && !clean && !gif && !!firstLink(text);
  if (!clean && !ref && !gif && !by && !wait && !answers && others.length === 0) return text;
  return JSON.stringify({
    [BODY_TAG]: {
      // An app from before there were GIFs shows the link.
      text: gif ? gif.url : text,
      ...(clean ? { preview: clean } : {}),
      ...(ref ? { story: ref } : {}),
      ...(others.length ? { replies: others } : {}),
      ...(gif ? { gif } : {}),
      ...(by ? { mod: by } : {}),
      ...(wait ? { wait: 1 } : {}),
      ...(answers ? { quoted: answers } : {}),
    },
  });
}

/** The text and preview inside a body; anything unrecognised is plain text. */
export function decodeTextBody(body: string): {
  text: string;
  preview?: LinkPreview;
  story?: StoryReplyRef;
  replies?: number[];
  gif?: GifLink;
  /** The card was not ready when this went. */
  waits?: true;
  mod?: ModRef;
  quoted?: Quoted;
} {
  if (!body.startsWith(`{"${BODY_TAG}"`)) return { text: body };
  try {
    const o = (JSON.parse(body) as Record<string, unknown>)[BODY_TAG] as
      | { text?: unknown; preview?: unknown; story?: unknown; replies?: unknown; gif?: unknown; wait?: unknown; mod?: unknown; quoted?: unknown }
      | undefined;
    if (!o || typeof o.text !== 'string') return { text: body };
    const preview = sanitizePreview(o.preview);
    const story = sanitizeStoryRef(o.story);
    const replies = sanitizeReplyIds(o.replies);
    const link = sanitizeGif(o.gif);
    const gif = link?.url === o.text ? link : null;
    const mod = readModRef(o.mod);
    const quoted = sanitizeQuoted(o.quoted);
    return {
      text: gif ? '' : o.text,
      ...(preview ? { preview } : {}),
      ...(story ? { story } : {}),
      ...(replies.length ? { replies } : {}),
      ...(gif ? { gif } : {}),
      ...(mod ? { mod } : {}),
      ...(quoted ? { quoted } : {}),
      ...(o.wait === 1 && !preview && !gif && firstLink(o.text) ? { waits: true as const } : {}),
    };
  } catch {
    return { text: body };
  }
}

/**
 * A message already held, with the card that came after it.
 *
 * The server cannot read either version, so it cannot promise that the second
 * says what the first said. Only the card is taken, and only for the link that
 * is in the words: nobody can change a message this way without it showing as
 * edited.
 */
export function withLateCard(held: string, late: string): string {
  const { text, story, replies, waits, mod, quoted } = decodeTextBody(held);
  const came = waits ? lateCard(text, late) : null;
  return came ? encodeTextBody(text, came.card, story, replies, undefined, undefined, mod, quoted) : held;
}

/** What came for a message of these words: its card, or the news that there is none. Null when it is for other words. */
export function lateCard(text: string, late: string): { card?: LinkPreview } | null {
  const { text: said, preview, waits } = decodeTextBody(late);
  if (preview) return preview.url === firstLink(text) ? { card: preview } : null;
  return said === text && !waits ? {} : null;
}

/** How long a card may take before its place is given up. The sender reads the page for up to fourteen seconds. */
const CARD_WAIT_MS = 20_000;

/** What is left of that for a message sent at `since`. A phone with a wrong clock waits once, not for ever. */
export function cardWaitLeft(since: string | undefined, now = Date.now()): number {
  const at = since ? Date.parse(since) : NaN;
  return Number.isNaN(at) ? 0 : Math.min(CARD_WAIT_MS, Math.max(0, at + CARD_WAIT_MS - now));
}

/** Just the words of a body, for notifications, the chat list and search. */
export function textOfBody(body: string): string {
  // A bot's interactive message (#325) is read for its words too.
  if (isInteractiveBody(body)) return decodeBotBody(body).text;
  const { text, gif } = decodeTextBody(body);
  return gif ? 'GIF' : text;
}

/**
 * A preview as it may be shown: what came over the wire is from another
 * device and is checked like any input. A card with no title is not a card.
 */
export function sanitizePreview(raw: unknown): LinkPreview | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const url = typeof p.url === 'string' ? normalizeUrl(p.url) : null;
  if (!url || !/^https?:/.test(url)) return null;
  const title = clip(p.title, MAX_TITLE);
  if (!title) return null;
  const site = clip(p.site, MAX_SITE) || hostOf(url);
  const description = clip(p.description, MAX_DESCRIPTION);
  const image =
    typeof p.image === 'string' && p.image.length <= MAX_IMAGE_CHARS && DATA_IMAGE.test(p.image)
      ? p.image
      : undefined;
  return {
    url,
    title,
    site,
    ...(description ? { description } : {}),
    ...(image ? { image } : {}),
  };
}

function clip(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  const flat = value.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
}

function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return '';
  }
}

const LINK_IN_TEXT = /(?:https?:\/\/|www\.)[^\s<>"']+/i;

/** The first openable web link in a draft, or null. Trailing punctuation is not part of it. */
export function firstLink(text: string): string | null {
  const m = LINK_IN_TEXT.exec(text);
  if (!m) return null;
  const raw = m[0].replace(/[.,;:!?)\]}'"»]+$/, '');
  const url = normalizeUrl(raw);
  return url && /^https?:/.test(url) ? url : null;
}

/** What a page says about itself, before the thumbnail is made. */
export type PageMeta = { title: string; description?: string; site?: string; imageUrl?: string };

/**
 * Read Open Graph / Twitter / plain HTML metadata from a page's markup.
 * Only the head matters, and a regex pass is enough for it: this never
 * builds a DOM or runs anything from the page.
 */
export function parsePageMeta(html: string, pageUrl: string): PageMeta | null {
  const headEnd = html.search(/<\/head>|<body[\s>]/i);
  const head = headEnd > 0 ? html.slice(0, headEnd) : html.slice(0, 64 * 1024);
  const metas = new Map<string, string>();
  for (const tag of head.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = attr(tag, 'property') ?? attr(tag, 'name') ?? attr(tag, 'itemprop');
    const content = attr(tag, 'content');
    if (!key || content == null) continue;
    const k = key.toLowerCase();
    if (!metas.has(k)) metas.set(k, decodeEntities(content));
  }
  const titleTag = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1];
  const title =
    metas.get('og:title') ?? metas.get('twitter:title') ?? (titleTag ? decodeEntities(titleTag) : '');
  if (!title.trim()) return null;
  const description =
    metas.get('og:description') ?? metas.get('twitter:description') ?? metas.get('description');
  const imageRaw =
    metas.get('og:image:secure_url') ??
    metas.get('og:image') ??
    metas.get('og:image:url') ??
    metas.get('twitter:image') ??
    metas.get('twitter:image:src');
  const imageUrl = imageRaw ? absoluteHttp(imageRaw, pageUrl) : undefined;
  return {
    title: title.trim(),
    ...(description?.trim() ? { description: description.trim() } : {}),
    ...(metas.get('og:site_name')?.trim() ? { site: metas.get('og:site_name')!.trim() } : {}),
    ...(imageUrl ? { imageUrl } : {}),
  };
}

function attr(tag: string, name: string): string | undefined {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = re.exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3]) : undefined;
}

function absoluteHttp(value: string, base: string): string | undefined {
  try {
    const u = new URL(decodeEntities(value).trim(), base);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : whole;
    }
    return NAMED[code.toLowerCase()] ?? whole;
  });
}
