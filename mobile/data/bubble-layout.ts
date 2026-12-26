/**
 * How a thread is laid out, without drawing any of it: which messages belong
 * together, where a day starts, whether the time fits on the last line, and
 * how big a photo is. Pure, so each rule can be tested on its own.
 */
import type { Message } from '@/data/mock';

export type ThreadMessage = Message & {
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  /** Set on the first message of a day: when it was, for the line above it. */
  dayStart?: string;
};

/** A pause this long starts a new group, even from the same person. */
const GROUP_GAP_MS = 10 * 60_000;

const at = (m?: Message) => {
  const ms = m?.sentAt ? new Date(m.sentAt).getTime() : NaN;
  return Number.isNaN(ms) ? null : ms;
};

const dayOf = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

/** Rows that are not bubbles: they end the group on both sides. */
const standsAlone = (m: Message) => !!m.system || !!m.call || m.attachment?.kind === 'nudge';

export function groupThread(messages: Message[]): ThreadMessage[] {
  const apart = (a?: Message, b?: Message): boolean => {
    if (!a || !b || standsAlone(a) || standsAlone(b)) return true;
    if (a.fromMe !== b.fromMe) return true;
    // Mine are mine, also before the server has put a name on them.
    if (!a.fromMe && (a.senderId ?? a.senderName) !== (b.senderId ?? b.senderName)) return true;
    const x = at(a);
    const y = at(b);
    if (x === null || y === null) return false;
    return Math.abs(y - x) > GROUP_GAP_MS || dayOf(x) !== dayOf(y);
  };
  let day: string | null = null;
  return messages.map((m, i) => {
    const ms = at(m);
    const today = ms === null ? null : dayOf(ms);
    const starts = today !== null && today !== day;
    if (today !== null) day = today;
    return {
      ...m,
      isFirstInGroup: apart(messages[i - 1], m),
      isLastInGroup: apart(m, messages[i + 1]),
      ...(starts ? { dayStart: m.sentAt } : {}),
    };
  });
}

// ── The time, on the last line of the text ────────────────────────────────

/** Hebrew, Arabic and their neighbours: those lines end on the left. */
const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

/** Whether the time can sit after the last word instead of under it. */
export function timeFitsInline(m: Message): boolean {
  if (!m.text.trim() || m.deletedAt || m.viewOnce) return false;
  // Something is drawn under the words, so the last line is not the last thing.
  if (m.linkPreview || m.linkWait || m.interactive) return false;
  // A code block paints its own ground up to the edge.
  if (/```\s*$/.test(m.text)) return false;
  return !RTL.test(m.text);
}

export type MetaParts = {
  time: string;
  /** The word for "edited", when it was. */
  edited?: string;
  ttl?: string | null;
  starred?: boolean;
  /** The tick, on my own messages. */
  tick?: boolean;
  /** The mark of the app it was brought from. */
  imported?: boolean;
  /** How many saw it, on a channel post. */
  views?: string;
};

/** Width of the time row, erring wide: too short a gap would cover a word. */
export function metaWidth(p: MetaParts, size: number): number {
  const text = (s: string) => s.length * size * 0.56;
  let w = text(p.time);
  if (p.edited) w += text(p.edited) + 4;
  if (p.ttl) w += text(p.ttl) + size + 5;
  if (p.starred) w += size + 3;
  if (p.tick) w += size + 6;
  if (p.imported) w += size + 5;
  if (p.views) w += text(p.views) + size + 7;
  return w;
}

/** A space is about a quarter of the letter size in every system face. */
const SPACE_EM = 0.247;

/**
 * Blank text the width of the time row, to put after the last word. If it does
 * not fit on the line it wraps whole, and the time gets a line of its own.
 *
 * Non-breaking spaces so it wraps as one piece, and a word joiner at the end
 * because a line may drop the spaces it ends with.
 */
export function timeSpacer(width: number, size: number, gap = 8): string {
  return ` ${'\u00A0'.repeat(Math.ceil((width + gap) / (size * SPACE_EM)))}\u2060`;
}

// ── A message that is only emoji ──────────────────────────────────────────

const ONE_EMOJI =
  '(?:\\p{Regional_Indicator}{2}|[0-9#*]\\uFE0F?\\u20E3|\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})?(?:\\u200D\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})?)*)';
const emojiRe = new RegExp(ONE_EMOJI, 'gu');
const onlyEmojiRe = new RegExp(`^(?:${ONE_EMOJI}\\s*){1,3}$`, 'u');

/** 1 to 3 when the text is just that many emoji, otherwise 0. */
export function soloEmoji(text: string): number {
  const s = text.trim();
  if (!s || s.length > 60 || !onlyEmojiRe.test(s)) return 0;
  return s.match(emojiRe)?.length ?? 0;
}

/** Fewer emoji, bigger emoji. */
export const soloEmojiSize = (count: number, scale = 1) => Math.round([0, 52, 44, 38][count] * scale);

// ── Photos and videos ─────────────────────────────────────────────────────

const MEDIA_W = 264;
const MEDIA_MAX_H = 340;
const MEDIA_MIN = 132;

/**
 * The box a photo is drawn in: its own shape, within limits. One sent by an
 * older version does not say its size, and stays square rather than jumping
 * once it loads. `room` is what the screen leaves for it, on a narrow one.
 */
export function mediaBox(width?: number, height?: number, room = MEDIA_W, wide = false): { width: number; height: number } {
  // From side to side, whatever its shape: a tall one shows its middle.
  if (wide) {
    const ratio = width && height && width > 0 && height > 0 ? height / width : 1;
    return { width: room, height: Math.round(room * Math.min(1.25, Math.max(0.5, ratio))) };
  }
  const full = Math.min(MEDIA_W, room);
  if (!width || !height || width <= 0 || height <= 0) return { width: full, height: full };
  const ratio = height / width;
  let w = full;
  let h = w * ratio;
  if (h > MEDIA_MAX_H) {
    h = MEDIA_MAX_H;
    w = Math.min(full, Math.max(h / ratio, 190));
  }
  return { width: Math.round(w), height: Math.round(Math.max(h, MEDIA_MIN)) };
}
