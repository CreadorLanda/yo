import { GROUNDS, hasSea, inFull, MOST, readWorld, SKIES, type Doings, type Ground, type Sky, type SkyLook, type Thing } from '../../../world/src/format.ts';
import { groundOf } from '../../../world/src/land.ts';
import type { V3 } from '../../../world/src/piece.ts';
import { PIECES } from '../../../world/src/pieces/index.ts';
import { standsOf } from '../../../world/src/stands.ts';
import type { Rect } from './change.ts';
import { Doc } from './doc.ts';
import { dab, paint, within } from './ground.ts';
import { MIXES, throwOver, type Mix } from './nature.ts';
import { hangs, hop, isThere, Reach } from './reach.ts';
import { begin, RECIPES, type Recipe } from './recipes.ts';
import { find, GROUPS } from './shelf.ts';
import { leaning, Shapes, sizeOf, Space } from './space.ts';
import { group, setDoes } from './things.ts';
import { atOnce, inFile, outOfReach, weigh, type Wrong } from './wrong.ts';

export { lookAt } from './check.ts';

/**
 * A world in the hands of an agent. What it does goes through the very functions of the editor, so that what stands on what,
 * what is wrong and what is got to are the same for both. It speaks English and answers in lines that are short to read.
 */
type Given = Record<string, unknown>;
const shapes = new Shapes(PIECES);
const n = (v: unknown, or: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : or);
const r2 = (v: number) => Math.round(v * 100) / 100;
const isObject = (v: unknown): v is Given => typeof v === 'object' && v !== null && !Array.isArray(v);

export class Hands {
  private wrongs: Wrong[] = [];
  private constructor(
    readonly doc: Doc,
    private readonly space: Space,
  ) {}
  /** `hands`: people hang from edges in this game. */
  static async open(text: string, { hands = false } = {}): Promise<Hands> {
    hangs(hands);
    const doc = new Doc(text);
    const no = doc.broken ?? doc.asks;
    if (no) throw new Error(`${no.message.en} ${no.fix.en} Nothing was written.`);
    doc.full = () => {
      throw new Error(`There is no room for more: a world has up to ${MOST.things} things.`);
    };
    return new Hands(doc, await Space.open(doc, shapes));
  }
  get text(): string {
    return this.doc.text;
  }

  // ---- looking

