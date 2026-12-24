import { EMOJI_CATALOGUE } from './emoji-catalogue';

/**
 * The emojis of the panel under the composer: grouped, with each skin tone
 * behind the one it belongs to, and what writing or taking one away does to
 * the text. The catalogue is the same one reactions are picked from.
 */

export type EmojiGroupId = 'faces' | 'people' | 'nature' | 'food' | 'travel' | 'activities' | 'objects' | 'symbols' | 'flags';
export type EmojiRow = { head: EmojiGroupId | 'recent'; emojis?: undefined } | { head?: undefined; emojis: readonly string[] };
export type Cursor = { start: number; end: number };

const NAMES: Record<string, EmojiGroupId> = {
  'Smileys & Emotion': 'faces',
  'People & Body': 'people',
  'Animals & Nature': 'nature',
  'Food & Drink': 'food',
  'Travel & Places': 'travel',
  Activities: 'activities',
  Objects: 'objects',
  Symbols: 'symbols',
  Flags: 'flags',
};

/**
 * Emoji 16 and 17. Most phones in people's hands cannot draw them yet, and show
 * an empty box, to whoever sends one and to whoever gets it.
 */
export const TOO_NEW =
  /[\u{1FAE9}\u{1FAC6}\u{1FABE}\u{1FADC}\u{1FA89}\u{1FA8F}\u{1FADF}\u{1FAEA}\u{1FAEB}\u{1FAEF}\u{1FAF9}\u{1FAFA}\u{1FAC8}\u{1FACC}\u{1FACD}\u{1FADD}\u{1F6D8}\u{1F6D9}\u{1FA8A}-\u{1FA8E}]|\u{1F1E8}\u{1F1F6}/u;

type Book = { groups: { id: EmojiGroupId; emojis: string[] }[]; tones: Map<string, string[]> };
let book: Book | undefined;

/** Sorted out the first time it is asked for, and not while a conversation is opening. */
function sorted(): Book {
  if (book) return book;
  const all = EMOJI_CATALOGUE.filter((e) => !TOO_NEW.test(e.emoji));
  const plain = new Map(all.filter((e) => !e.name.includes('skin tone')).map((e) => [e.name, e.emoji]));
  /** "man: dark skin tone, beard" is a "man: beard", and "kiss: person, person, …" is a "kiss". */
  const baseOf = (name: string): string | undefined => {
    const [head, rest = ''] = name.split(': ');
    const what = rest.split(', ').filter((part) => !part.includes('skin tone'));
    return (what.length ? plain.get(`${head}: ${what.join(', ')}`) : undefined) ?? plain.get(head);
  };
  const tones = new Map<string, string[]>();
  const groups = new Map<EmojiGroupId, string[]>(Object.values(NAMES).map((id) => [id, []]));
  for (const { emoji, name, group } of all) {
    const base = name.includes('skin tone') ? baseOf(name) : undefined;
    if (!base) groups.get(NAMES[group])?.push(emoji);
    else if (tones.has(base)) tones.get(base)!.push(emoji);
    else tones.set(base, [emoji]);
  }
  book = { groups: [...groups].map(([id, emojis]) => ({ id, emojis })), tones };
  return book;
}

export const emojiGroups = () => sorted().groups;

const NONE: readonly string[] = [];
/** The same one in other skin tones, from light to dark. */
export const tonesOf = (emoji: string): readonly string[] => sorted().tones.get(emoji) ?? NONE;

/** The panel from top to bottom, and the row each group begins at. */
export function emojiRows(columns: number, recent: readonly string[]): { rows: EmojiRow[]; starts: { id: EmojiGroupId | 'recent'; row: number }[] } {
  const rows: EmojiRow[] = [];
  const starts: { id: EmojiGroupId | 'recent'; row: number }[] = [];
  const put = (id: EmojiGroupId | 'recent', emojis: readonly string[]) => {
    if (!emojis.length) return;
    starts.push({ id, row: rows.length });
    rows.push({ head: id });
    for (let i = 0; i < emojis.length; i += columns) rows.push({ emojis: emojis.slice(i, i + columns) });
  };
  put('recent', recent);
  for (const g of emojiGroups()) put(g.id, g.emojis);
  return { rows, starts };
}

/** Where each row begins, and at the end how tall they are together. */
export function rowTops(rows: readonly EmojiRow[], head: number, row: number): number[] {
  const tops = [0];
  for (const r of rows) tops.push(tops[tops.length - 1] + (r.head ? head : row));
  return tops;
}

/** The group at the top of what is seen, `y` down the list. */
export function groupAt(starts: readonly { id: EmojiGroupId | 'recent'; row: number }[], tops: readonly number[], y: number): EmojiGroupId | 'recent' {
  let at = starts[0].id;
  for (const s of starts) if (tops[s.row] <= y) at = s.id;
  return at;
}

const MOST_RECENT = 24;
export const withRecent = (list: readonly string[], emoji: string) => [emoji, ...list.filter((e) => e !== emoji)].slice(0, MOST_RECENT);

/** Where to write: the cursor, if it is still inside the text, or the end. */
function within(text: string, cursor: Cursor | null): Cursor {
  return cursor && cursor.end <= text.length ? cursor : { start: text.length, end: text.length };
}

export function insertAt(text: string, cursor: Cursor | null, piece: string): { text: string; cursor: number } {
  const { start, end } = within(text, cursor);
  return { text: text.slice(0, start) + piece + text.slice(end), cursor: start + piece.length };
}

let known: Set<string> | undefined;
/** The most characters one emoji is made of, with some to spare. */
const LONGEST = 40;
/** Goes with the letter before it: an accent, or what makes a sign an emoji. */
const HANGS = /[\u0300-\u036f\u200d\ufe0f]/;

/** How long the last thing in `text` is: an emoji can be made of many characters. */
function lastOne(text: string): number {
  known ??= new Set(EMOJI_CATALOGUE.map((e) => e.emoji));
  for (let n = Math.min(LONGEST, text.length); n > 1; n -= 1) if (known.has(text.slice(-n))) return n;
  let n = 1;
  while (n < text.length && HANGS.test(text[text.length - n])) n += 1;
  const low = text.charCodeAt(text.length - n);
  return low >= 0xdc00 && low <= 0xdfff && n < text.length ? n + 1 : n;
}

export function eraseAt(text: string, cursor: Cursor | null): { text: string; cursor: number } {
  const { start, end } = within(text, cursor);
  const from = start < end ? start : start - (start ? lastOne(text.slice(0, start)) : 0);
  return { text: text.slice(0, from) + text.slice(end), cursor: from };
}
