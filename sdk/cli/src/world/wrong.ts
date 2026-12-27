import { hasSea, inFull, readWorld, type Finding, type Thing } from '../../../world/src/format.ts';
import type { Both, V3 } from '../../../world/src/piece.ts';
import { PACE } from '../../../world/src/walk.ts';
import { START, type Doc } from './doc.ts';
import { isGoal, type Reach } from './reach.ts';
import { sizeOf, type Pieces, type Shapes, type Space } from './space.ts';
import { checkOf, nameOf, nextCheck, setDoes } from './things.ts';

/**
 * What is wrong with a world, or will not work the way that whoever builds it thinks: each in one line, with the place and
 * with one touch that puts it right.
 */
export type Wrong = {
  rule: string;
  level: Finding['level'];
  /** The things that it is about. */
  ids: readonly string[];
  at?: V3;
  /** In the file, when it was found there. */
  line?: number;
  say: Both;
  fix?: { say: Both; does: (doc: Doc) => void };
};

const m = (v: number) => {
  const r = v < 10 ? Math.ceil(v * 10) / 10 : Math.round(v);
  return { pt: `${String(r).replace('.', ',')} m`, en: `${r} m` };
};
const of = (pieces: Pieces, t: Thing): Both => {
  const { pt, en } = pieces[t.piece]?.name ?? { pt: t.piece, en: t.piece };
  return t.name ? { pt: `${pt} «${t.name}»`, en: `${en} “${t.name}”` } : { pt, en };
};

/** What the reader of the file has to say, with the things that it is about. The same words as `zwo check`. */
export function inFile(doc: Doc, pieces: Pieces): Wrong[] {
  const { findings } = readWorld(doc.text, pieces);
  const world = readWorld(doc.text).world.things;
  return findings
    .filter((f) => f.rule !== 'text.language')
    .map((f): Wrong => {
      const n = /^things\[(\d+)\]/.exec(f.path)?.[1];
      const t = n === undefined ? undefined : world[Number(n)];
      return { rule: f.rule, level: f.level, ids: t ? [t.id] : [], at: t?.at, line: f.line, say: { pt: `${f.message.pt} ${f.fix.pt}`, en: `${f.message.en} ${f.fix.en}` } };
    });
}

