import type { Does, Doings, Thing } from '../../../world/src/format.ts';
import type { Both, Piece, V3 } from '../../../world/src/piece.ts';
import { same } from './change.ts';
import { START, startOf, type Doc, type StepName } from './doc.ts';
import { sizeOf, type Pieces } from './space.ts';

/** What is done to things, one or many: by a hand in the editor, by a key, or by an agent. */

/** Something that is moved, turned and made larger: a thing, or a place where people begin. */
export type Held = { id: string; at: V3; turn: number; tilt?: readonly [number, number]; size: V3 };

export function heldOf(doc: Doc, ids: Iterable<string>): Held[] {
  return [...ids].flatMap((id): Held[] => {
    const n = startOf(id);
    if (n >= 0) return doc.starts[n] ? [{ id, at: doc.starts[n].at, turn: doc.starts[n].turn, size: [1, 1, 1] }] : [];
    const t = doc.thing(id);
    return t ? [{ id, at: t.at, turn: t.turn ?? 0, tilt: t.tilt, size: sizeOf(t) }] : [];
  });
}
/** Puts them where they are now, all in one step. */
export function putHeld(doc: Doc, all: readonly Held[], name: StepName): void {
  const starts = [...doc.starts];
  const things: Thing[] = [];
  for (const h of all) {
    const n = startOf(h.id);
    if (n >= 0) starts[n] = { at: h.at.map((v) => Math.round(v * 100) / 100) as V3, turn: Math.round((((h.turn % 360) + 360) % 360) * 10) / 10 };
    else {
      const t = doc.thing(h.id);
      if (t) things.push({ ...t, at: h.at, turn: h.turn, tilt: h.tilt as [number, number] | undefined, size: h.size });
    }
  }
  doc.step(name, () => {
    if (!same(starts, doc.starts)) doc.set({ starts }, name);
    if (things.length) doc.putAll(things, name);
  });
}

const RAD = Math.PI / 180;
export const movedBy = (all: readonly Held[], by: V3): Held[] => all.map((h) => ({ ...h, at: [h.at[0] + by[0], h.at[1] + by[1], h.at[2] + by[2]] }));
export function turnedBy(all: readonly Held[], around: V3, degrees: number): Held[] {
  const [s, c] = [Math.sin(degrees * RAD), Math.cos(degrees * RAD)];
  return all.map((h) => {
    const [x, z] = [h.at[0] - around[0], h.at[2] - around[2]];
    return { ...h, at: [around[0] + x * c + z * s, h.at[1], around[2] - x * s + z * c], turn: h.turn + degrees };
  });
}
export const grownBy = (all: readonly Held[], around: V3, much: number): Held[] =>
  all.map((h) => ({
    ...h,
    at: all.length > 1 ? [around[0] + (h.at[0] - around[0]) * much, around[1] + (h.at[1] - around[1]) * much, around[2] + (h.at[2] - around[2]) * much] : h.at,
    size: h.size.map((v) => Math.min(20, Math.max(0.1, v * much))) as V3,
  }));
/** The middle of them, along the ground, and as low as the lowest. */
export function middleOf(all: readonly Held[]): V3 {
  if (!all.length) return [0, 0, 0];
  const of = (k: 0 | 2) => (Math.min(...all.map((h) => h.at[k])) + Math.max(...all.map((h) => h.at[k]))) / 2;
  return [of(0), Math.min(...all.map((h) => h.at[1])), of(2)];
}

// ---- names, which are how things know of each other

