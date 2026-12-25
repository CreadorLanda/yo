import type { Card, Component, Reply } from '@zwosocial/bot';

/**
 * What a service may POST to an incoming webhook, checked before it becomes
 * a message. Anything unusable is refused with the field at fault, so whoever
 * writes the integration learns why instead of seeing half a message.
 */

/** A body larger than this is refused unread. */
export const MAX_BODY = 64 * 1024;
export const LIMITS = { text: 4000, title: 256, description: 2000, fields: 10, fieldName: 80, fieldValue: 1024, buttons: 5, label: 80 } as const;

const COLORS = ['primary', 'success', 'warning', 'danger', 'info'];
/** Leaves room for the prefix within the app's 64 characters. */
const BUTTON_ID = /^[A-Za-z0-9_.-]{1,40}$/;

export class PayloadError extends Error {
  constructor(readonly detail: string) {
    super(detail);
  }
}

export type Sender = { id: string; name: string; avatar: string | null };

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function only(o: Record<string, unknown>, keys: string[], where: string) {
  const extra = Object.keys(o).find((k) => !keys.includes(k));
  if (extra) throw new PayloadError(`${where}${extra}: unknown field`);
}

function text(v: unknown, max: number, field: string): string | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== 'string') throw new PayloadError(`${field}: must be text`);
  const s = v.trim();
  if (s.length > max) throw new PayloadError(`${field}: at most ${max} characters`);
  return s || undefined;
}

function card(v: unknown): Card | undefined {
  if (v === undefined || v === null) return undefined;
  if (!isObject(v)) throw new PayloadError('card: must be an object');
  only(v, ['title', 'description', 'fields', 'color'], 'card.');
  const title = text(v.title, LIMITS.title, 'card.title');
  const description = text(v.description, LIMITS.description, 'card.description');
  if (v.color !== undefined && !COLORS.includes(v.color as string)) throw new PayloadError(`card.color: one of ${COLORS.join(', ')}`);
  const raw = v.fields ?? [];
  if (!Array.isArray(raw)) throw new PayloadError('card.fields: must be a list');
  if (raw.length > LIMITS.fields) throw new PayloadError(`card.fields: at most ${LIMITS.fields}`);
  const fields = raw.map((f: unknown, i) => {
    const at = `card.fields[${i}]`;
    if (!isObject(f)) throw new PayloadError(`${at}: must be an object`);
    only(f, ['name', 'value', 'inline'], `${at}.`);
    const name = text(f.name, LIMITS.fieldName, `${at}.name`);
    const value = text(f.value, LIMITS.fieldValue, `${at}.value`);
    if (!name || !value) throw new PayloadError(`${at}: needs name and value`);
    return { name, value, ...(f.inline === true ? { inline: true } : {}) };
  });
  if (!title && !description && !fields.length) throw new PayloadError('card: needs a title, a description or fields');
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    ...(fields.length ? { fields } : {}),
    ...(v.color ? { color: v.color as Card['color'] } : {}),
  };
}

function buttons(v: unknown, hookId: string): Component[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new PayloadError('buttons: must be a list');
  if (v.length > LIMITS.buttons) throw new PayloadError(`buttons: at most ${LIMITS.buttons}`);
  const seen = new Set<string>();
  return v.map((b: unknown, i): Component => {
    const at = `buttons[${i}]`;
    if (!isObject(b)) throw new PayloadError(`${at}: must be an object`);
    only(b, ['label', 'url', 'id', 'style'], `${at}.`);
    const label = text(b.label, LIMITS.label, `${at}.label`);
    if (!label) throw new PayloadError(`${at}.label: required`);
    if ((b.url === undefined) === (b.id === undefined)) throw new PayloadError(`${at}: needs either url or id`);
    if (b.url !== undefined) {
      if (b.style !== undefined) throw new PayloadError(`${at}.style: only for buttons with an id`);
      let u: URL | null = null;
      try {
        u = new URL(String(b.url));
      } catch {
        // Refused below.
      }
      if (!u || u.protocol !== 'https:' || u.username || u.password || u.href.length > 2048) throw new PayloadError(`${at}.url: must be an https address`);
      return { type: 'button', style: 'link', id: `link:${i}`, label, url: u.href };
    }
    if (typeof b.id !== 'string' || !BUTTON_ID.test(b.id)) throw new PayloadError(`${at}.id: 1 to 40 letters, digits, "_", "." or "-"`);
    if (seen.has(b.id)) throw new PayloadError(`${at}.id: used twice`);
    seen.add(b.id);
    if (b.style !== undefined && !['primary', 'secondary', 'danger'].includes(b.style as string)) throw new PayloadError(`${at}.style: one of primary, secondary, danger`);
    return { type: 'button', id: buttonId(hookId, b.id), label, style: (b.style as 'primary' | undefined) ?? 'secondary' };
  });
}

export const buttonId = (hookId: string, id: string) => `wh:${hookId}:${id}`;

/** Which webhook's button was clicked, or null when it is not one of ours. */
export function parseButtonId(componentId: string): { hookId: string; id: string } | null {
  const m = /^wh:([A-Za-z0-9]+):([A-Za-z0-9_.-]{1,40})$/.exec(componentId);
  return m ? { hookId: m[1], id: m[2] } : null;
}

/**
 * The message for a payload. It always carries a card naming the webhook, so
 * nothing posted from outside can pass for something a person, or the bot
 * itself, wrote.
 */
export function toReply(input: unknown, from: Sender): Reply {
  if (!isObject(input)) throw new PayloadError('body: must be a JSON object');
  only(input, ['text', 'card', 'buttons'], '');
  const words = text(input.text, LIMITS.text, 'text');
  const theirs = card(input.card);
  const row = buttons(input.buttons, from.id);
  if (!words && !theirs) throw new PayloadError('body: needs text or card');
  const label = `${from.name} · webhook`;
  return {
    // The chat list and notifications show only this.
    text: words ?? from.name,
    card: {
      ...(theirs ? { ...theirs, footer: label } : { title: from.name, description: 'Webhook' }),
      ...(from.avatar ? { thumbnail: from.avatar } : {}),
    },
    ...(row.length ? { components: [row] } : {}),
  };
}

/** The app draws a picture of at most this many characters, as a data URI. */
const MAX_AVATAR_CHARS = 48 * 1024;
export const MAX_AVATAR_BYTES = Math.floor(((MAX_AVATAR_CHARS - 32) * 3) / 4);

/** A picture as the app draws it, or null. Judged by its bytes, not by what the site calls it. */
export function avatarUri(body: Buffer): string | null {
  if (body.length > MAX_AVATAR_BYTES) return null;
  const type =
    body.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? 'jpeg'
    : body.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'png'
    : body.subarray(0, 4).toString('latin1') === 'RIFF' && body.subarray(8, 12).toString('latin1') === 'WEBP' ? 'webp'
    : null;
  return type ? `data:image/${type};base64,${body.toString('base64')}` : null;
}
