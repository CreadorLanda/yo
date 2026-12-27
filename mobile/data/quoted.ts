import type { Message } from '@/data/mock';

/**
 * What a reply to an imported message (#771) says of it.
 *
 * A quote is only an id, and each phone finds the message by it. One that came
 * from WhatsApp is on the importer's phones alone, so what is quoted goes
 * inside the reply, sealed with it. An app from before this shows the reply
 * without a quote.
 */
export type Quoted = {
  text: string;
  /** What it was, when it was not only words. */
  kind?: QuotedKind;
  /** The Zwo account of whoever said it. A name from the importer's address book is never sent. */
  by?: string;
  /** Finds the message on the importer's phones. It says nothing to anyone else. */
  ref?: string;
};

export const QUOTED_ICONS = {
  image: 'image',
  gif: 'image',
  video: 'videocam',
  audio: 'mic',
  sticker: 'happy',
  document: 'document-text',
} as const;
export type QuotedKind = keyof typeof QUOTED_ICONS;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REF = /^wa:[0-9a-z-]{1,64}:\d{1,9}$/i;
/** Two lines of it are shown. */
const MAX_TEXT = 300;

const clip = (s: string) => {
  const all = Array.from(s.trim());
  return all.length > MAX_TEXT ? `${all.slice(0, MAX_TEXT - 1).join('')}…` : all.join('');
};

/** What to send of a message being answered. Nothing for one of here, which has an id. */
export function quotedOf(m: Message | null | undefined, meId?: string | null, peerId?: string | null): Quoted | undefined {
  if (!m?.imported) return undefined;
  const kind: QuotedKind | undefined = m.media
    ? m.media.gif
      ? 'gif'
      : m.media.type
    : m.attachment?.kind === 'sticker' || m.attachment?.kind === 'document'
      ? m.attachment.kind
      : undefined;
  const words = m.attachment?.kind === 'document' ? m.attachment.name : m.text;
  const by = m.fromMe ? meId : m.senderId && UUID.test(m.senderId) ? m.senderId : peerId;
  return (
    sanitizeQuoted({ text: words.trim() || (kind ? '' : (m.importNote ?? '')), kind, by, ref: m.id }) ?? undefined
  );
}

/** It comes from another phone: only what can be shown gets through. */
export function sanitizeQuoted(raw: unknown): Quoted | null {
  if (!raw || typeof raw !== 'object') return null;
  const q = raw as Record<string, unknown>;
  const text = typeof q.text === 'string' ? clip(q.text) : '';
  const kind = typeof q.kind === 'string' && Object.hasOwn(QUOTED_ICONS, q.kind) ? (q.kind as QuotedKind) : undefined;
  if (!text && !kind) return null;
  return {
    text,
    ...(kind ? { kind } : {}),
    ...(typeof q.by === 'string' && UUID.test(q.by) ? { by: q.by } : {}),
    ...(typeof q.ref === 'string' && REF.test(q.ref) ? { ref: q.ref } : {}),
  };
}

/** The body of a photo, a place or anything else written as JSON, with what it answers. Words have their own (`encodeTextBody`). */
export function withQuoted(body: string, quoted: Quoted | undefined): string {
  return quoted ? JSON.stringify({ ...(JSON.parse(body) as object), quoted }) : body;
}

/** What a body answers, wherever it is written. */
export function readQuoted(body: string): Quoted | null {
  if (!body.startsWith('{') || !body.includes('"quoted"')) return null;
  try {
    const o = JSON.parse(body) as { quoted?: unknown; zl1?: { quoted?: unknown } };
    return sanitizeQuoted(o.zl1 ? o.zl1.quoted : o.quoted);
  } catch {
    return null;
  }
}
