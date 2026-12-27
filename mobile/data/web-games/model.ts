import { toLab, toRgba } from '@/data/color-math';
import { readBoards, type Board } from '@/data/creations/manifest';
import { isCreationId } from '@/data/creations/model';
import { threadOf } from '@/data/creations/thread';
import type { MessageAttachment } from '@/data/mock';

/**
 * Games that run in a closed page (#753), as data: what the server tells of
 * them, what one leaves in a message, and which picture stands for one in the
 * theme in force. Pure.
 *
 * The same picture is the card in a chat, the first thing seen when the game
 * opens and its page in the yard. Over it the app draws one line, from start to
 * end: what was done, a shot or a flight. The line is all a game can put in a
 * chat, so no game can put a picture of its own there.
 */
export type Line = readonly (readonly [x: number, y: number])[];

export type WebGame = {
  id: string;
  release: string;
  name: string;
  about: { pt: string; en: string };
  /** Where its files are. Nothing outside it is the game's. */
  url: string;
  page: string;
  /** The name of the pictures, with {hue} and {scheme} in it. */
  cover: string;
  /** Drawn over the cover of an invitation. */
  line: Line;
  landscape: boolean;
  ageRating: string;
  /** What is downloaded to play. */
  size: number;
  /** Of a creator's: which version it is, and where it is from when it is not the one of the gallery. */
  build?: string;
  channel?: 'beta' | 'dev';
  /** The permissions that it has in its manifest. What it did not ask for there, it cannot have. */
  asks: readonly string[];
  /** How many can play at once, on their own phones. One, when it does not ask for rooms. */
  seats: number;
  boards: readonly Board[];
  /** Who made it, when it is not one of ours. */
  by?: string;
  /** The name of the box of what it keeps, when it is not its id: one from a computer must not write over what somebody has. */
  keeps?: string;
};

/**
 * What a message says of a game: which, and what was done in it. An invitation is
 * only the first. `table`: it was opened in this chat, and is a way in for as long
 * as it is there. An app that does not know tables opens the game by itself.
 */
export type WebPlay = { id: string; title?: string; text?: string; line?: Line; data?: unknown; table?: string };

