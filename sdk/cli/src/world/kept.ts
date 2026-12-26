import { GROUNDS, MOST, writeWorld, type Finding, type WorldFile } from '../../../world/src/format.ts';
import { same } from './change.ts';

/**
 * What is in a world file and this kit does not understand: a field of a newer one, a slip of whoever wrote it by hand, a thing
 * that cannot be read. None of it is seen in the editor, and none of it is lost: whatever nobody changed is written again just
 * as it was, and only what was changed here takes its new shape.
 */
type Any = Record<string, unknown>;
/** How something is written in the file, and what was read of it. */
type Pair = { raw: Any; read: Any };
const isAny = (v: unknown): v is Any => typeof v === 'object' && v !== null && !Array.isArray(v);
const has = (v: Any, k: string) => Object.prototype.hasOwnProperty.call(v, k);
const isPlace = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));

/** Where only a part is understood, taking all of that part away leaves the rest. */
const IN_PARTS = ['does', 'with', 'rules'];

/** `raw` with what is another one in `now` since it was read as `read`. */
function woven(now: Any, read: Any, raw: Any): Any {
  const out: [string, unknown][] = [];
  for (const k of new Set([...Object.keys(raw), ...Object.keys(now)])) {
    const [is, was, had] = [now[k], read[k], raw[k]];
    if (same(is, was)) {
      if (has(raw, k)) out.push([k, had]);
    } else if (k === 'tags' && Array.isArray(had)) {
      const extra = had.filter((t) => !Array.isArray(was) || !was.includes(typeof t === 'string' ? t.trim() : t));
      out.push([k, [...(Array.isArray(is) ? (is as unknown[]) : []), ...extra]]);
    } else if (isAny(had) && (isAny(is) || (is === undefined && IN_PARTS.includes(k)))) {
      const it = woven(isAny(is) ? is : {}, isAny(was) ? was : {}, had);
      if (isAny(is) || Object.keys(it).length) out.push([k, it]);
    } else if (is !== undefined) out.push([k, is]);
  }
  return Object.fromEntries(out);
}

/** One line, as `writeWorld` writes it. */
const line = (v: unknown): string => {
  if (Array.isArray(v)) return `[${v.map(line).join(', ')}]`;
  if (!isAny(v)) return JSON.stringify(v);
  const all = Object.entries(v);
  return all.length ? `{ ${all.map(([k, x]) => `${JSON.stringify(k)}: ${line(x)}`).join(', ')} }` : '{}';
};

export class Kept {
  /** Everything beside the lists, when some of it is not as it would be written. */
  private readonly top: Pair;
  private readonly things = new Map<string, Pair>();
  private readonly starts: Pair[] = [];
  /** What cannot be read at all, and which thing it came after. */
  private readonly lost: { after: string | null; raw: unknown }[] = [];
  private readonly lostStarts: unknown[] = [];
  /** `things` or `starts` that are no list. */
  private readonly odd: Any = {};
  /** The file is as this kit would write it, and there is nothing to keep. */
  private readonly plain: boolean;

  constructor(text: string, world: WorldFile, before?: Kept) {
    const raw = JSON.parse(text) as Any;
    const read = JSON.parse(writeWorld(world)) as Any;
    this.top = { raw, read };
    const rows = (k: string) => (Array.isArray(raw[k]) ? (raw[k] as unknown[]) : []);
    for (const k of ['things', 'starts']) if (has(raw, k) && !Array.isArray(raw[k])) this.odd[k] = raw[k];
    const things = (read.things ?? []) as Any[];
    let [n, after]: [number, string | null] = [0, null];
    rows('things').forEach((it, i) => {
      const mine = things[n];
      if (i < MOST.things && mine && isAny(it) && it.piece === mine.piece && isPlace(it.at)) {
        n++;
        after = String(mine.id);
        if (!same(it, mine)) this.things.set(after, { raw: it, read: mine });
      } else this.lost.push({ after, raw: it });
    });
    const starts = (read.starts ?? []) as Any[];
    let s = 0;
    rows('starts').forEach((it, i) => {
      if (i < MOST.starts && s < starts.length && isAny(it) && isPlace(it.at)) this.starts.push({ raw: it, read: starts[s++] });
      else this.lostStarts.push(it);
    });
    // What was taken away there can still come back here, when that is undone.
    for (const [id, it] of before?.things ?? []) if (!things.some((t) => t.id === id)) this.things.set(id, it);
    this.plain = same(raw, read);
  }

  /** So many things are in the file and not in the world. They count as those that are. */
  get more(): number {
    return this.lost.length;
  }
  /** Something that cannot be read has this `id`. */
  isTaken(id: string): boolean {
    return this.lost.some(({ raw }) => isAny(raw) && raw.id === id);
  }

  /** A copy has what the first one had, also what nobody here understands. */
  like(id: string, of: string): void {
    const it = this.things.get(of);
    if (it) this.things.set(id, it);
  }

