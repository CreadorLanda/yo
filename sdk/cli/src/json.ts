/** Where a JSON text stops being one, and what a beginner most often did there. */
export type JsonError = { line: number; column: number; what: 'comma' | 'missing-comma' | 'quote' | 'comment' | 'end' | 'other' };

/** A value and where it stands in the text, so that one field can be changed and the rest stay as it was written. */
type Node = { start: number; end: number; fields?: Map<string, Node & { from: number }>; items?: Node[] };

/**
 * Reads JSON and, when it is not, says where. The engines word it each in their
 * way, and some say no place at all, so the text is walked here.
 */
export function readJson(text: string): { value: unknown } | { error: JsonError } {
  try {
    return { value: JSON.parse(text.replace(/^\uFEFF/, '')) };
  } catch {
    try {
      walk(text);
    } catch (e) {
      if (e instanceof Broken) return { error: { ...placeOf(text, e.at), what: e.what } };
      throw e;
    }
    return { error: { line: 1, column: 1, what: 'other' } };
  }
}

export function placeOf(text: string, at: number): { line: number; column: number } {
  const before = text.slice(0, at);
  return { line: before.split('\n').length, column: at - before.lastIndexOf('\n') };
}

class Broken extends Error {
  constructor(
    readonly what: JsonError['what'],
    readonly at: number,
  ) {
    super(what);
  }
}

function walk(text: string): Node {
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const stop = (what: JsonError['what'], at = i): never => {
    throw new Broken(what, at);
  };
  const space = () => {
    while (/\s/.test(text[i] ?? '')) i++;
    if (text[i] === '/' && /[/*]/.test(text[i + 1] ?? '')) stop('comment');
  };
  const string = (): string => {
    const from = i++;
    while (i < text.length && text[i] !== '"') {
      if (text[i] === '\n') stop('quote', from);
      if (text[i] === '\\') i++;
      i++;
    }
    if (i >= text.length) stop('quote', from);
    i++;
    try {
      return JSON.parse(text.slice(from, i)) as string;
    } catch {
      return stop('other', from);
    }
  };
  const list = (close: string, item: () => void) => {
    i++;
    space();
    if (text[i] === close) return void i++;
    for (;;) {
      item();
      space();
      if (text[i] === close) return void i++;
      if (i >= text.length) stop('end');
      // Said where the comma belongs, which is after what came before and not on the next line.
      if (text[i] !== ',') stop('missing-comma', text.slice(0, i).trimEnd().length);
      const comma = i++;
      space();
      if (text[i] === close) stop('comma', comma);
    }
  };
  const value = (): Node => {
    space();
    const start = i;
    const c = text[i];
    if (c === undefined) stop('end');
    if (c === '{') {
      const fields: Node['fields'] = new Map();
      list('}', () => {
        if (text[i] !== '"') stop(i >= text.length ? 'end' : 'quote');
        const from = i;
        const key = string();
        space();
        if (text[i] !== ':') stop('other');
        i++;
        fields.set(key, { ...value(), from });
      });
      return { start, end: i, fields };
    }
    if (c === '[') {
      const items: Node[] = [];
      list(']', () => items.push(value()));
      return { start, end: i, items };
    }
    if (c === '"') {
      string();
      return { start, end: i };
    }
    const word = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)(?![\w$])/.exec(text.slice(i, i + 64));
    if (!word) return stop(c === "'" || /[\w$]/.test(c) ? 'quote' : 'other');
    i += word[0].length;
    return { start, end: i };
  };
  const all = value();
  space();
  if (i < text.length) stop('other');
  return all;
}

/** On one line, with the spaces a person would put in it. */
export function inline(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(inline).join(', ')}]`;
  if (typeof value === 'object' && value !== null) {
    const fields = Object.entries(value).filter(([, v]) => v !== undefined);
    return fields.length ? `{ ${fields.map(([k, v]) => `${JSON.stringify(k)}: ${inline(v)}`).join(', ')} }` : '{}';
  }
  return JSON.stringify(value) ?? 'null';
}

/**
 * The same text with one field changed, put in or, without a value, taken out.
 * Everything else keeps the shape its author gave it.
 */
export function editJson(text: string, path: readonly string[], value: unknown): string {
  let at: Node = walk(text);
  for (const [i, key] of path.entries()) {
    const field = at.fields?.get(key);
    const last = i === path.length - 1;
    if (!at.fields) throw new TypeError(`${path.slice(0, i).join('.')} is not an object`);
    if (field && last) {
      if (value !== undefined) return text.slice(0, field.start) + inline(value) + text.slice(field.end);
      return without(text, field, at);
    }
    if (!field) {
      if (value === undefined) return text;
      const rest = path.slice(i + 1).reduceRight<unknown>((inner, k) => ({ [k]: inner }), value);
      return withField(text, at, key, rest);
    }
    at = field;
  }
  return text;
}

function withField(text: string, into: Node, key: string, value: unknown): string {
  const said = `${JSON.stringify(key)}: ${inline(value)}`;
  const last = [...into.fields!.values()].at(-1);
  if (!last) return `${text.slice(0, into.start)}{ ${said} }${text.slice(into.end)}`;
  // A new line only where each field already had one.
  const gap = /\n[ \t]*$/.exec(text.slice(0, last.from))?.[0] ?? ' ';
  return `${text.slice(0, last.end)},${gap}${said}${text.slice(last.end)}`;
}

function without(text: string, field: Node & { from: number }, of: Node): string {
  const after = /^\s*,\s*/.exec(text.slice(field.end));
  if (after) return text.slice(0, field.from) + text.slice(field.end + after[0].length);
  const before = /,\s*$/.exec(text.slice(of.start, field.from));
  return text.slice(0, field.from - (before?.[0].length ?? 0)) + text.slice(field.end);
}
