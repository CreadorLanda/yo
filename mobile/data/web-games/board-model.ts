import { isRaw, readWords, type Raw, type Words } from '@/data/creations/model';

/**
 * Boards (docs/tech/creators.md, 5.5), as the app reads them. What is on one is
 * what each phone said of itself. Pure.
 */
export type Scope = 'chat' | 'friends' | 'all';
export type Placed = { rank: number; userId: string; name: string; username: string; avatar: string; score: number; me: boolean };
export type Standing = {
  name: Words;
  ascending: boolean;
  unit: string;
  rows: Placed[];
  /** This person, also when they are too far down to be listed. */
  me: Placed | null;
};

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const text = (v: unknown) => (typeof v === 'string' ? v : '');

function readPlaced(raw: unknown): Placed | null {
  if (!isRaw(raw) || !isNumber(raw.rank) || !isNumber(raw.score)) return null;
  return {
    rank: raw.rank,
    userId: text(raw.user_id),
    name: text(raw.name) || text(raw.username),
    username: text(raw.username),
    avatar: text(raw.avatar),
    score: raw.score,
    me: raw.me === true,
  };
}

export function readStanding(raw: unknown): Standing | null {
  if (!isRaw(raw) || !isRaw(raw.board)) return null;
  const board: Raw = raw.board;
  const name = readWords(board.name, 40);
  if (!name) return null;
  return {
    name,
    ascending: board.order === 'asc',
    unit: text(board.unit).slice(0, 12),
    rows: (Array.isArray(raw.rows) ? raw.rows : []).flatMap((r) => readPlaced(r) ?? []),
    me: readPlaced(raw.me),
  };
}

/** What is told to a game of the result it sent. */
export function readKept(raw: unknown): { best: number; rank?: number; new: boolean } | null {
  if (!isRaw(raw) || !isNumber(raw.best)) return null;
  return { best: raw.best, ...(isNumber(raw.rank) ? { rank: raw.rank } : {}), new: raw.new === true };
}

/** Times are kept in ms and read in seconds. Anything else is a number with what it counts. */
export function scoreWords(score: number, unit: string, lang: string): string {
  const say = (n: number, most: number) => n.toLocaleString(lang, { maximumFractionDigits: most });
  if (unit !== 'ms') return unit ? `${say(score, 2)} ${unit}` : say(score, 2);
  const minutes = Math.floor(score / 60_000);
  const seconds = (score % 60_000) / 1000;
  if (!minutes) return `${say(seconds, 2)} s`;
  return `${minutes}:${String(Math.floor(seconds)).padStart(2, '0')}`;
}
