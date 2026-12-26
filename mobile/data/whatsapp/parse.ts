/**
 * Reading the text WhatsApp exports (#771).
 *
 * There is no specification, and the file follows the phone's language: the
 * date may be 31/12/23, 12/31/23, 31.12.2023 or 2023-12-31, the clock may have
 * 12 hours, and "photo not included" is a sentence in whatever language the
 * phone was in. What does not change is the shape of a line:
 *
 *   Android   31/12/23, 21:45 - Ana: Boa noite
 *   iPhone    [31/12/23, 21:45:10] Ana: Boa noite
 *
 * A line without that start continues the message above it.
 *
 * Pure, with nothing from React Native, so each rule can be tested on its own.
 */

export type MissingKind = 'image' | 'video' | 'audio' | 'gif' | 'sticker' | 'document' | 'contact' | 'media';

export type ParsedMessage = {
  /** Milliseconds, on this phone's clock: the file does not say its time zone. */
  at: number;
  /** Null for a notice of the conversation itself. */
  sender: string | null;
  text: string;
  kind: 'text' | 'system' | 'file' | 'missing' | 'deleted';
  /** The name of the attachment, as it is in the archive. */
  file?: string;
  missing?: MissingKind;
  edited?: boolean;
};

export type ParsedChat = {
  messages: ParsedMessage[];
  /** Who wrote, most messages first. */
  people: { name: string; count: number }[];
  /** From a phone with Android or an iPhone, which changes where to look for things. */
  from: 'android' | 'iphone';
};

type DateOrder = 'dmy' | 'mdy' | 'ymd';

// Marks that say which way the text runs. WhatsApp puts one before what it
// wrote itself (a notice, an attachment), which is how those are told apart.
const MARK = '\u200e';
const INVISIBLE_AHEAD = /^[\ufeff\u200e\u200f\u202a-\u202e\u2066-\u2069]+/;

/** Where the digits of other scripts start. */
const ZEROS = [0x660, 0x6f0, 0x966, 0x9e6, 0xe50];

function plainDigits(s: string): string {
  return /[^\x20-\x7e]/.test(s)
    ? [...s]
        .map((c) => {
          const cp = c.codePointAt(0)!;
          const zero = ZEROS.find((z) => cp >= z && cp <= z + 9);
          return zero === undefined ? c : String(cp - zero);
        })
        .join('')
        .replace(/[\u00a0\u202f\u2009]/g, ' ')
        .replace(/[\u200e\u200f]/g, '')
    : s;
}

const AMPM = '[aApP]\\.?\\s?[mM]\\.?|上午|下午|凌晨|早上|中午|晚上|오전|오후|ص|م|पूर्वाह्न|अपराह्न';
const DATE = '(\\d{1,4})\\s?[./-]\\s?(\\d{1,2})\\s?[./-]\\s?(\\d{1,4})\\.?';
const TIME = `(?:(${AMPM})\\s?)?(\\d{1,2})(?:[:.]|\\s?h\\s?)(\\d{2})(?:\\s?min)?(?:[:.\\s](\\d{2})(?:\\s?s)?)?(?:\\s?(${AMPM}))?`;
const IPHONE = new RegExp(`^\\[${DATE},?\\s+${TIME}\\]\\s?`);
const ANDROID = new RegExp(`^${DATE},?\\s+${TIME}\\s+[-–]\\s`);
/** No header is longer; measuring only the start keeps a long message cheap. */
const HEAD = 48;

const PM = /^(p|下午|中午|晚上|오후|م|अपराह्न)/i;

type Header = { d: [number, number, number]; h: number; mi: number; s: number; rest: string; from: 'android' | 'iphone' };

function header(line: string): Header | null {
  const clean = line.replace(INVISIBLE_AHEAD, '');
  const c = clean.charCodeAt(0);
  // '[' or a digit, in any script; everything else is not a start.
  if (c !== 0x5b && !(c >= 0x30 && c <= 0x39) && c < 0x600) return null;
  const head = plainDigits(clean.slice(0, HEAD));
  const from = head.startsWith('[') ? 'iphone' : 'android';
  const m = (from === 'iphone' ? IPHONE : ANDROID).exec(head);
  if (!m) return null;
  let h = Number(m[5]);
  const mi = Number(m[6]);
  const s = m[7] ? Number(m[7]) : 0;
  const half = m[4] ?? m[8];
  if (half) h = (h % 12) + (PM.test(half) ? 12 : 0);
  if (h > 23 || mi > 59 || s > 59) return null;
  // The cleaned head is as long as what it stands for only when nothing was
  // dropped from it, so the rest is found by the closing mark instead.
  const close = from === 'iphone' ? clean.indexOf(']') + 1 : clean.search(/\s[-–]\s/) + 3;
  return {
    d: [Number(m[1]), Number(m[2]), Number(m[3])],
    h,
    mi,
    s,
    rest: from === 'iphone' ? clean.slice(close).replace(/^ /, '') : clean.slice(close),
    from,
  };
}