  private line(t: Thing): string {
    const more = [
      t.name ? `name "${t.name}"` : '',
      t.turn ? `turn ${t.turn}` : '',
      t.size ? `size ${JSON.stringify(t.size)}` : '',
      t.color ?? '',
      t.tags?.length ? `tags ${t.tags.join(',')}` : '',
      t.with ? `with ${JSON.stringify(t.with)}` : '',
      t.does ? `does ${JSON.stringify(t.does)}` : '',
      t.group ? `group ${t.group}` : '',
    ].filter(Boolean);
    return `${t.id} ${t.piece} [${t.at.join(', ')}]${more.length ? ` ${more.join(' ')}` : ''}`;
  }
  /** The whole of it in few lines: its ground from above as letters and heights, its air, and what stands in it. */
  tells({ near, r, piece, name }: Given): string {
    const { doc, space } = this;
    const { land, sky, starts } = doc;
    const at = near === undefined ? null : this.place(near, 'near');
    const wide = n(r, 20);
    const some = doc.things.filter((t) => (!at || Math.hypot(t.at[0] - at[0], t.at[2] - at[1]) <= wide) && (typeof piece !== 'string' || t.piece.includes(piece)) && (typeof name !== 'string' || t.name === name || !!t.tags?.includes(name)));
    const out: string[] = [];
    if (!at && !piece && !name) {
      out.push(`"${doc.name}". Air: ${sky.look}, clouds ${sky.clouds}, haze ${sky.haze}, wind ${sky.wind}. People begin at ${starts.map((s) => `[${s.at.join(', ')}] turn ${s.turn}`).join('; ') || 'the middle'}.`);
      out.push(doc.rules ? `Rules: ${JSON.stringify(doc.rules)}, which in full is ${JSON.stringify(inFull(doc.rules, hasSea(doc.land)))}.` : 'No rules: people go about as they like, and nobody wins.');
      if (!land) out.push('There is no ground: only things in the air.');
      else {
        out.push(`Ground: ${land.side} m on each side, from ${-land.side / 2} to ${land.side / 2} in x (west to east) and z (north to south). ${land.water === null ? 'No water' : `Water at ${land.water} m`}, and around it ${land.beyond}.`);
        const step = Math.max(4, Math.ceil(land.side / 20));
        const half = Math.floor(land.side / 2 / step) * step;
        const line = (z: number) => {
          let s = String(z).padStart(5);
          for (let x = -half; x <= half; x += step) {
            const h = space.height(x, z)!;
            const wet = land.water !== null && h < land.water - 0.1;
            s += wet ? '    ~' : `${LETTERS[groundOf(land, x, z)]}${h.toFixed(h > 9.95 ? 0 : 1).padStart(4)}`;
          }
          return s;
        };
        out.push(`Height in metres every ${step} m, with a letter for the ground (${Object.entries(LETTERS).map(([k, l]) => `${l} ${k}`).join(', ')}), and ~ for water. Columns are x from ${-half} to ${half}, rows are z:`);
        for (let z = -half; z <= half; z += step) out.push(line(z));
      }
    }
    // What grows is told in numbers, or it would be all that is read.
    const listed = at || piece || name || some.length <= 60 ? some : some.filter((t) => shapes.pieces[t.piece]?.group !== 'nature');
    out.push(`${some.length} things${listed.length < some.length ? `, ${some.length - listed.length} of them plants that are not listed (give "near" or "piece")` : ''}:`);
    out.push(...listed.slice(0, 250).map((t) => this.line(t)));
    if (listed.length > 250) out.push(`… and ${listed.length - 250} more. Give "near" and "r".`);
    return out.join('\n');
  }
  static pieces({ search, group: g }: Given): string {
    const all = (typeof search === 'string' ? find(PIECES, search) : Object.values(PIECES)).filter((p) => typeof g !== 'string' || p.group === g);
    if (!all.length) return `Nothing. The groups are ${GROUPS.map((x) => x.id).join(', ')}.`;
    return all
      .slice(0, search ? 16 : 120)
      .map((p) => {
        const how = standsOf(p);
        const options = Object.entries(p.options ?? {}).map(([k, o]) => `${k}: ${o.kind === 'number' ? `${o.min} to ${o.max}, ${o.start}` : o.kind === 'one' ? `${o.of.map((x) => x.id).join('|')}, ${o.start}` : o.kind === 'yes' ? `true|false, ${o.start}` : `text, "${o.start}"`}`);
        return `${p.id} (${p.group}) ${p.name.en}: ${p.size.join(' × ')} m${p.color ? `, ${p.color}` : ''}${how.on === 'air' ? `, floats ${how.lift} m over what is under it` : how.on === 'water' ? ', on water' : ''}${p.does ? `, does ${JSON.stringify(p.does)}` : ''}${p.body ? ', can fall and roll with "still": false' : ''}${options.length ? `, with { ${options.join('; ')} }` : ''}`;
      })
      .join('\n');
  }

  // ---- places, as somebody would say them

  /** `[x, z]`, `[x, y, z]`, or the id or name of a thing. */
  private place(v: unknown, what: string): [x: number, z: number, y?: number] {
    if (Array.isArray(v) && v.every((x) => typeof x === 'number' && Number.isFinite(x))) {
      if (v.length === 2) return [v[0], v[1]];
      if (v.length === 3) return [v[0], v[2], v[1]];
    }
    if (typeof v === 'string') {
      const t = this.doc.thing(v) ?? this.doc.things.find((o) => o.name === v);
      if (t) return [t.at[0], t.at[2], t.at[1]];
      throw new Error(`"${what}": there is nothing with the id or the name "${v}".`);
    }
    throw new Error(`"${what}" has to be [x, z], [x, y, z], or the id or the name of a thing.`);
  }