/** What can be seen at once, with no walking about. */
export function atOnce(space: Space, lang: 'pt' | 'en'): Wrong[] {
  const { doc, shapes } = space;
  const { pieces } = shapes;
  const out: Wrong[] = [];
  const named = new Map(doc.things.filter((t) => t.name).map((t) => [t.name!, t]));
  const opened = new Set(doc.things.flatMap((t) => (t.does?.button && t.does.button.for ? [t.does.button.for] : [])));
  const near = (t: Thing, which: (o: Thing) => boolean) =>
    doc.things.filter((o) => o.id !== t.id && which(o)).sort((a, b) => far(a, t) - far(b, t))[0] as Thing | undefined;

  const checks = new Map<number, Thing>();
  for (const t of doc.things) {
    if (t.guide) continue;
    const does = shapes.does(t);
    const name = of(pieces, t);
    const n = checkOf(t, pieces);
    if (n !== null) {
      const other = checks.get(n);
      if (!other) checks.set(n, t);
      else
        out.push({
          rule: 'check.twice',
          level: 'warning',
          ids: [t.id, other.id],
          at: t.at,
          say: { pt: `Há dois lugares de volta com o número ${n}.`, en: `Two places to come back to have the number ${n}.` },
          fix: { say: { pt: 'Dar-lhe o número a seguir', en: 'Give it the next number' }, does: (d) => setDoes(d, [t.id], 'check', { n: nextCheck(d, pieces) }, pieces) },
        });
    }
    if (does.opens?.when === 'button' && !(does.opens.button && named.has(does.opens.button)) && !(t.name && opened.has(t.name)))
      out.push({
        rule: 'door.button',
        level: 'warning',
        ids: [t.id],
        at: t.at,
        say: { pt: `${name.pt} espera por um botão, e não há nenhum para ela.`, en: `${name.en} waits for a button, and none is for it.` },
        fix: { say: { pt: 'Pôr um botão ao lado', en: 'Put a button beside it' }, does: (d) => buttonFor(d, space, t.id, lang) },
      });
    if (does.button && !does.button.for && !(t.name && doc.things.some((o) => o.does?.opens && o.does.opens.button === t.name))) {
      const door = near(t, (o) => !!shapes.does(o).opens);
      if (door)
        out.push({
          rule: 'button.nobody',
          level: 'warning',
          ids: [t.id],
          at: t.at,
          say: { pt: `${name.pt} não abre nada.`, en: `${name.en} opens nothing.` },
          fix: { say: { pt: `Que abra ${of(pieces, door).pt}`, en: `Let it open ${of(pieces, door).en}` }, does: (d) => opens(d, t.id, door.id, pieces, lang) },
        });
    }
    if (does.send && !does.send.to) {
      const other = near(t, (o) => !!shapes.does(o).send);
      out.push({
        rule: 'portal.nowhere',
        level: 'warning',
        ids: [t.id],
        at: t.at,
        say: { pt: `${name.pt} não leva a lado nenhum.`, en: `${name.en} leads nowhere.` },
        ...(other ? { fix: { say: { pt: 'Ligá-lo ao mais próximo', en: 'Join it to the nearest one' }, does: (d) => joins(d, t.id, other.id, pieces, lang) } } : {}),
      });
    }
    if (isGoal(does) && !does.send && !does.button) {
      const [, h] = pieces[t.piece]?.size ?? [1, 1, 1];
      const inside = space.around([t.at[0], t.at[1] + (h * sizeOf(t)[1]) / 2, t.at[2]], 0.1).filter((id) => id !== t.id);
      const it = inside.length ? doc.thing(inside[0]) : undefined;
      if (it && !does.check && !does.finish)
        out.push({
          rule: 'take.inside',
          level: 'warning',
          ids: [t.id],
          at: t.at,
          say: { pt: `${name.pt} está dentro de ${of(pieces, it).pt}.`, en: `${name.en} is inside ${of(pieces, it).en}.` },
          fix: { say: { pt: 'Tirá-la de lá', en: 'Take it out of there' }, does: (d) => outOf(d, space, t.id) },
        });
    }
    const land = doc.land;
    if (land && !does.move && (Math.abs(t.at[0]) > land.side / 2 + 40 || Math.abs(t.at[2]) > land.side / 2 + 40 || t.at[1] < -60))
      out.push({ rule: 'thing.lost', level: 'hint', ids: [t.id], at: t.at, say: { pt: `${name.pt} está muito longe do chão.`, en: `${name.en} is far away from the ground.` }, fix: { say: { pt: 'Tirar', en: 'Take it out' }, does: (d) => d.remove([t.id]) } });
  }

  doc.starts.forEach((s, i) => {
    const id = START + i;
    const water = doc.land?.water ?? null;
    const floor = space.under(s.at[0], s.at[2], s.at[1] + 1.2);
    const blocked = space.room(s.at);
    const wrong: Both | null =
      water !== null && s.at[1] < water - 0.5
        ? { pt: 'Aqui começa-se dentro de água.', en: 'People begin in the water here.' }
        : blocked.length
          ? { pt: 'Aqui começa-se dentro de alguma coisa.', en: 'People begin inside something here.' }
          : !floor || floor.at[1] < s.at[1] - 4
            ? { pt: 'Aqui começa-se no ar, e cai-se.', en: 'People begin in the air here, and fall.' }
            : null;
    if (!wrong) return;
    out.push({
      rule: 'start.bad',
      level: 'error',
      ids: [id],
      at: s.at,
      say: wrong,
      fix: {
        say: { pt: 'Levar para o chão mais próximo', en: 'Take it to the nearest ground' },
        does: (d) => {
          const at = goodPlace(space, s.at);
          if (at) d.set({ starts: d.starts.map((o, k) => (k === i ? { ...o, at } : o)) }, 'fix');
        },
      },
    });
  });
  // Whoever is to fall needs somewhere to fall from. Where there is ground under everything, only what hurts puts anybody out.
  const { rules, land } = doc;
  const falls = rules && (rules.lives || rules.wins?.who === 'last' || rules.wins?.who === 'longest');
  const wet = hasSea(land);
  if (falls && land && inFull(rules, wet).water !== 'fall' && !doc.things.some((t) => !t.guide && shapes.does(t).hurt))
    out.push({
      rule: 'rules.nofall',
      level: 'warning',
      ids: [],
      say: { pt: 'Aqui ninguém cai: há chão ou água por baixo de tudo, e nada magoa. Assim ninguém fica de fora.', en: 'Nobody falls here: there is ground or water under everything, and nothing hurts. So nobody is ever out.' },
      ...(wet ? { fix: { say: { pt: 'Quem cai na água perde', en: 'Who falls in the water loses' }, does: (d: Doc) => d.setRules({ water: { is: 'fall' } }) } } : {}),
    });
  // Under a rule that counts one thing, what gives another is worth nothing, and nobody would know why.
  const { wins } = doc.rules ?? {};
  if (wins?.of && (wins.who === 'most' || wins.who === 'fewest')) {
    const what = wins.of;
    const others = doc.things.filter((t) => {
      const { gives } = (!t.guide && shapes.does(t).take) || {};
      return gives && Object.keys(gives).length > 0 && !(what in gives);
    });
    if (others.length) {
      const names = [...new Set(others.map((t) => of(pieces, t)))].slice(0, 3);
      const worth = (t: Thing) => (t.piece === 'star' ? 5 : t.piece === 'gem' ? 3 : 1);
      out.push({
        rule: 'rules.worth',
        level: 'hint',
        ids: others.map((t) => t.id),
        at: others[0].at,
        say: { pt: `Só contam ${what}, e isto dá outra coisa: ${names.map((n) => n.pt).join(', ')}.`, en: `Only ${what} count, and this gives something else: ${names.map((n) => n.en).join(', ')}.` },
        fix: { say: { pt: `Fazer que dê ${what}`, en: `Make it give ${what}` }, does: (d) => d.step('fix', () => others.forEach((t) => setDoes(d, [t.id], 'take', { ...shapes.does(t).take, gives: { [what]: worth(t) } }, pieces))) },
      });
    }
  }
  return out;
}
const far = (a: Thing, b: Thing) => Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1], a.at[2] - b.at[2]);