  /** The text of the file for this world, with all that was kept in it. */
  write(world: WorldFile): string {
    const text = writeWorld(world);
    if (this.plain && !this.things.size) return text;
    const now = JSON.parse(text) as Any;
    const { raw, read } = this.top;

    const things: unknown[] = [];
    const after = new Map<string | null, unknown[]>();
    for (const { after: id, raw: it } of this.lost) after.set(id, [...(after.get(id) ?? []), it]);
    const lay = (id: string | null) => {
      things.push(...(after.get(id) ?? []));
      after.delete(id);
    };
    lay(null);
    for (const t of (now.things ?? []) as Any[]) {
      const id = String(t.id);
      const was = this.things.get(id);
      things.push(was ? { id, ...woven(t, was.read, was.raw), ...(was.raw.id === id ? {} : { id }) } : t);
      lay(id);
    }
    things.push(...[...after.values()].flat());

    const left = [...this.starts];
    const all = (now.starts ?? []) as Any[];
    const starts: unknown[] = all.map((s, i) => {
      const at = left.findIndex((p) => same(p.read, s));
      if (at >= 0) return left.splice(at, 1)[0].raw;
      const was = all.length === this.starts.length ? this.starts[i] : undefined;
      return was ? woven(s, was.read, was.raw) : s;
    });
    starts.push(...this.lostStarts);

    const rest = woven({ ...now, things: undefined, starts: undefined }, { ...read, things: undefined, starts: undefined }, Object.fromEntries(Object.entries(raw).filter(([k]) => k !== 'things' && k !== 'starts')));
    const out = [`  "format": ${line(rest.format ?? now.format)}, "version": ${line(rest.version ?? now.version)}`];
    if (has(rest, 'name')) out.push(`  "name": ${line(rest.name)}`);
    if (has(rest, 'land')) out.push(`  "land": ${isAny(rest.land) ? landOf(rest.land, now.land, read.land, raw.land) : line(rest.land)}`);
    if (has(rest, 'sky')) out.push(`  "sky": ${line(rest.sky)}`);
    for (const k of Object.keys(rest)) if (!['format', 'version', 'name', 'land', 'sky', 'rules'].includes(k)) out.push(`  ${JSON.stringify(k)}: ${line(rest[k])}`);
    const list = (name: string, of: unknown[]) => {
      if (of.length) out.push(`  "${name}": [\n${of.map((v) => `    ${line(v)}`).join(',\n')}\n  ]`);
      else if (has(this.odd, name) || Array.isArray(raw[name])) out.push(`  "${name}": ${line(this.odd[name] ?? [])}`);
    };
    list('starts', starts);
    if (isAny(rest.rules)) out.push(`  "rules": {\n${Object.entries(rest.rules).map(([k, v]) => `    ${JSON.stringify(k)}: ${line(v)}`).join(',\n')}\n  }`);
    else if (has(rest, 'rules')) out.push(`  "rules": ${line(rest.rules)}`);
    list('things', things);
    return `{\n${out.join(',\n')}\n}\n`;
  }
}

function landOf(land: Any, now: unknown, read: unknown, raw: unknown): string {
  const { side, cells, water, beyond, heights, paint, ...more } = land;
  const first = Object.entries({ side, cells, water, beyond, ...more })
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${JSON.stringify(k)}: ${line(v)}`)
    .join(', ');
  const kinds = isAny(now) && isAny(read) && isAny(raw) ? painted(now.paint, read.paint, raw.paint) : undefined;
  const rows = [first, ...(heights === undefined ? [] : [`"heights": ${line(heights)}`]), ...(paint === undefined ? [] : [`"paint": ${line(kinds ?? paint)}`])];
  return `{\n${rows
    .filter(Boolean)
    .map((r) => `    ${r}`)
    .join(',\n')}\n  }`;
}
/** Points of a kind that this kit does not have stay so, where nobody painted over them. */
function painted(now: unknown, read: unknown, raw: unknown): string | undefined {
  if (typeof now !== 'string' || typeof read !== 'string' || typeof raw !== 'string' || now === read) return undefined;
  try {
    const [a, b, c] = [atob(now), atob(read), atob(raw)];
    if (a.length !== b.length || b.length !== c.length) return undefined;
    const out: string[] = [];
    for (let i = 0; i < a.length; i++) out.push(a[i] === b[i] && c.charCodeAt(i) >= GROUNDS.length ? c[i] : a[i]);
    return btoa(out.join(''));
  } catch {
    return undefined;
  }
}

/** What can be read, and yet may come to mean another thing if it is written by this kit. Whoever builds says so first. */
export const asksFirst = (findings: readonly Finding[]): Finding | null =>
  findings.find((f) => (f.rule === 'file.version' && f.level === 'error') || f.rule === 'land.heights' || f.rule === 'land.paint') ?? null;