  /** The same, as three numbers: for whoever looks at it. */
  where(v: unknown): V3 {
    const [x, z, y] = this.place(v, 'at');
    return [x, (y ?? this.space.under(x, z)?.at[1] ?? 0) + (y === undefined ? 1 : 0.6), z];
  }

  // ---- things

  /** Puts, changes and takes away, all in one step. What has no height stands by itself on what is there. */
  change({ put, change, remove, rules }: Given): string {
    const { doc, space } = this;
    const [made, notes]: [string[], string[]] = [[], []];
    doc.step('put', () => {
      if (Array.isArray(remove)) {
        const ids = (remove as unknown[]).flatMap((v) => (typeof v !== 'string' ? [] : doc.thing(v) ? [v] : doc.things.filter((t) => t.name === v || t.tags?.includes(v)).map((t) => t.id)));
        doc.remove(ids);
        notes.push(`${ids.length} taken away.`);
      }
      for (const raw of Array.isArray(put) ? (put as unknown[]) : []) {
        if (!isObject(raw) || typeof raw.piece !== 'string') throw new Error('Each one in "put" has a "piece" and an "at".');
        if (!raw.piece.startsWith('my.') && !shapes.pieces[raw.piece]) {
          const near = find(PIECES, raw.piece.replace('.', ' ')).slice(0, 3);
          throw new Error(`There is no piece "${raw.piece}".${near.length ? ` Did you mean ${near.map((p) => p.id).join(', ')}?` : ''}`);
        }
        const { at, face, ...rest } = raw;
        const [x, z, y] = this.place(at, 'at');
        const size = typeof rest.size === 'number' ? rest.size : 1;
        const stand = y === undefined ? space.stand(raw.piece, x, z, { size }) : null;
        const from: V3 = [x, y ?? stand?.at[1] ?? 0, z];
        let turn = n(rest.turn, 0);
        if (face !== undefined) {
          const [fx, fz] = this.place(face, 'face');
          turn = (Math.atan2(fx - x, fz - z) * 180) / Math.PI;
        }
        const under = stand?.tilt && space.under(x, z);
        const t = this.read({ ...rest, id: doc.fresh(), at: from, turn, ...(under ? { tilt: leaning(under.way, turn) } : {}) }, notes);
        doc.put(t);
        made.push(this.line(doc.thing(t.id)!));
      }
      for (const raw of Array.isArray(change) ? (change as unknown[]) : []) {
        if (!isObject(raw) || typeof raw.id !== 'string') throw new Error('Each one in "change" has the "id" of a thing, and what is new in it.');
        const was = doc.thing(raw.id) ?? doc.things.find((t) => t.name === raw.id);
        if (!was) throw new Error(`There is no thing "${raw.id}".`);
        const { at, id: _, does, ...rest } = raw;
        const next: Given = { ...was, ...rest };
        if (at !== undefined) {
          const [x, z, y] = this.place(at, 'at');
          space.hold(new Set([was.id]));
          next.at = [x, y ?? space.stand(String(next.piece), x, z, { size: typeof next.size === 'number' ? next.size : 1 })?.at[1] ?? was.at[1], z];
          space.hold(new Set());
        }
        // One doing at a time: null takes it away, also when the piece does it by itself.
        doc.put(this.read(next, notes));
        if (isObject(does)) for (const [k, v] of Object.entries(does)) if (v === null || v === false) setDoes(doc, [was.id], k as keyof Doings, null, shapes.pieces);
          else doc.put(this.read({ ...doc.thing(was.id)!, does: { ...doc.thing(was.id)!.does, [k]: v } }, notes));
        made.push(this.line(doc.thing(was.id)!));
      }
    });
    if (rules !== undefined) this.rule(rules, notes);
    return [...notes, ...(made.length ? [`${made.length} put or changed:`, ...made.slice(0, 80)] : [])].join('\n');
  }
  /** How it is played. Null takes all of it away, and `{ lives: null }` one sentence. */
  private rule(raw: unknown, notes: string[]): void {
    const { doc } = this;
    if (raw === null) {
      doc.set({ rules: undefined }, 'rules');
      return void notes.push('There are no rules now.');
    }
    if (!isObject(raw)) throw new Error('"rules" is an object like { "wins": { "who": "first" } }, or null.');
    const next = Object.fromEntries(Object.entries({ ...doc.rules, ...raw }).filter(([, v]) => v !== null));
    const { world, findings } = readWorld({ format: 'zwo.world', version: 1, things: doc.things, rules: next }, PIECES);
    for (const f of findings) if (f.path.startsWith('rules')) notes.push(`${f.message.en} ${f.fix.en}`);
    doc.set({ rules: world.rules }, 'rules');
    notes.push(`Rules: ${JSON.stringify(world.rules ?? null)}.`);
  }
  /** Through the reader of the file, so that an agent hears of its own slips. */
  private read(raw: Given, notes: string[]): Thing {
    const { world, findings } = readWorld({ format: 'zwo.world', version: 1, things: [raw] }, PIECES);
    for (const f of findings) if (f.rule !== 'name.nobody' && f.rule !== 'text.language') notes.push(`${String(raw.piece)}: ${f.message.en.replaceAll('things[0].', '')} ${f.fix.en}`);
    const [t] = world.things;
    if (!t) throw new Error(notes.at(-1) ?? 'That is not a thing.');
    return t;
  }
  together(ids: unknown): string {
    const all = (Array.isArray(ids) ? (ids as unknown[]) : []).filter((v): v is string => typeof v === 'string' && !!this.doc.thing(v));
    if (all.length < 2) throw new Error('Give the ids of two things or more.');
    return group(this.doc, all) ? `${all.length} things go together now.` : `${all.length} things are apart again.`;
  }