/** What nobody gets to, once that is worked out. */
export function outOfReach(space: Space, reach: Reach): Wrong[] {
  const { doc, shapes } = space;
  return doc.things.flatMap((t): Wrong[] => {
    const l = reach.lacks.get(t.id);
    if (!l || t.guide || reach.there.has(t.id) || !isGoal(shapes.does(t))) return [];
    const name = of(shapes.pieces, t);
    const [far, up] = [m(l.far), m(l.up)];
    const much: Both = l.up > 0.05 ? (l.far > 0.05 ? { pt: `faltam ${up.pt} para cima e ${far.pt} para lá`, en: `${up.en} up and ${far.en} across are missing` } : { pt: `faltam ${up.pt} para cima`, en: `${up.en} up are missing` }) : l.far > 0.05 ? { pt: `faltam ${far.pt}`, en: `${far.en} are missing` } : { pt: 'está longe de tudo', en: 'it is far from everything' };
    return [
      {
        rule: 'reach.no',
        level: 'warning',
        ids: [t.id],
        at: t.at,
        say: { pt: `Ninguém chega a ${name.pt}: ${much.pt}.`, en: `Nobody gets to ${name.en}: ${much.en}.` },
        fix: { say: { pt: 'Trazer para onde se chega', en: 'Bring it within reach' }, does: (d) => bring(d, t.id, l) },
      },
    ];
  });
}