const FILE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
/** Of the hash of the content, which the server puts in the address. */
const FOLDER = /^https?:\/\/[^/?#\\]+\/g\/[a-z0-9.-]+\/[a-f0-9]+(-[a-z0-9]+)?\/$/;
const TABLE = /^[a-f0-9-]{36}$/;
const LINE_MOST = 64;
/** What a game may leave in a message, as JSON. It goes encrypted with the rest of it. */
export const DATA_MOST = 4096;
const TITLE_MOST = 40;
const TEXT_MOST = 60;

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/** One line of plain words: nothing that breaks it, hides or turns around what comes next. */
const words = (v: unknown, most: number): string | undefined => {
  if (!isText(v)) return undefined;
  const clean = v.replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').replace(/\s+/g, ' ').trim();
  return [...clean].slice(0, most).join('') || undefined;
};

/** Thousandths across and down. Null when it is no line. */
function readLine(raw: unknown): Line | null {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > LINE_MOST) return null;
  const line: [number, number][] = [];
  for (const at of raw) {
    if (!Array.isArray(at) || at.length !== 2 || !at.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
    line.push([Math.min(1000, Math.max(0, Math.round(at[0]))), Math.min(1000, Math.max(0, Math.round(at[1])))]);
  }
  return line;
}

/** How many play at once in a game with these permissions. */
export const seatsIn = (asks: readonly string[], players: unknown): number => {
  const max = (players as { max?: unknown } | null | undefined)?.max;
  return asks.includes('rooms') && typeof max === 'number' && max >= 1 ? Math.min(8, Math.floor(max)) : 1;
};

/** The games of the server's answer that this app can open. */
export function readWebGames(raw: unknown, api: string): WebGame[] {
  const list = (raw as { games?: unknown } | null | undefined)?.games;
  if (!Array.isArray(list)) return [];
  return list.flatMap((it) => {
    const g = it as Record<string, unknown> | null;
    const about = g?.about as { pt?: unknown; en?: unknown } | null | undefined;
    const name = words(g?.name, TITLE_MOST);
    const cover = typeof g?.cover === 'string' ? g.cover : '';
    if (!g || !name || !isCreationId(g.id) || typeof g.url !== 'string') return [];
    if (!isText(about?.pt) || !isText(about?.en) || typeof g.entry !== 'string' || !FILE.test(g.entry)) return [];
    if (!FILE.test(cover.replace('{hue}', 'x').replace('{scheme}', 'x'))) return [];
    const url = g.url.startsWith('/') ? api.replace(/\/+$/, '') + g.url : g.url;
    if (!FOLDER.test(url)) return [];
    const asks = Array.isArray(g.permissions) ? g.permissions.filter((p): p is string => typeof p === 'string') : [];
    return [{
      id: g.id,
      release: String(g.release ?? ''),
      name,
      about: { pt: about.pt, en: about.en },
      url,
      page: url + g.entry,
      cover,
      // One that drew no thread of its own has the one that its name gives.
      line: readLine(g.line) ?? threadOf(g.id),
      landscape: g.orientation === 'landscape',
      ageRating: isText(g.age_rating) ? g.age_rating : '',
      size: Number(g.size) || 0,
      asks,
      seats: seatsIn(asks, g.players),
      boards: readBoards(g.leaderboards),
    }];
  });
}

/** The pages of the house that are no games, like the mirror of the character. They have no cover, and nobody asks for one. */
export function readHousePages(raw: unknown, api: string): WebGame[] {
  const pages = (raw as { pages?: unknown } | null | undefined)?.pages;
  return Array.isArray(pages) ? readWebGames({ games: pages.map((p) => ({ ...(p as object), cover: 'none.webp' })) }, api) : [];
}

const jsonOf = (v: unknown): string | null => {
  try {
    return JSON.stringify(v) ?? null;
  } catch {
    return null;
  }
};

/** What a message says was played, or null when it says nothing that can be opened. */
export function readPlay(raw: unknown): WebPlay | null {
  const p = raw as Partial<WebPlay> | null | undefined;
  if (!isCreationId(p?.id)) return null;
  const play: WebPlay = { id: p.id };
  const title = words(p.title, TITLE_MOST);
  const text = words(p.text, TEXT_MOST);
  const line = readLine(p.line);
  if (title) play.title = title;
  if (text) play.text = text;
  if (line) play.line = line;
  if (typeof p.table === 'string' && TABLE.test(p.table)) play.table = p.table;
  if (p.data !== undefined && (jsonOf(p.data)?.length ?? Infinity) <= DATA_MOST) play.data = p.data;
  return play;
}

/** The play a message brings, or null when it is any other message. */
export function webPlayOf(attachment: MessageAttachment | undefined): WebPlay | null {
  return attachment?.kind === 'game' && attachment.game === 'web' ? readPlay(attachment.web) : null;
}

/** The card a game asks to send, as it goes in the message. Null when it cannot. */
export function packPlay(id: string, card: unknown): WebPlay | null {
  const c = card as { title?: unknown; data?: unknown } | null | undefined;
  if (!c || !isText(c.title)) return null;
  // A game cannot say that there is a table.
  const play = readPlay({ ...c, id, table: undefined });
  // Without its data the friend would open something else.
  if (!play || (c.data !== undefined && play.data === undefined)) return null;
  return play;
}

/** The first of the twelve pictures is in the violet of the house, and the others follow every thirty degrees (games/covers.mjs). */
const HOUSE = 285;

/** A picture in the colour closest to a theme's, where there is one for each. One without {hue} and {scheme} is the same in all of them. */
export function coverIn(cover: string, main: string, dark: boolean): string {
  const [, a, b] = toLab(main);
  const plain = Math.hypot(a, b) < 0.04 || !toRgba(main)[3];
  const turn = (((Math.atan2(b, a) * 180) / Math.PI - HOUSE) % 360 + 360) % 360;
  const hue = plain ? 'n' : String(Math.round(turn / 30) % 12);
  return cover.replace('{hue}', hue).replace('{scheme}', dark ? 'dark' : 'light');
}

/** The picture of a game in the colour closest to a theme's. */
export const coverFor = (game: Pick<WebGame, 'url' | 'cover'>, main: string, dark: boolean): string => game.url + coverIn(game.cover, main, dark);

/** A cover is as tall as a phone. */
export const COVER_SHAPE = 9 / 19.5;
/** Where what a card or a tile shows of it begins. Games are told to put what matters from there down. */
export const COVER_CUT = 0.36;

export type Drawn = { d: string; length: number; start: { x: number; y: number }; end: { x: number; y: number } };

/** A line over a cover of `w` by `h` that is seen from `top` down: a path, with its corners rounded off. */
export function drawnLine(line: Line, w: number, h: number, top = 0): Drawn {
  const at = line.map(([x, y]) => ({ x: (x / 1000) * w, y: (y / 1000) * h - top }));
  const n = (v: number) => String(Math.round(v * 10) / 10);
  let d = `M${n(at[0].x)} ${n(at[0].y)}`;
  let length = 0;
  for (let i = 1; i < at.length; i++) {
    length += Math.hypot(at[i].x - at[i - 1].x, at[i].y - at[i - 1].y);
    if (i === at.length - 1) d += `L${n(at[i].x)} ${n(at[i].y)}`;
    else d += `Q${n(at[i].x)} ${n(at[i].y)} ${n((at[i].x + at[i + 1].x) / 2)} ${n((at[i].y + at[i + 1].y) / 2)}`;
  }
  return { d, length, start: at[0], end: at[at.length - 1] };
}