  // ---- the ground, the air, where people begin

  /** One gesture after the other. */
  ground(all: unknown): string {
    if (!Array.isArray(all)) throw new Error('"do" is a list of gestures.');
    const { doc, space } = this;
    const said: string[] = [];
    doc.step('shape', () => {
      for (const raw of all as unknown[]) {
        if (!isObject(raw)) throw new Error('Each gesture is an object with "tool".');
        const tool = String(raw.tool);
        if (tool === 'begin') {
          const recipe = String(raw.recipe) as Recipe;
          if (!RECIPES.includes(recipe)) throw new Error(`"recipe" is one of ${RECIPES.join(', ')}.`);
          begin(doc, recipe, n(raw.seed, 1), { side: Math.min(400, Math.max(60, n(raw.side, 160))), grows: raw.grows !== false });
          said.push(`${recipe}: people begin at [${doc.starts[0].at.join(', ')}], and ${doc.things.length} things are there.`);
          continue;
        }
        const land = doc.land;
        if (!land) throw new Error('There is no ground here. Begin one: { "tool": "begin", "recipe": "island" }.');
        if (tool === 'water') {
          const high = raw.high === null ? null : n(raw.high, 0);
          doc.setLand({ ...land, water: high }, 'water');
          said.push(high === null ? 'No water.' : `Water at ${high} m.`);
          continue;
        }
        const line = Array.isArray(raw.along) ? (raw.along as unknown[]).map((p) => this.place(p, 'along')) : [this.place(raw.at, 'at')];
        const r = Math.min(200, Math.max(0.8, n(raw.r, 6)));
        // Along a line it is the same gesture, again and again, close enough to be one.
        const spots = line.length === 1 ? line : line.slice(1).flatMap((b, i) => {
          const a = line[i];
          const many = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(0.6, r * 0.4)));
          return Array.from({ length: many + (i === line.length - 2 ? 1 : 0) }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / many, a[1] + ((b[1] - a[1]) * k) / many] as [number, number]);
        });
        if (tool === 'sow') {
          const mix = String(raw.mix) as Mix;
          if (!MIXES[mix]) throw new Error(`"mix" is one of ${Object.keys(MIXES).join(', ')}.`);
          const taken = doc.things.map((t) => ({ x: t.at[0], z: t.at[2], r: Math.min(6, (Math.min(shapes.pieces[t.piece]?.size[0] ?? 1, shapes.pieces[t.piece]?.size[2] ?? 1) * Math.max(...sizeOf(t))) / 2) }));
          for (const s of doc.starts) taken.push({ x: s.at[0], z: s.at[2], r: 2 });
          const got = spots.flatMap((s, i) => throwOver(land, MIXES[mix], { at: [s[0], s[1]], r, many: Math.max(1, Math.round(n(raw.many, 12) / spots.length)), seed: n(raw.seed, 1) + i, taken }));
          doc.putAll(got.map((t) => ({ ...t, id: doc.fresh() })), 'put');
          said.push(`${mix}: ${got.length} sown.`);
          continue;
        }
        if (tool === 'paint') {
          const kind = String(raw.kind) as Ground;
          if (!GROUNDS.includes(kind)) throw new Error(`"kind" is one of ${GROUNDS.join(', ')}.`);
          for (const s of spots) doc.shape('paint', (l) => paint(l, [s[0], s[1]], r, kind));
          said.push(`Painted with ${kind}.`);
          continue;
        }
        const before = (this.follow ??= doc.things.map((t) => ({ id: t.id, lift: t.at[1] - (space.height(t.at[0], t.at[2]) ?? Infinity) })).filter((t) => t.lift > -2 && t.lift < 1.3));
        const starts = doc.starts.map((s) => s.at[1] - (space.height(s.at[0], s.at[2]) ?? s.at[1]));
        for (const s of spots) {
          const at = [s[0], s[1]] as const;
          if (tool === 'raise') doc.shape('heights', (l) => mound(l.heights, l.cells, l.side, within(l, at, r), at, r, n(raw.by, 2) / (spots.length > 1 ? 2.2 : 1)));
          else if (tool === 'flat') {
            const to = n(raw.to, space.height(at[0], at[1]) ?? 0);
            for (let k = 0; k < 12; k++) doc.shape('heights', (l) => dab(l, { tool: 'flat', at, r, much: 1, dt: 0.05, to }));
          } else if (tool === 'smooth' || tool === 'rough') for (let k = 0; k < n(raw.much, 0.5) * 20; k++) doc.shape('heights', (l) => dab(l, { tool, at, r, much: 1, dt: 0.05, seed: n(raw.seed, 3) }));
          else throw new Error('"tool" is one of begin, raise, flat, smooth, rough, paint, sow, water.');
        }
        // What stood on the ground still does.
        doc.putAll(
          before.flatMap(({ id, lift }) => {
            const t = doc.thing(id);
            const y = t && space.height(t.at[0], t.at[2]);
            return t && typeof y === 'number' ? [{ ...t, at: [t.at[0], y + lift, t.at[2]] as V3 }] : [];
          }),
          'shape',
        );
        doc.set({ starts: doc.starts.map((s, i) => ({ ...s, at: [s.at[0], r2((space.height(s.at[0], s.at[2]) ?? s.at[1] - starts[i]) + starts[i]), s.at[2]] as V3 })) }, 'shape');
        this.follow = null;
        said.push(`${tool} at ${spots.length > 1 ? 'a line' : `[${r2(spots[0][0])}, ${r2(spots[0][1])}]`}: the ground there is ${r2(space.height(spots[0][0], spots[0][1]) ?? 0)} m high now.`);
      }
    });
    return said.join('\n');
  }
  private follow: { id: string; lift: number }[] | null = null;
  air({ look, clouds, haze, wind, starts, name }: Given): string {
    const { doc, space } = this;
    if (look !== undefined && !SKIES.includes(look as SkyLook)) throw new Error(`"look" is one of ${SKIES.join(', ')}.`);
    const some = Object.fromEntries(Object.entries({ clouds, haze, wind }).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, Math.min(1, Math.max(0, v as number))])) as Partial<Sky>;
    doc.step('air', () => {
      doc.set({ sky: { ...doc.sky, ...some, ...(look ? { look: look as SkyLook } : {}) }, ...(typeof name === 'string' && name.trim() ? { name: name.trim().slice(0, 40) } : {}) });
      if (Array.isArray(starts))
        doc.set(
          {
            starts: (starts as unknown[]).slice(0, 16).map((raw) => {
              const it = isObject(raw) ? raw : { at: raw };
              const [x, z, y] = this.place(it.at, 'starts');
              return { at: [x, y ?? space.under(x, z)?.at[1] ?? 0, z].map(r2) as V3, turn: n(it.turn, 0) };
            }),
          },
          'start',
        );
    });
    return `Air: ${JSON.stringify(doc.sky)}. People begin at ${doc.starts.map((s) => `[${s.at.join(', ')}]`).join(' ') || 'the middle'}.`;
  }

  // ---- what is wrong, and what is got to

  /** `fix`: the numbers of the last answer that are to be put right. */
  check({ fix, from, to }: Given): string {
    const { doc, space } = this;
    if (from !== undefined || to !== undefined) {
      const [a, b] = [from, to].map((v) => doc.thing(String(v)) ?? doc.things.find((t) => t.name === v));
      if (!a || !b) throw new Error('"from" and "to" are the ids or the names of two things.');
      const it = hop(space, a, b);
      if (!it) return 'One of the two is nothing that a person stands on.';
      const [gap, up] = [Math.hypot(it.to[0] - it.from[0], it.to[2] - it.from[2]), it.to[1] - it.from[1]];
      return `${isThere(it) ? 'A person gets there' : `Nobody gets there: ${[it.up > 0 ? `${r2(it.up)} m up` : '', it.far > 0 ? `${r2(it.far)} m across` : ''].filter(Boolean).join(' and ')} too much`}. The gap is ${r2(gap)} m, and it goes ${r2(Math.abs(up))} m ${up < 0 ? 'down' : 'up'}.`;
    }
    const done: string[] = [];
    if (Array.isArray(fix)) {
      if (!this.wrongs.length) this.look();
      for (const k of fix as unknown[]) {
        const it = this.wrongs[Number(k) - 1];
        if (!it?.fix) continue;
        doc.step('fix', () => it.fix!.does(doc));
        done.push(`Put right: ${it.say.en}`);
      }
    }
    const { much, reach } = this.look();
    const goals = [...reach.there].length;
    return [
      ...done,
      ...(this.wrongs.length ? this.wrongs.map((it, i) => `${i + 1}. ${it.say.en}${it.ids.length ? ` (${it.ids.join(', ')}${it.at ? ` at [${it.at.map(r2).join(', ')}]` : ''})` : ''}${it.fix ? ` It can be put right: ${it.fix.say.en.toLowerCase()}.` : ''}`) : ['Nothing is wrong.']),
      `${goals} things can be got to. Where the most is seen at once, it is ${Math.round(much * 100)}% of what a phone draws well.`,
    ].join('\n');
  }
  private look(): { much: number; reach: Reach } {
    const { doc, space } = this;
    const reach = new Reach(space);
    for (const _ of reach.run());
    this.wrongs = [...inFile(doc, PIECES), ...atOnce(space, 'en'), ...outOfReach(space, reach)];
    const run = weigh(space);
    for (;;) {
      const it = run.next();
      if (it.done) return { much: it.value.much, reach };
    }
  }
}
const LETTERS: Record<Ground, string> = { grass: 'g', dry: 'd', sand: 's', red: 'r', earth: 'e', stone: 'k', path: 'p', snow: 'w', mud: 'm', moss: 'o', flowers: 'f', tiles: 't' };
/** A round hill, or a hollow, that is `by` metres at its middle and nothing at its edge. */
function mound(h: Float32Array, cells: number, side: number, rect: Rect | null, at: readonly [number, number], r: number, by: number): Rect | null {
  if (!rect) return null;
  const [m, cell] = [cells + 1, side / cells];
  for (let j = rect[1]; j <= rect[3]; j++)
    for (let i = rect[0]; i <= rect[2]; i++) {
      const far = Math.hypot(i * cell - side / 2 - at[0], j * cell - side / 2 - at[1]) / r;
      if (far < 1) h[j * m + i] = Math.min(150, Math.max(-150, h[j * m + i] + by * (1 - far * far) ** 2));
    }
  return rect;
}
