/**
 * Winks people make themselves (#680), from a photo, a GIF or a video.
 *
 * A built-in wink (#126) is a word in the message body. A made wink is a small
 * file that travels like a photo does: encrypted with a key of its own, which
 * rides inside the end-to-end encrypted body:
 *
 *   {"kind":"wink","custom":{"url":"/api/media/<uuid>/file","key":"…",
 *    "nonce":"…","mime":"video/mp4","w":540,"h":960,"ms":4200,"bytes":812345}}
 *
 * Pure — no React, no native modules — so every rule here is tested: what a
 * wink may be, how long it plays, what is read from someone else's phone and
 * what is refused, and how the person's own winks are kept on this phone.
 */

/** The longest a made wink plays. A GIF or video longer than this is cut. */
export const CUSTOM_WINK_MAX_MS = 6000;
/** The largest file a made wink may be. The server refuses above 3 MiB. */
export const CUSTOM_WINK_MAX_BYTES = 3_000_000;
/** A GIF is sent as it is, so its own size is checked: wider than this is too big to play. */
export const CUSTOM_WINK_MAX_SIDE = 1024;
/** Anything above this is not worth reading into memory to check. */
export const CUSTOM_WINK_SOURCE_MAX_BYTES = 200_000_000;
/** A name to tell one's own winks apart. Optional. */
export const CUSTOM_WINK_NAME_MAX = 24;
/** How many made winks one account keeps on a phone. */
export const CUSTOM_WINKS_CAP = 30;
/** The pause between two winks in one chat. Mirrors WinkCooldown in Go. */
export const WINK_COOLDOWN_MS = 3000;
/** How long a still picture stays on screen: the same as a built-in wink (WINK_DURATION_MS). */
export const STILL_WINK_MS = 2200;
/** Shortest a moving wink plays, so a one-frame GIF is still seen. */
const MIN_PLAY_MS = 1200;

export const CUSTOM_WINK_MIMES = ['image/webp', 'image/png', 'image/jpeg', 'image/gif', 'video/mp4'] as const;
export type CustomWinkMime = (typeof CUSTOM_WINK_MIMES)[number];

/** A made wink as it travels, inside the encrypted body. */
export type CustomWinkRef = {
  /** Server path of the encrypted file. */
  url: string;
  key: string;
  nonce: string;
  mime: CustomWinkMime;
  w: number;
  h: number;
  /** How long it moves for; 0 for a still picture. */
  ms: number;
  bytes: number;
  name?: string;
};

export function isCustomWinkMime(value: unknown): value is CustomWinkMime {
  return typeof value === 'string' && (CUSTOM_WINK_MIMES as readonly string[]).includes(value);
}

export const isVideoWink = (mime: CustomWinkMime) => mime === 'video/mp4';

const MEDIA_PATH = /^\/api\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/file$/i;
/** base64url of 32 bytes (key) and 24 bytes (nonce), unpadded. */
const KEY_B64 = /^[A-Za-z0-9_-]{43}$/;
const NONCE_B64 = /^[A-Za-z0-9_-]{32}$/;

const isInt = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;

/** A name as it is kept and shown: trimmed, one line, not too long. */
export function cleanWinkName(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CUSTOM_WINK_NAME_MAX);
}

/**
 * Read a made wink out of a decrypted body, or null.
 *
 * Strict, because the body came from someone else's phone: only a file on
 * our own server, with a key of the right shape, of a kind the app plays, and
 * within the limits. A wink that is not exactly that is not one to play.
 */
export function parseCustomWink(value: unknown): CustomWinkRef | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.url !== 'string' || !MEDIA_PATH.test(v.url)) return null;
  if (typeof v.key !== 'string' || !KEY_B64.test(v.key)) return null;
  if (typeof v.nonce !== 'string' || !NONCE_B64.test(v.nonce)) return null;
  if (!isCustomWinkMime(v.mime)) return null;
  if (!isInt(v.w, 1, 4096) || !isInt(v.h, 1, 4096)) return null;
  if (!isInt(v.ms, 0, CUSTOM_WINK_MAX_MS)) return null;
  if (!isInt(v.bytes, 1, CUSTOM_WINK_MAX_BYTES)) return null;
  const name = cleanWinkName(v.name);
  return {
    url: v.url,
    key: v.key,
    nonce: v.nonce,
    mime: v.mime,
    w: v.w,
    h: v.h,
    ms: v.ms,
    bytes: v.bytes,
    ...(name ? { name } : {}),
  };
}

/**
 * How long a made wink stays on screen. A still picture gets the same time as
 * a built-in wink; something that moves plays once through, never past the
 * limit whatever its file says.
 */
export function customWinkPlayMs(ref: Pick<CustomWinkRef, 'mime' | 'ms'>): number {
  if (ref.ms <= 0 || ref.mime === 'image/png' || ref.mime === 'image/jpeg') return STILL_WINK_MS;
  return Math.min(CUSTOM_WINK_MAX_MS, Math.max(MIN_PLAY_MS, Math.round(ref.ms)));
}