/** Closer by what is missing, and a little more. */
export function bring(doc: Doc, id: string, l: { far: number; up: number; from: V3; to: V3 }): void {
  const t = doc.thing(id);
  if (!t) return;
  const [dx, dz] = [l.from[0] - l.to[0], l.from[2] - l.to[2]];
  const long = Math.hypot(dx, dz) || 1;
  const by = l.far > 0 ? Math.min(long, l.far + 0.4) : 0;
  doc.put({ ...t, at: [t.at[0] + (dx / long) * by, t.at[1] - (l.up > 0 ? l.up + 0.15 : 0), t.at[2] + (dz / long) * by] }, 'fix');
}
/** On top of what it is inside of, when one jumps up there, and otherwise beside it. */
export function outOf(doc: Doc, space: Space, id: string): void {
  const t = doc.thing(id);
  const top = t && space.under(t.at[0], t.at[2]);
  if (!t || !top) return;
  const at = top.at[1] - (space.height(t.at[0], t.at[2]) ?? -Infinity) < PACE.jump ? top.at : goodPlace(space, t.at);
  if (at) doc.put({ ...t, at }, 'fix');
}
/** The nearest dry ground with room to stand, going round and round from a place. */
export function goodPlace(space: Space, at: V3): V3 | null {
  const water = space.land?.water ?? -Infinity;
  for (let d = 0; d < 120; d += d < 12 ? 1 : 3)
    for (let k = 0; k < (d ? 16 : 1); k++) {
      const a = (k / 16) * 2 * Math.PI;
      const it = space.under(at[0] + Math.sin(a) * d, at[2] + Math.cos(a) * d);
      if (!it || it.at[1] < water + 0.3 || it.way[1] < 0.85 || space.room(it.at).length) continue;
      // The top of a roof is dry too, and nobody wants to begin there.
      if (it.id !== null && Math.abs(it.at[1] - at[1]) > 1.6 && space.land) continue;
      return it.at.map((v) => Math.round(v * 100) / 100) as V3;
    }
  return null;
}
/** A button that opens it, two metres in front of it and a little to the side. */
export function buttonFor(doc: Doc, space: Space, id: string, lang: 'pt' | 'en'): void {
  const door = doc.thing(id);
  if (!door) return;
  const { pieces } = space.shapes;
  doc.step('fix', () => {
    const name = nameOf(doc, id, pieces[door.piece]?.name ?? { pt: 'porta', en: 'door' }, lang);
    const a = ((door.turn ?? 0) * Math.PI) / 180;
    const [x, z] = [door.at[0] + Math.sin(a) * 2.2 + Math.cos(a) * 1.8, door.at[2] + Math.cos(a) * 2.2 - Math.sin(a) * 1.8];
    const it = space.under(x, z, door.at[1] + 2);
    doc.put({ id: doc.fresh(), piece: 'button.floor', at: [x, it?.at[1] ?? door.at[1], z], turn: door.turn, does: { button: { for: name } } }, 'fix');
  });
}
export function opens(doc: Doc, button: string, door: string, pieces: Pieces, lang: 'pt' | 'en'): void {
  doc.step('does', () => {
    const name = nameOf(doc, door, pieces[doc.thing(door)!.piece]?.name ?? { pt: 'porta', en: 'door' }, lang);
    setDoes(doc, [button], 'button', { for: name }, pieces);
    const it = doc.thing(door)!;
    // One that opened by itself, for whoever came near, waits for its button from now on.
    const does = { ...(pieces[it.piece]?.does?.opens as object | undefined), ...(it.does?.opens || undefined) } as { by: V3; when: 'near' };
    if (does.when !== undefined && typeof does.when === 'string') setDoes(doc, [door], 'opens', { ...does, when: 'button' }, pieces);
  });
}
/** Two ways through, each leading to the other. */
export function joins(doc: Doc, a: string, b: string, pieces: Pieces, lang: 'pt' | 'en'): void {
  doc.step('does', () => {
    const name = (id: string) => nameOf(doc, id, pieces[doc.thing(id)!.piece]?.name ?? { pt: 'portal', en: 'portal' }, lang);
    const [an, bn] = [name(a), name(b)];
    setDoes(doc, [a], 'send', { to: bn }, pieces);
    const other = doc.thing(b)!.does?.send;
    if (!other || !other.to) setDoes(doc, [b], 'send', { to: an }, pieces);
  });
}