/** Which number is the day. The file never says, so the dates themselves have to. */
function dateOrder(headers: Header[], fallback: DateOrder): DateOrder {
  if (!headers.length) return fallback;
  if (headers.some((h) => h.d[0] > 31)) return 'ymd';
  const possible = (['dmy', 'mdy', 'ymd'] as const).filter((o) =>
    headers.every((h) => {
      const [y, mo, d] = pick(h.d, o);
      return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y >= 2009 && y <= 2100;
    }),
  );
  if (possible.length <= 1) return possible[0] ?? fallback;
  // A conversation goes forward: the reading that jumps back least is right.
  let best: DateOrder = possible.includes(fallback) ? fallback : possible[0];
  let least = Infinity;
  for (const o of [best, ...possible.filter((x) => x !== best)]) {
    let back = 0;
    let before = -Infinity;
    for (const h of headers) {
      const [y, mo, d] = pick(h.d, o);
      const day = y * 372 + mo * 31 + d;
      if (day < before) back++;
      before = day;
    }
    if (back < least) {
      least = back;
      best = o;
    }
  }
  return best;
}

function pick(d: [number, number, number], order: DateOrder): [number, number, number] {
  const year = (y: number) => (y < 100 ? 2000 + y : y);
  if (order === 'ymd') return [year(d[0]), d[1], d[2]];
  if (order === 'mdy') return [year(d[2]), d[0], d[1]];
  return [year(d[2]), d[1], d[0]];
}

// ── What WhatsApp wrote in place of something ─────────────────────────────

const OMITTED =
  /(omitted|omitid[oa]s?|ocultad[oa]s?|ocult[oa]s?|não revelad[oa]s?|excluíd[oa]s?|omis(?:es?)?|omess[oai]|ausgeschlossen|weggelassen|weggelaten|pominięto|utelatt|udeladt|utelämnad|dahil edilmedi|без вложений|опущен[оа]?|пропущено|disertakan|省略|略過|忽略|제외됨|تم استبعاد|छोड़ा गया|छोड़ा हुआ)/i;

const KINDS: [RegExp, MissingKind][] = [
  [/gif/i, 'gif'],
  [/stick|figur|autocol|pegatin/i, 'sticker'],
  [/v[ií]d|видео/i, 'video'],
  [/[aá]ud|voz|voice|sprach|аудио/i, 'audio'],
  [/imag|imma|bild|foto|photo|изображ/i, 'image'],
  [/doc|dok|докум/i, 'document'],
  [/conta|kontakt|контакт/i, 'contact'],
];

function missingKind(s: string): MissingKind {
  return KINDS.find(([re]) => re.test(s))?.[1] ?? 'media';
}

const DELETED = new Set(
  [
    'This message was deleted',
    'You deleted this message',
    'This message was deleted by admin',
    'Esta mensagem foi apagada',
    'Esta mensagem foi eliminada',
    'Mensagem apagada',
    'Mensagem eliminada',
    'Apagou esta mensagem',
    'Eliminou esta mensagem',
    'Você apagou esta mensagem',
    'Se eliminó este mensaje',
    'Este mensaje fue eliminado',
    'Eliminaste este mensaje',
    'Ce message a été supprimé',
    'Vous avez supprimé ce message',
    'Diese Nachricht wurde gelöscht',
    'Du hast diese Nachricht gelöscht',
    'Questo messaggio è stato eliminato',
    'Hai eliminato questo messaggio',
  ].map((s) => s.toLowerCase()),
);

const EDITED = /\s*\u200e?<\u200e?([^<>\n]{6,60})>\s*$/;
const EDIT_WORD = /edit|modific|modifié|bearbeitet|bewerkt|düzenlen|изменен/i;

/** iPhone: `<attached: 00000012-PHOTO-2023-12-31-21-45-10.jpg>`, in any language. */
const ATTACHED = /\u200e?<\u200e?[^<>:\n]{2,40}:\s?([^<>\n]+\.[A-Za-z0-9]{1,5})>/;
/** Android: `IMG-20231231-WA0001.jpg (file attached)`, alone on the first line. */
const ATTACHED_ANDROID = /^\u200e?([^\n]{1,200}\.[A-Za-z0-9]{1,5}) \([^()\n]{4,40}\)$/;
/** The names WhatsApp gives to what goes through it. */
const OWN_NAME = /^[A-Z]{3}-\d{8}-WA\d{4,}\./;
const ATTACHED_WORD = /attach|anexad|adjunt|joint|angehängt|allegat|bijgevoegd|archivo|ficheiro|arquivo|fichier|datei|файл/i;