/** The things that this one speaks of by name: where it leads, what opens it, what it opens. */
export function speaksOf(does: Doings | undefined): string[] {
  const { send, opens, button } = does ?? {};
  return [send && send.to, opens && opens.button, button && button.for].filter((n): n is string => !!n);
}
function renamed(does: Doings | undefined, names: ReadonlyMap<string, string>): Doings | undefined {
  if (!speaksOf(does).some((n) => names.has(n))) return does;
  const out: Doings = { ...does };
  if (out.send) out.send = { to: names.get(out.send.to) ?? out.send.to };
  if (out.opens && out.opens.button) out.opens = { ...out.opens, button: names.get(out.opens.button) ?? out.opens.button };
  if (out.button && out.button.for) out.button = { for: names.get(out.button.for) ?? out.button.for };
  return out;
}
/** `porta`, and `porta 2` when there is one already. */
export function freeName(doc: Doc, wanted: string, but: ReadonlySet<string> = new Set()): string {
  const taken = new Set([...doc.things.map((t) => t.name), ...but]);
  const bare = wanted.replace(/ \d+$/, '').slice(0, 36);
  if (!taken.has(wanted)) return wanted;
  for (let i = 2; ; i++) if (!taken.has(`${bare} ${i}`)) return `${bare} ${i}`;
}
/** The name of a thing, which gets one if it had none: what speaks of it needs it. */
export function nameOf(doc: Doc, id: string, words: Both, lang: 'pt' | 'en'): string {
  const t = doc.thing(id)!;
  if (t.name) return t.name;
  const name = freeName(doc, words[lang].toLowerCase());
  doc.put({ ...t, name }, 'name');
  return name;
}
/** Another name, and whoever spoke of the old one speaks of the new one. */
export function rename(doc: Doc, id: string, name: string): void {
  const t = doc.thing(id);
  if (!t || t.name === (name || undefined)) return;
  doc.step('name', () => {
    const now = name && freeName(doc, name);
    doc.put({ ...t, name: now || undefined }, 'name');
    if (!t.name || doc.things.some((o) => o.name === t.name)) return;
    const names = new Map([[t.name, now]]);
    doc.putAll(
      doc.things.flatMap((o) => {
        const does = now ? renamed(o.does, names) : o.does;
        return does === o.does ? [] : [{ ...o, does }];
      }),
      'name',
    );
  });
}

/** The next number that no place to come back to has. */
export function nextCheck(doc: Doc, pieces: Pieces, but: ReadonlySet<string> = new Set()): number {
  const all = doc.things.filter((t) => !but.has(t.id)).map((t) => checkOf(t, pieces));
  return Math.max(0, ...all.map((n) => n ?? 0)) + 1;
}
export function checkOf(t: Thing, pieces: Pieces): number | null {
  const own = t.does?.check;
  if (own === false) return null;
  const n = own?.n ?? (pieces[t.piece]?.does?.check as { n?: number } | undefined)?.n;
  return n ?? null;
}

// ---- copies

export type Cut = { zwo: 'things'; things: Thing[]; starts?: { at: V3; turn: number }[] };
export function cut(doc: Doc, ids: Iterable<string>): Cut {
  const all = new Set(ids);
  const starts = doc.starts.filter((_, i) => all.has(START + i));
  return { zwo: 'things', things: doc.things.filter((t) => all.has(t.id)), ...(starts.length ? { starts: [...starts] } : {}) };
}
/** Puts copies in the world and answers with who they are. They know of each other as the first ones did, and each place to come back to has a number of its own. */
export function paste(doc: Doc, from: Cut, by: V3, pieces: Pieces, name: StepName = 'copy'): string[] {
  const [names, groups] = [new Map<string, string>(), new Map<string, string>()];
  for (const t of from.things) if (t.name && doc.things.some((o) => o.name === t.name)) names.set(t.name, freeName(doc, t.name, new Set(names.values())));
  const ids: string[] = [];
  doc.step(name, () => {
    let check = nextCheck(doc, pieces);
    const all = from.things.map((t): Thing => {
      if (t.group && !groups.has(t.group)) groups.set(t.group, doc.fresh());
      let does = renamed(t.does, names);
      if (checkOf(t, pieces) !== null) does = { ...does, check: { n: check++ } };
      const id = doc.fresh();
      ids.push(id);
      const it = { ...t, id, at: [t.at[0] + by[0], t.at[1] + by[1], t.at[2] + by[2]] as V3, name: t.name && (names.get(t.name) ?? t.name), group: t.group && groups.get(t.group), does, locked: undefined };
      doc.put(it, name);
      doc.like(id, t.id);
      return it;
    });
    void all;
    if (from.starts?.length && doc.starts.length < 16) {
      const more = from.starts.slice(0, 16 - doc.starts.length).map((s) => ({ at: [s.at[0] + by[0], s.at[1] + by[1], s.at[2] + by[2]] as V3, turn: s.turn }));
      more.forEach((_, i) => ids.push(START + (doc.starts.length + i)));
      doc.set({ starts: [...doc.starts, ...more] }, name);
    }
    doc.choose(ids);
  });
  return ids;
}
/** What was copied somewhere else, if that is what a text is. */
export function readCut(text: string): Cut | null {
  try {
    const it = JSON.parse(text) as Partial<Cut> | null;
    return it?.zwo === 'things' && Array.isArray(it.things) ? (it as Cut) : null;
  } catch {
    return null;
  }
}