// ---- how much it is for a phone

/** What a phone of the middle range draws in each picture, sixty times a second (docs/tech/worlds.md, 6). */
export const PHONE = 150_000;
/** The ground, the sea, the sky and a few people are always there. */
const ALWAYS = 34_000;
const counted = new WeakMap<Shapes, Map<string, { near: number; far: number; r: number }>>();
function heavy(shapes: Shapes, t: Thing) {
  let all = counted.get(shapes);
  if (!all) counted.set(shapes, (all = new Map()));
  const key = `${t.piece}|${t.with ? JSON.stringify(t.with) : ''}`;
  let it = all.get(key);
  if (!it) {
    const piece = shapes.pieces[t.piece];
    const count = (detail: 0 | 1) => piece?.make(t.with ?? {}, detail).parts.reduce((n, p) => n + (p.shape.getIndex()?.count ?? p.shape.getAttribute('position').count) / 3, 0) ?? 0;
    it = { near: count(1), far: count(0), r: Math.hypot(...(piece?.size ?? [1, 1, 1])) / 2 };
    all.set(key, it);
  }
  return it;
}
/** How much is drawn where the most is seen at once: 1 is as much as a phone can do. And where that is. */
export function* weigh(space: Space): Generator<void, { much: number; at: V3 }> {
  const { doc, shapes } = space;
  const places = new Map<string, { at: V3; n: number }>();
  let k = 0;
  const all: { x: number; z: number; near: number; far: number; r: number }[] = [];
  for (const t of doc.things) {
    if (++k % 12 === 0) yield;
    if (t.guide) continue;
    const it = heavy(shapes, t);
    all.push({ x: t.at[0], z: t.at[2], near: it.near, far: it.far, r: it.r * Math.max(...sizeOf(t)) });
    const key = `${Math.round(t.at[0] / 24)},${Math.round(t.at[2] / 24)}`;
    const had = places.get(key) ?? { at: t.at, n: 0 };
    places.set(key, { at: had.at, n: had.n + it.far });
  }
  let best = { much: ALWAYS / PHONE, at: doc.starts[0]?.at ?? ([0, 0, 0] as V3) };
  for (const { at } of [...doc.starts.map((s) => ({ at: s.at })), ...[...places.values()].sort((a, b) => b.n - a.n).slice(0, 5)]) {
    yield;
    // Of the whole circle around somebody a phone shows a little more than an eighth.
    const ways = new Float64Array(16);
    for (const it of all) {
      const [dx, dz] = [it.x - at[0], it.z - at[2]];
      const far = Math.hypot(dx, dz) / it.r;
      if (far > 130) continue;
      const n = Math.round((Math.atan2(dx, dz) / (2 * Math.PI)) * 16 + 16) % 16;
      ways[n] += far < 6.5 ? it.near : it.far;
    }
    const seen = Math.max(...Array.from(ways, (v, i) => v + ways[(i + 1) % 16] + ways[(i + 15) % 16] * 0.5));
    // What stands near is drawn once more for its shadow.
    const much = (ALWAYS + seen * 1.2) / PHONE;
    if (much > best.much) best = { much, at };
  }
  return best;
}
