/**
 * WhatsApp-style inline + block text formatting (#434).
 *
 * Plaintext markers in message text; no server change; E2EE unaffected.
 *
 *   *bold*   _italic_   ~strikethrough~   `inline code`   ```monospace```
 *   > quote      - bullet / * bullet      1. numbered list
 *
 * Markers only apply at word boundaries, like WhatsApp: `2*3*4` stays as
 * typed. Inside a marker, the content may not start or end with whitespace,
 * and (except ```monospace```) may not contain newlines.
 */

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'bold'; kids: Inline[] }
  | { t: 'italic'; kids: Inline[] }
  | { t: 'strike'; kids: Inline[] }
  | { t: 'code'; v: string } // `inline`
  | { t: 'monospace'; v: string }; // ```block-style```

export type Block =
  | { t: 'para'; kids: Inline[] }
  | { t: 'quote'; kids: Inline[] }
  | { t: 'ul'; items: Inline[][] }
  | { t: 'ol'; items: Inline[][]; start: number };

const WORD = /[A-Za-z0-9_]/;
const SPACE = /\s/;

function boundaryBefore(src: string, i: number): boolean {
  const prev = i === 0 ? '' : src[i - 1];
  return prev === '' || !WORD.test(prev);
}

function boundaryAfter(src: string, i: number): boolean {
  const next = i >= src.length ? '' : src[i];
  return next === '' || !WORD.test(next);
}

/**
 * Find the next closing `marker` for `openAt`. Content may not start/end
 * with whitespace; newlines are rejected unless `multiline`.
 */
function findClose(src: string, from: number, marker: string, multiline: boolean): number {
  let j = src.indexOf(marker, from + marker.length);
  while (j !== -1) {
    const content = src.slice(from + marker.length, j);
    const okContent =
      content.length > 0 &&
      !SPACE.test(content[0]) &&
      !SPACE.test(content[content.length - 1]) &&
      (multiline || !content.includes('\n'));
    if (okContent && boundaryAfter(src, j + marker.length)) return j;
    j = src.indexOf(marker, j + marker.length);
  }
  return -1;
}

/** Parse inline formatting inside `src`. */
export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let buf = '';
  let i = 0;

  const flush = () => {
    if (buf) out.push({ t: 'text', v: buf });
    buf = '';
  };

  while (i < src.length) {
    const rest = src.slice(i);
    let marker = '';
    let kind: 'bold' | 'italic' | 'strike' | 'code' | 'monospace' | null = null;
    let multiline = false;

    if (rest.startsWith('```')) { marker = '```'; kind = 'monospace'; multiline = true; }
    else if (rest.startsWith('*')) { marker = '*'; kind = 'bold'; }
    else if (rest.startsWith('_')) { marker = '_'; kind = 'italic'; }
    else if (rest.startsWith('~')) { marker = '~'; kind = 'strike'; }
    else if (rest.startsWith('`')) { marker = '`'; kind = 'code'; }

    if (kind && marker) {
      const openOk =
        boundaryBefore(src, i) &&
        i + marker.length < src.length &&
        !SPACE.test(src[i + marker.length]) &&
        // don't read ```...``` as ` + `...`; ``` checked first anyway
        (marker !== '`' || src[i + 1] !== '`');
      if (openOk) {
        const close = findClose(src, i, marker, multiline);
        if (close !== -1) {
          flush();
          const inner = src.slice(i + marker.length, close);
          if (kind === 'code') out.push({ t: 'code', v: inner });
          else if (kind === 'monospace') out.push({ t: 'monospace', v: inner });
          else out.push({ t: kind, kids: parseInline(inner) });
          i = close + marker.length;
          continue;
        }
      }
    }
    buf += src[i];
    i++;
  }
  flush();
  return out;
}

/** Parse a message into blocks. Quotes, bullets and numbered lists are line-based. */
export function parseBlocks(src: string): Block[] {
  const blocks: Block[] = [];
  let quoteBuf: string[] = [];
  let ulBuf: Inline[][] = [];
  let olBuf: Inline[][] = [];
  let olStart = 1;
  let paraBuf: string[] = [];

  const flushPara = () => {
    if (paraBuf.length) blocks.push({ t: 'para', kids: parseInline(paraBuf.join('\n')) });
    paraBuf = [];
  };
  const flushQuote = () => {
    if (quoteBuf.length) blocks.push({ t: 'quote', kids: parseInline(quoteBuf.join('\n')) });
    quoteBuf = [];
  };
  const flushUl = () => {
    if (ulBuf.length) blocks.push({ t: 'ul', items: ulBuf });
    ulBuf = [];
  };
  const flushOl = () => {
    if (olBuf.length) blocks.push({ t: 'ol', items: olBuf, start: olStart });
    olBuf = [];
  };
  const flush = () => { flushPara(); flushQuote(); flushUl(); flushOl(); };

  for (const line of src.split('\n')) {
    const quote = /^\s*>\s?(.*)$/.exec(line);
    const ul = /^\s*(?:-|\*)\s+(.*)$/.exec(line);
    const ol = /^\s*(\d+)\.\s+(.*)$/.exec(line);
    const blank = line.trim() === '';

    if (quote && !(ul || ol)) {
      flushPara(); flushUl(); flushOl();
      quoteBuf.push(quote[1]);
    } else if (ul && !(quote || ol)) {
      // `* ` bullet; `*x*` doesn't match `\s+` after `*`.
      flushPara(); flushQuote(); flushOl();
      ulBuf.push(parseInline(ul[1]));
    } else if (ol && !(quote || ul)) {
      flushPara(); flushQuote(); flushUl();
      if (!olBuf.length) olStart = Number(ol[1]) || 1;
      olBuf.push(parseInline(ol[2]));
    } else if (blank) {
      flush();
    } else {
      flushQuote(); flushUl(); flushOl();
      paraBuf.push(line);
    }
  }
  flush();
  return blocks;
}

function inlinePlain(kids: Inline[]): string {
  return kids
    .map((k) => {
      switch (k.t) {
        case 'text': return k.v;
        case 'bold': case 'italic': case 'strike': return inlinePlain(k.kids);
        case 'code': case 'monospace': return k.v;
      }
    })
    .join('');
}

/** Remove formatting markers; rendered content, lists stripped, quotes stripped. */
export function stripFormatting(src: string): string {
  return parseBlocks(src)
    .map((b) => {
      switch (b.t) {
        case 'para': case 'quote': return inlinePlain(b.kids);
        case 'ul': return b.items.map((it) => '• ' + inlinePlain(it)).join('\n');
        case 'ol': return b.items.map((it, n) => `${b.start + n}. ` + inlinePlain(it)).join('\n');
      }
    })
    .join('\n')
    .trim();
}

/**
 * Wrap `start..end` in `marker`, returning new text + selection inside the
 * markers. Empty selection inserts `marker`+`marker` ready to type between.
 */
export function wrapSelection(
  text: string,
  start: number,
  end: number,
  marker: string,
): { text: string; selectionStart: number; selectionEnd: number } {
  const a = Math.max(0, Math.min(start, end, text.length));
  const b = Math.max(0, Math.min(Math.max(start, end), text.length));
  const selected = text.slice(a, b);
  const before = text.slice(0, a);
  const after = text.slice(b);
  return {
    text: `${before}${marker}${selected}${marker}${after}`,
    selectionStart: a + marker.length,
    selectionEnd: a + marker.length + selected.length,
  };
}
