import { ROW_KINDS, type RowKind } from './kinds';
import type { ImportMeta, ImportPerson, ImportRow } from './pack';

/**
 * Asking before an imported conversation goes into a chat (#771).
 *
 * The other side gets a sealed message with a few lines to recognise it by. In
 * a chat of two, the other person says whether it is theirs. In a group, an
 * admin authorises it or not; an admin who imports has nobody to ask. Until
 * the yes, the import stays apart as an archive.
 *
 * What is sent says nothing the asker only keeps on their own phone: the names
 * they gave to people in WhatsApp stay out, and so does the chat's title when
 * it is one of those names.
 */

export type AskLine = {
  at: number;
  /** 'me' is who asks, 'you' the other one of two, an account id in a group. Null: someone with no account here. */
  from: 'me' | 'you' | string | null;
  kind: RowKind;
  text: string;
};

export type ImportAsk = {
  kind: 'import_request';
  group: boolean;
  /** Only a group's: everyone in it knows it. */
  title?: string;
  count: number;
  files: number;
  first: number;
  last: number;
  lines: AskLine[];
};

export type AskAnswers = { ours: number; notOurs: number; mine?: boolean };
export type AskState = 'waiting' | 'yes' | 'no';

/** One yes is enough, in a group too: only its admins answer, and any of them may. */
export const askState = (a: AskAnswers | undefined): AskState => (a && a.ours > 0 ? 'yes' : a && a.notOurs > 0 ? 'no' : 'waiting');

const FROM_START = 3;
const FROM_END = 5;
const MAX_LINES = 12;
const MAX_TEXT = 160;

function short(text: string): string {
  const letters = Array.from(text.trim());
  return letters.length > MAX_TEXT ? `${letters.slice(0, MAX_TEXT - 1).join('').trimEnd()}…` : letters.join('');
}

/** A few from the beginning and the last ones: words first, since a photo says little. */
export function pickLines(rows: ImportRow[]): ImportRow[] {
  const said = rows.filter((r) => r.sender >= 0 && r.kind !== 'deleted');
  const words = said.filter((r) => r.kind === 'text' && r.text.trim());
  const from = words.length ? words : said;
  return from.length <= FROM_START + FROM_END ? from : [...from.slice(0, FROM_START), ...from.slice(-FROM_END)];
}

export function buildAsk(
  rows: ImportRow[],
  about: { kind: 'direct' | 'group'; title: string; people: ImportPerson[]; files: number },
): ImportAsk {
  const group = about.kind === 'group';
  const from = (r: ImportRow): AskLine['from'] => {
    const p = about.people[r.sender];
    if (p?.me) return 'me';
    return group ? (p?.userId ?? null) : 'you';
  };
  return {
    kind: 'import_request',
    group,
    ...(group ? { title: about.title } : {}),
    count: rows.length,
    files: about.files,
    first: rows[0].at,
    last: rows[rows.length - 1].at,
    lines: pickLines(rows).map((r) => ({ at: r.at, from: from(r), kind: r.kind, text: short(r.text) })),
  };
}

const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 8.64e15;
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** Read a request that came from someone else's phone. Null when it is not one. */
export function parseAsk(body: string | null | undefined): ImportAsk | null {
  let v: Partial<ImportAsk> | null;
  try {
    v = JSON.parse(body ?? '') as Partial<ImportAsk> | null;
  } catch {
    return null;
  }
  if (!v || v.kind !== 'import_request' || !isCount(v.count) || !isTime(v.first) || !isTime(v.last) || !Array.isArray(v.lines)) return null;
  const lines = (v.lines as Partial<AskLine>[]).flatMap((l): AskLine[] =>
    l && isTime(l.at) && typeof l.text === 'string'
      ? [
          {
            at: l.at,
            from: typeof l.from === 'string' ? l.from : null,
            kind: (ROW_KINDS as readonly unknown[]).includes(l.kind) ? l.kind! : 'text',
            text: short(l.text),
          },
        ]
      : [],
  );
  return {
    kind: 'import_request',
    group: v.group === true,
    ...(typeof v.title === 'string' && v.title.trim() ? { title: short(v.title) } : {}),
    count: v.count,
    files: isCount(v.files) ? v.files : 0,
    first: v.first,
    last: v.last,
    lines: lines.slice(0, MAX_LINES),
  };
}

/** What the asker keeps of a request, sealed with the import. */
export type AskRecord = {
  chatId: string;
  /** Null until it is sent. */
  messageId: number | null;
  /** Sent again with it, so that a repeat is the same message. */
  token: string;
  /** `refused`: the chat does not take it, and asking again by itself would not help. */
  answer: AskState | 'refused';
  /** What to send, while it was not. */
  draft?: ImportAsk;
};

/** What an answer, or the request having been deleted, makes of an import. The same object when nothing changed. */
export function settle(meta: ImportMeta, got: { ours: number; not_ours: number } | undefined): ImportMeta {
  const ask = meta.ask;
  if (!ask || ask.messageId === null) return meta;
  if (!got) {
    // A yes was given and stands. Without one there is nothing left to wait for.
    if (ask.answer === 'yes') return meta;
    const { ask: _, ...rest } = meta;
    return { ...rest, chatId: null };
  }
  const answer = askState({ ours: got.ours, notOurs: got.not_ours });
  const chatId = answer === 'yes' ? ask.chatId : null;
  return answer === ask.answer && chatId === meta.chatId ? meta : { ...meta, chatId, ask: { ...ask, answer } };
}
