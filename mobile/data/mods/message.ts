import { isCreationId, isRaw, RELEASE } from '@/data/creations/model';
import { oneLine } from '@/data/plain-words';

/**
 * What a message says of the mod that it was made with (docs/tech/creators.md, 7.4).
 * It goes sealed beside the words, so an app that knows nothing of mods shows the
 * words. It comes from another phone, and is read as somebody else's word. Pure.
 */
export type ModRef = {
  id: string;
  v: string;
  /** The name of the mod, for whoever does not have it. An app that has it says the one that was reviewed. */
  n: string;
  /** The type of message, of the mod itself. Without it these are plain words that the mod sent. */
  t?: string;
  d?: unknown;
  /** What the mod knows this message by: the same on every phone, from before it is sent. */
  k?: string;
};

const TYPE = /^[a-z0-9_-]{1,32}$/;
const KEY = /^[a-z0-9]{8,24}$/;
const DATA_MOST = 16 * 1024;

export function readModRef(raw: unknown): ModRef | null {
  if (!isRaw(raw) || !isCreationId(raw.id) || typeof raw.v !== 'string' || !RELEASE.test(raw.v)) return null;
  const n = oneLine(raw.n, 40);
  if (!n) return null;
  const words = { id: raw.id, v: raw.v, n };
  if (raw.t === undefined) return words;
  if (typeof raw.t !== 'string' || !TYPE.test(raw.t) || typeof raw.k !== 'string' || !KEY.test(raw.k)) return null;
  const d = raw.d ?? null;
  return JSON.stringify(d).length > DATA_MOST ? null : { ...words, t: raw.t, d, k: raw.k };
}