export const plainName = (name: string) => (name.split('/').pop() ?? name).normalize('NFC').replace(/[\u200e\u200f]/g, '').trim();

const LONGEST_NAME = 100;

function split(rest: string): { sender: string | null; body: string } {
  const m = /^([^\n]{1,140}?):(?: |$)/.exec(rest);
  if (!m) return { sender: null, body: rest };
  const name = m[1].replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/^~\s?/, '').trim();
  // A notice may hold a colon too ("Ana changed the subject to “Trip: Lisbon”").
  if (!name || name.length > LONGEST_NAME || /["“”«»„]/.test(name)) return { sender: null, body: rest };
  return { sender: name, body: rest.slice(m[0].length) };
}

/**
 * Read a whole export. `files` are the names in the archive, when there was
 * one: an attachment is then recognised whatever the language. `region` is the
 * phone's, for dates that could be read either way.
 */
export function parseExport(text: string, opts: { files?: Iterable<string>; dayFirst?: boolean } = {}): ParsedChat {
  const files = new Map<string, string>();
  for (const f of opts.files ?? []) files.set(plainName(f), f);
  const lines = text.replace(/\r\n?/g, '\n').split('\n');

  const heads: Header[] = [];
  const bodies: string[] = [];
  for (const line of lines) {
    const h = header(line);
    if (h && (heads.length === 0 || h.from === heads[0].from)) {
      heads.push(h);
      bodies.push(h.rest);
    } else if (heads.length) {
      bodies[bodies.length - 1] += `\n${line}`;
    }
  }
  const order = dateOrder(heads, opts.dayFirst === false ? 'mdy' : 'dmy');
  const from = heads[0]?.from ?? 'android';

  const messages: ParsedMessage[] = [];
  /** How often a line that is only `<…>` comes back, for languages not listed above. */
  const bracketed = new Map<string, number>();
  for (const b of bodies) {
    const body = split(b).body.trim();
    if (/^<[^<>\n]{3,60}>$/.test(body)) bracketed.set(body, (bracketed.get(body) ?? 0) + 1);
  }

  heads.forEach((h, i) => {
    const [y, mo, d] = pick(h.d, order);
    const at = new Date(y, mo - 1, d, h.h, h.mi, h.s).getTime();
    if (!Number.isFinite(at)) return;
    const { sender, body: raw } = split(bodies[i].replace(/\n+$/, ''));
    messages.push(read({ at, sender, raw, from, files, bracketed }));
  });

  const count = new Map<string, number>();
  for (const m of messages) if (m.sender && m.kind !== 'system') count.set(m.sender, (count.get(m.sender) ?? 0) + 1);
  const people = [...count].map(([name, n]) => ({ name, count: n })).sort((a, b) => b.count - a.count);
  return { messages, people, from };
}

function read(o: {
  at: number;
  sender: string | null;
  raw: string;
  from: 'android' | 'iphone';
  files: Map<string, string>;
  bracketed: Map<string, number>;
}): ParsedMessage {
  const { at, sender, from, files } = o;
  let body = o.raw;
  if (sender === null) return { at, sender, text: tidy(body), kind: 'system' };

  let edited = false;
  const e = EDITED.exec(body);
  if (e && EDIT_WORD.test(e[1])) {
    edited = true;
    body = body.slice(0, e.index);
  }
  const base = { at, sender, ...(edited ? { edited: true } : {}) };

  // Attachments first: on an iPhone they carry the mark of a notice too.
  const own = ATTACHED.exec(body);
  if (own) {
    const caption = tidy(body.slice(0, own.index) + body.slice(own.index + own[0].length));
    return attachment(base, plainName(own[1]), caption, files);
  }
  const [first, ...rest] = body.split('\n');
  const a = ATTACHED_ANDROID.exec(first);
  if (a) {
    const name = plainName(a[1]);
    if (files.has(name) || OWN_NAME.test(name) || ATTACHED_WORD.test(first.slice(a[1].length))) {
      return attachment(base, name, tidy(rest.join('\n')), files);
    }
  }

  const said = tidy(body);
  // A photo to be seen once leaves its line with nothing on it.
  if (!said) return { ...base, text: '', kind: 'missing', missing: 'media' };
  const bare = said.replace(/[.!]$/, '').toLowerCase();
  if (DELETED.has(bare)) return { ...base, text: '', kind: 'deleted' };
  const inBrackets = /^<([^<>\n]{3,60})>$/.exec(said);
  if (inBrackets && (OMITTED.test(inBrackets[1]) || (o.bracketed.get(said) ?? 0) >= 3)) {
    return { ...base, text: '', kind: 'missing', missing: missingKind(inBrackets[1]) };
  }
  // iPhone: `‎image omitted`, and `Report.pdf • ‎2 pages ‎document omitted`.
  const last = body.lastIndexOf(MARK);
  if (last >= 0 && body.length - last < 60 && !body.slice(last).includes('\n') && OMITTED.test(body.slice(last))) {
    return { ...base, text: tidy(body.slice(0, last)).replace(/\s*•\s*$/, ''), kind: 'missing', missing: missingKind(body.slice(last)) };
  }
  // What WhatsApp says itself on an iPhone comes under a name, with the mark
  // in front. A place or a poll carries it too, and those someone sent.
  if (from === 'iphone' && body.startsWith(MARK) && !/https?:\/\//.test(body) && !body.includes('\n')) {
    return { at, sender, text: notice(body), kind: 'system' };
  }
  return { ...base, text: said, kind: 'text' };
}

function attachment(
  base: { at: number; sender: string; edited?: boolean },
  name: string,
  caption: string,
  files: Map<string, string>,
): ParsedMessage {
  if (files.has(name)) return { ...base, text: caption, kind: 'file', file: name };
  // Named, but not in the archive: it was left out, or the text came alone.
  return { ...base, text: caption, kind: 'missing', missing: kindOfFile(name) };
}

/**
 * "Voice call. ‎2 min" says two things with a mark between them. The second is
 * kept when it is how long it lasted, and not "Tap to call back".
 */
function notice(body: string): string {
  const [what, ...more] = body.split(MARK).map(tidy).filter(Boolean);
  const lasted = more.find((m) => /\d/.test(m) && m.length < 24);
  return lasted ? `${what.replace(/[.,]$/, '')} · ${lasted}` : what;
}

function tidy(s: string): string {
  return s.replace(/[\u200e\u200f\ufeff]/g, '').trim();
}

export type FileKind = 'image' | 'video' | 'audio' | 'gif' | 'sticker' | 'document' | 'contact';

const TYPES: Record<string, [FileKind, string]> = {
  jpg: ['image', 'image/jpeg'],
  jpeg: ['image', 'image/jpeg'],
  png: ['image', 'image/png'],
  heic: ['image', 'image/heic'],
  webp: ['sticker', 'image/webp'],
  gif: ['gif', 'image/gif'],
  mp4: ['video', 'video/mp4'],
  mov: ['video', 'video/quicktime'],
  '3gp': ['video', 'video/3gpp'],
  opus: ['audio', 'audio/ogg'],
  ogg: ['audio', 'audio/ogg'],
  m4a: ['audio', 'audio/mp4'],
  aac: ['audio', 'audio/aac'],
  mp3: ['audio', 'audio/mpeg'],
  amr: ['audio', 'audio/amr'],
  wav: ['audio', 'audio/wav'],
  vcf: ['contact', 'text/vcard'],
  pdf: ['document', 'application/pdf'],
};

function typeOf(name: string): [FileKind, string] {
  return TYPES[name.split('.').pop()?.toLowerCase() ?? ''] ?? ['document', 'application/octet-stream'];
}

export const kindOfFile = (name: string): FileKind => typeOf(name)[0];
export const mimeOfFile = (name: string): string => typeOf(name)[1];

/**
 * Who the conversation is with, from the name WhatsApp gave the file:
 * "WhatsApp Chat with Ana.txt", "Conversa do WhatsApp com Ana.zip",
 * "WhatsApp Chat - Ana.zip".
 */
export function titleFromFile(fileName: string): string | null {
  const base = plainName(fileName).replace(/\.(txt|zip)$/i, '').replace(/\s*\(\d+\)$/, '');
  if (!/whats\s?app/i.test(base)) return null;
  const m = /whats\s?app(?:[ -]?chat)?(?:\s-\s|.*?\s(?:with|com|con|avec|mit|met|med|with the group|с|z|dengan|ile)\s)(.+)$/i.exec(base);
  return m?.[1].trim() || null;
}

/** Whether a name is one WhatsApp gives to an export, before opening the file. */
export const looksExported = (fileName: string) => /whats\s?app/i.test(plainName(fileName)) && /\.(zip|txt)$/i.test(fileName);