/**
 * Whether a video wink plays with its sound. Only when the phone is known not
 * to be on silent: a wink is not worth a noise in a meeting, and when the
 * phone cannot tell, it stays quiet.
 */
export function winkSoundOn(mime: CustomWinkMime, silent: boolean | null): boolean {
  return isVideoWink(mime) && silent === false;
}

/** The size a wink is drawn at: inside a square of `box`, its own shape kept. */
export function fitInBox(w: number, h: number, box: number): { width: number; height: number } {
  if (!(w > 0) || !(h > 0)) return { width: box, height: box };
  const scale = box / Math.max(w, h);
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

// ── Reading GIFs and animated WebPs ──────────────────────────────────────────

export type AnimatedInfo = {
  format: 'gif' | 'webp';
  width: number;
  height: number;
  frames: number;
  /** One pass through every frame. */
  durationMs: number;
};

/**
 * Size, frames and length of a GIF, from its blocks. Frame delays are in
 * hundredths of a second; 0 and 1 are played as 10 by every browser, and so
 * they are counted here. Null when the bytes are not a GIF.
 */
export function readGIFInfo(bytes: Uint8Array): AnimatedInfo | null {
  if (bytes.length < 13) return null;
  const sig = String.fromCharCode(...bytes.subarray(0, 6));
  if (sig !== 'GIF87a' && sig !== 'GIF89a') return null;
  const width = bytes[6] | (bytes[7] << 8);
  const height = bytes[8] | (bytes[9] << 8);
  if (!width || !height) return null;
  let i = 13;
  if (bytes[10] & 0x80) i += 3 * (1 << ((bytes[10] & 0x07) + 1));

  const skipSubBlocks = (from: number): number => {
    let p = from;
    while (p < bytes.length) {
      const len = bytes[p];
      p += 1;
      if (len === 0) return p;
      p += len;
    }
    return -1;
  };

  let frames = 0;
  let durationMs = 0;
  let delay = 0;
  while (i < bytes.length) {
    const block = bytes[i];
    if (block === 0x3b) break; // trailer
    if (block === 0x21) {
      const label = bytes[i + 1];
      if (label === 0xf9 && bytes[i + 2] === 4 && i + 7 < bytes.length) {
        const d = bytes[i + 4] | (bytes[i + 5] << 8);
        delay = d <= 1 ? 10 : d;
      }
      const next = skipSubBlocks(i + 2);
      if (next < 0) break;
      i = next;
      continue;
    }
    if (block === 0x2c) {
      if (i + 10 > bytes.length) break;
      const packed = bytes[i + 9];
      let p = i + 10;
      if (packed & 0x80) p += 3 * (1 << ((packed & 0x07) + 1));
      p += 1; // LZW minimum code size
      const next = skipSubBlocks(p);
      frames += 1;
      durationMs += (delay || 10) * 10;
      delay = 0;
      if (next < 0) break;
      i = next;
      continue;
    }
    break; // not a block a GIF has: stop rather than guess
  }
  if (frames === 0) return null;
  return { format: 'gif', width, height, frames, durationMs: frames === 1 ? 0 : durationMs };
}

/**
 * Size, frames and length of a WebP. A still WebP has one frame and no
 * length. Null when the bytes are not a WebP.
 */
export function readWebPAnimation(bytes: Uint8Array): AnimatedInfo | null {
  if (bytes.length < 30) return null;
  const ascii = (a: number, b: number) => String.fromCharCode(...bytes.subarray(a, b));
  if (ascii(0, 4) !== 'RIFF' || ascii(8, 12) !== 'WEBP') return null;
  const u24 = (p: number) => bytes[p] | (bytes[p + 1] << 8) | (bytes[p + 2] << 16);
  const u32 = (p: number) => (bytes[p] | (bytes[p + 1] << 8) | (bytes[p + 2] << 16) | (bytes[p + 3] << 24)) >>> 0;

  let width = 0;
  let height = 0;
  let frames = 0;
  let durationMs = 0;
  let p = 12;
  while (p + 8 <= bytes.length) {
    const id = ascii(p, p + 4);
    const size = u32(p + 4);
    const data = p + 8;
    if (id === 'VP8X' && data + 10 <= bytes.length) {
      width = u24(data + 4) + 1;
      height = u24(data + 7) + 1;
    } else if (id === 'ANMF' && data + 16 <= bytes.length) {
      frames += 1;
      durationMs += u24(data + 12);
    } else if ((id === 'VP8 ' || id === 'VP8L') && frames === 0 && !width) {
      // A simple still WebP: the sticker reader knows its size; one frame.
      frames = 1;
    }
    p = data + size + (size & 1);
  }
  if (!width || !height) {
    // Simple format: no VP8X. Read the size the way sticker-format does.
    const chunk = ascii(12, 16);
    if (chunk === 'VP8 ' && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
      height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
    } else if (chunk === 'VP8L' && bytes[20] === 0x2f) {
      const bits = u32(21);
      width = (bits & 0x3fff) + 1;
      height = ((bits >>> 14) & 0x3fff) + 1;
    }
  }
  if (!width || !height) return null;
  return { format: 'webp', width, height, frames: Math.max(1, frames), durationMs: frames > 1 ? durationMs : 0 };
}

export type WinkReject =
  | 'unreadable'
  | 'too_large'
  | 'too_long'
  | 'too_wide'
  | 'source_too_large'
  | 'library_full';

export class WinkPrepareError extends Error {
  constructor(readonly reason: WinkReject) {
    super(`wink_${reason}`);
  }
}

/** The i18n key that says in plain words why a file cannot be a wink. */
export function winkRejectKey(reason: WinkReject): string {
  return `winks.reject_${reason}`;
}

/**
 * Whether a GIF or animated WebP can be a wink as it is. It is sent unchanged,
 * because the phone has no encoder for moving pictures, so what is checked is
 * the file itself: its size on disk, its size on screen and how long it plays.
 */
export function checkAnimated(info: AnimatedInfo | null, sizeBytes: number): WinkReject | null {
  if (!info) return 'unreadable';
  if (sizeBytes > CUSTOM_WINK_MAX_BYTES) return 'too_large';
  if (info.width > CUSTOM_WINK_MAX_SIDE || info.height > CUSTOM_WINK_MAX_SIDE) return 'too_wide';
  if (info.durationMs > CUSTOM_WINK_MAX_MS) return 'too_long';
  return null;
}

/** Whether a video is longer than a wink, so the person has to pick a stretch. */
export function videoNeedsCut(durationMs: number): boolean {
  return durationMs > CUSTOM_WINK_MAX_MS;
}

// ── The person's own winks, on this phone ────────────────────────────────────

/**
 * One wink in the person's library. Kept on this phone only, like the
 * recently used stickers: the file names are relative to the account's own
 * folder, so they survive the app's storage moving on an update.
 */
export type SavedWink = {
  id: string;
  /** File name inside the account's wink folder. */
  file: string;
  /** A still frame for the tray, for a video. */
  thumb?: string;
  mime: CustomWinkMime;
  w: number;
  h: number;
  ms: number;
  bytes: number;
  name?: string;
  createdAt: number;
};

/** The folder for one account's winks. A wink made under one login is never offered under another. */
export function winkFolderName(userId: string | null | undefined): string | null {
  if (!userId) return null;
  const safe = userId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return safe ? `winks-${safe}` : null;
}

const SAFE_FILE = /^[a-zA-Z0-9_.-]{1,80}$/;

/** Reads the saved list back, dropping anything that is not the right shape. */
export function parseLibrary(raw: string | null | undefined): SavedWink[] {
  if (!raw) return [];
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];
  const out: SavedWink[] = [];
  for (const item of value as Record<string, unknown>[]) {
    if (!item || typeof item !== 'object') continue;
    if (typeof item.id !== 'string' || typeof item.file !== 'string' || !SAFE_FILE.test(item.file)) continue;
    if (!isCustomWinkMime(item.mime)) continue;
    if (!isInt(item.w, 1, 4096) || !isInt(item.h, 1, 4096)) continue;
    if (!isInt(item.ms, 0, CUSTOM_WINK_MAX_MS) || !isInt(item.bytes, 1, CUSTOM_WINK_MAX_BYTES)) continue;
    if (typeof item.createdAt !== 'number') continue;
    const name = cleanWinkName(item.name);
    out.push({
      id: item.id,
      file: item.file,
      ...(typeof item.thumb === 'string' && SAFE_FILE.test(item.thumb) ? { thumb: item.thumb } : {}),
      mime: item.mime,
      w: item.w,
      h: item.h,
      ms: item.ms,
      bytes: item.bytes,
      ...(name ? { name } : {}),
      createdAt: item.createdAt,
    });
  }
  return out;
}

/** Newest first, so the one just made is the first in the tray. */
export function addToLibrary(list: readonly SavedWink[], wink: SavedWink): SavedWink[] {
  if (list.length >= CUSTOM_WINKS_CAP) throw new WinkPrepareError('library_full');
  return [wink, ...list.filter((w) => w.id !== wink.id)];
}

export function removeFromLibrary(list: readonly SavedWink[], id: string): SavedWink[] {
  return list.filter((w) => w.id !== id);
}

/** The body of a message that sends a made wink. */
export function customWinkBody(ref: CustomWinkRef): string {
  return JSON.stringify({ kind: 'wink', custom: ref });
}

/**
 * The copy of a made wink that goes with a report, when the person agrees to
 * send copies. It is what a moderator needs to open the file: where it is and
 * its key. Nothing goes unless the report screen's consent is given.
 */
export function winkEvidenceText(ref: CustomWinkRef, label: string): string {
  const seconds = ref.ms > 0 ? ` · ${(ref.ms / 1000).toFixed(1)} s` : '';
  const name = ref.name ? ` "${ref.name}"` : '';
  return `[${label}${name} · ${ref.mime}${seconds}] ${ref.url}#key=${ref.key}&nonce=${ref.nonce}`;
}