// ---- together, and left alone

/** All those that go with these ones, because they were put together. */
export function withGroups(doc: Doc, ids: Iterable<string>): string[] {
  const out = new Set(ids);
  const groups = new Set([...out].flatMap((id) => doc.thing(id)?.group ?? []));
  if (groups.size) for (const t of doc.things) if (t.group && groups.has(t.group)) out.add(t.id);
  return [...out];
}
/** Puts them together, or apart when they already are. Answers whether they are together now. */
export function group(doc: Doc, ids: Iterable<string>): boolean {
  const all = [...ids].flatMap((id) => doc.thing(id) ?? []);
  const are = all.length > 0 && all.every((t) => t.group && t.group === all[0].group);
  if (!are && all.length < 2) return false;
  const to = are ? undefined : doc.fresh();
  doc.putAll(
    all.map((t) => ({ ...t, group: to })),
    'group',
  );
  return !are;
}
export function lock(doc: Doc, ids: Iterable<string>): boolean {
  const all = [...ids].flatMap((id) => doc.thing(id) ?? []);
  const locked = !all.every((t) => t.locked);
  doc.putAll(
    all.map((t) => ({ ...t, locked: locked || undefined })),
    'lock',
  );
  return locked;
}

// ---- what they do

export type Doing = keyof Does;
/** Changes what things do. `null` takes it away, also when it is their piece that does it. */
export function setDoes<K extends Doing>(doc: Doc, ids: Iterable<string>, doing: K, is: Does[K] | null, pieces: Pieces, joins?: string): void {
  const all = [...ids].flatMap((id) => doc.thing(id) ?? []);
  doc.step(
    'does',
    () =>
      doc.putAll(
        all.map((t) => {
          const own = pieces[t.piece]?.does?.[doing];
          const does: Record<string, unknown> = { ...t.does };
          if (is === null) {
            if (own) does[doing] = false;
            else delete does[doing];
          } else if (own && same(is, own)) delete does[doing];
          else does[doing] = is;
          return { ...t, does: Object.keys(does).length ? (does as Doings) : undefined };
        }),
        'does',
      ),
    joins,
  );
}
export function setWith(doc: Doc, ids: Iterable<string>, option: string, value: number | string | boolean, pieces: Pieces, joins?: string): void {
  doc.step(
    'option',
    () =>
      doc.putAll(
        [...ids].flatMap((id): Thing[] => {
          const t = doc.thing(id);
          const o = t && pieces[t.piece]?.options?.[option];
          if (!t || !o) return [];
          const chosen: Record<string, number | string | boolean> = { ...t.with };
          if (value === o.start) delete chosen[option];
          else chosen[option] = value;
          return [{ ...t, with: Object.keys(chosen).length ? chosen : undefined }];
        }),
        'option',
      ),
    joins,
  );
}
/** `null` gives them back the colour that they come with. */
export function setColor(doc: Doc, ids: Iterable<string>, color: string | null, pieces: Pieces): void {
  doc.putAll(
    [...ids].flatMap((id): Thing[] => {
      const t = doc.thing(id);
      return t ? [{ ...t, color: color === null || color === pieces[t.piece]?.color ? undefined : color }] : [];
    }),
    'color',
  );
}
/** Whether the colour of a thing goes over any of it: a tree has its own, and nothing happens when another is chosen. */
export function takesColor(piece: Piece, made: { parts: readonly { shape: { getAttribute(name: string): unknown } }[] }): boolean {
  if (piece.model) return false;
  return made.parts.some(({ shape }) => {
    const more = shape.getAttribute('more') as { count: number; getX(i: number): number } | undefined;
    for (let i = 0; more && i < more.count; i += 3) if (more.getX(i) > 0.3) return true;
    return false;
  });
}
