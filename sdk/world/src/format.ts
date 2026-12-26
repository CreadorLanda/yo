import { inJson, brokenAt } from './json.ts';
import type { Both, Chosen, Option, V3 } from './piece.ts';

/** The world file. Nothing here draws: the game, the editor and `zwo check` use the same. */

export type Ground = 'grass' | 'dry' | 'sand' | 'red' | 'earth' | 'stone' | 'path' | 'snow' | 'mud' | 'moss' | 'flowers' | 'tiles';
/** In the order of the numbers in `paint`. */
export const GROUNDS: readonly Ground[] = ['grass', 'dry', 'sand', 'red', 'earth', 'stone', 'path', 'snow', 'mud', 'moss', 'flowers', 'tiles'];

export type SkyLook = 'theme' | 'morning' | 'noon' | 'sunset' | 'night' | 'storm' | 'dream';
export const SKIES: readonly SkyLook[] = ['theme', 'morning', 'noon', 'sunset', 'night', 'storm', 'dream'];

/** The colours of the kit that have a name. `main` and `pop` are of the theme of the person. */
export const COLORS = ['main', 'pop', 'clay', 'sand', 'sun', 'coral', 'rose', 'plum', 'night', 'sea', 'sky', 'mint', 'leaf', 'olive', 'wood', 'stone', 'bone', 'snow', 'ink'] as const;

export type Land = {
  side: number;
  cells: number;
  /** Metres, row by row from north to south. (cells + 1)² of them. */
  heights: Float32Array;
  paint: Uint8Array;
  water: number | null;
  beyond: 'sea' | 'sand' | 'hills' | 'nothing';
};

export type Sky = { look: SkyLook; clouds: number; haze: number; wind: number };

export type Does = {
  move?: { by: V3; in: number; wait?: number; ease?: 'soft' | 'even' | 'snap'; way?: 'back' | 'loop' | 'once'; late?: number };
  spin?: { in: number; around?: 'x' | 'y' | 'z'; late?: number };
  swing?: { angle: number; in: number; around?: 'x' | 'z'; late?: number };
  blink?: { on: number; off: number; late?: number };
  crumble?: { after: number; back: number };
  bounce?: { high: number };
  push?: { by: V3 };
  slip?: { much: number };
  take?: { gives?: Record<string, number>; back?: number };
  check?: { n: number };
  hurt?: { how?: 'back' | 'out'; push?: number };
  finish?: Record<string, never>;
  send?: { to: string };
  opens?: { by: V3; when: 'near' | 'button' | Record<string, number>; button?: string; stays?: number };
  button?: { for?: string };
  says?: { text: Both; near?: number };
  sits?: Record<string, never>;
  rides?: { speed: number; seats: number; kind: 'car' | 'boat' | 'kite' };
  climbs?: Record<string, never>;
  swims?: Record<string, never>;
  sound?: { file: string; near?: number };
};
/** What a thing does, over what its piece does by itself. `false` takes that away: a coin that nobody can take. */
export type Doings = { [K in keyof Does]?: Does[K] | false };

export type Thing = {
  id: string;
  piece: string;
  at: V3;
  turn?: number;
  tilt?: [x: number, z: number];
  size?: number | V3;
  color?: string;
  name?: string;
  tags?: readonly string[];
  with?: Chosen;
  does?: Doings;
  /** False: it falls, rolls and is pushed. */
  still?: boolean;
  /** Seen, and not touched. */
  ghost?: boolean;
  /** Those with the same one are chosen and moved together in the editor. A game does not look at it. */
  group?: string;
  /** Only seen in the editor: where the piece before ends, how far a jump goes. In the game it is not there. */
  guide?: boolean;
  /** The editor leaves it where it is until it is let go. A game does not look at it. */
  locked?: boolean;
};

/** How it is played, with no code: who wins, rounds, lives, teams. `world.rounds` takes the same. */
export type Rules = {
  wins?: { who: 'first' | 'most' | 'fewest' | 'last' | 'longest' | 'nobody'; of?: string };
  round?: { lasts?: number; count?: number; least?: number; rest?: number };
  lives?: { n: number };
  back?: { to: 'check' | 'start' };
  water?: { is: 'swim' | 'fall' };
  teams?: { colors: readonly [string, string] };
  podium?: Record<string, never> | false;
};
/** The same with nothing left to guess. */
export type RulesInFull = {
  wins: { who: NonNullable<Rules['wins']>['who']; of?: string };
  round: { lasts: number; count: number; least: number; rest: number };
  /** Null: nobody goes out for falling. */
  lives: number | null;
  back: 'check' | 'start';
  /** Who gets into the water swims there, or fell. */
  water: 'swim' | 'fall';
  teams: readonly [string, string] | null;
  podium: boolean;
};
/** What is meant by the rules of a file: the editor shows this, and the game plays it. `sea`: whether the land has water. */
export function inFull({ wins, round, lives, back, water, teams, podium }: Rules, sea = false): RulesInFull {
  const who = wins?.who ?? 'nobody';
  return {
    wins: { who, of: wins?.of },
    round: { lasts: round?.lasts ?? (who === 'last' || who === 'nobody' ? 0 : 120), count: round?.count ?? 3, least: round?.least ?? 1, rest: round?.rest ?? 7 },
    lives: lives?.n ?? (who === 'last' ? 1 : null),
    back: back?.to ?? 'check',
    // Where there is a sea nobody could fall otherwise, and a game of who falls would never end.
    water: water?.is ?? (sea && (who === 'last' || lives) ? 'fall' : 'swim'),
    teams: teams?.colors ?? null,
    podium: podium !== false && who !== 'nobody',
  };
}

export type WorldFile = {
  name: string;
  land: Land | null;
  sky: Sky;
  starts: readonly { at: V3; turn: number }[];
  rules?: Rules;
  /** What people read for what is counted here, by its name in `take.gives`: `{ "luzes": { "pt": "luzes", "en": "lanterns" } }`. */
  words?: Readonly<Record<string, Both>>;
  things: readonly Thing[];
};

/** Something that is wrong in a file, or could be better: the same as the checks of the server say of a package. */
export type Finding = {
  rule: string;
  /** What is an `error` was left out or put right, and the world is not what was written. */
  level: 'error' | 'warning' | 'hint';
  /** Where in the file: `things[3].does.move.in`. Empty when it is about all of it. */
  path: string;
  /** From 1 on. 0 when what was read was not text. */
  line: number;
  message: Both;
  fix: Both;
};

/** Whether there is a sea around or in this land. */
export const hasSea = (land: Pick<Land, 'water'> | null | undefined): boolean => typeof land?.water === 'number';

/** The most there may be of each thing. */
export const MOST = { things: 4000, starts: 16, tags: 8, side: 400, cells: 256, gives: 8, file: 4 * 1024 * 1024 } as const;
const PER_RULE = 3;
const IN_ALL = 200;

// ---- what is wrong, kept as it is found

type Way = readonly (string | number)[];
const said = (way: Way) => way.reduce<string>((s, k) => (typeof k === 'number' ? `${s}[${k}]` : s ? `${s}.${k}` : k), '');

class Notes {
  private readonly list: (Omit<Finding, 'line' | 'path'> & { way: Way })[] = [];
  private readonly more = new Map<string, number>();
  add(level: Finding['level'], rule: string, way: Way, message: [pt: string, en: string], fix: [pt: string, en: string]) {
    const n = (this.more.get(rule) ?? 0) + 1;
    this.more.set(rule, n);
    if (n > PER_RULE) return;
    this.list.push({ rule, level, way, message: { pt: message[0], en: message[1] }, fix: { pt: fix[0], en: fix[1] } });
  }
  /** The word that was meant, when there is still somebody to tell: to look for it among thousands takes long, and is done a few times. */
  meant(rule: string, word: string, of: Iterable<string>): string | undefined {
    return (this.more.get(rule) ?? 0) < PER_RULE ? closest(word, of) : undefined;
  }
  /** What is worst first, and then in the order of the file. */
  done(text?: string): Finding[] {
    const lines = text === undefined ? new Map<string, number>() : inJson(text, this.list.map((f) => f.way));
    const last = new Map(this.list.map((f, i) => [f.rule, i]));
    for (const [rule, i] of last) {
      const over = this.more.get(rule)! - PER_RULE;
      if (over <= 0) continue;
      this.list[i].message.pt += ` Há mais ${over} assim.`;
      this.list[i].message.en += ` There are ${over} more like this.`;
    }
    const rank = { error: 0, warning: 1, hint: 2 };
    return this.list
      .map(({ way, ...f }) => ({ ...f, path: said(way), line: lines.get(JSON.stringify(way)) ?? 0 }))
      .sort((a, b) => rank[a.level] - rank[b.level] || a.line - b.line)
      .slice(0, IN_ALL)
      .map(({ rule, level, path, line, message, fix }) => ({ rule, level, path, line, message, fix }));
  }
}

// ---- reading, one kind of value at a time. Each answers with something safe, or with nothing.

type Any = Record<string, unknown>;
const isAny = (v: unknown): v is Any => typeof v === 'object' && v !== null && !Array.isArray(v);
const owns = (of: object, k: string) => Object.prototype.hasOwnProperty.call(of, k);
const round = (v: number, much = 1000) => {
  const r = Math.round(v * much) / much;
  return r === 0 ? 0 : r;
};
const LEAVE_OUT: [string, string] = ['Corrige ou tira esta parte.', 'Put it right, or take this part out.'];

class Reader {
  constructor(readonly notes: Notes) {}

  private kind(way: Way, pt: string, en: string) {
    this.notes.add('error', 'field.kind', way, [`"${said(way)}" tem de ser ${pt}.`, `"${said(way)}" has to be ${en}.`], LEAVE_OUT);
  }
  number(v: unknown, way: Way, min: number, max: number, whole = false): number | undefined {
    if (v === undefined) return undefined;
    if (typeof v !== 'number' || !isFinite(v)) return void this.kind(way, 'um número', 'a number');
    const it = Math.min(max, Math.max(min, whole ? Math.round(v) : round(v)));
    if (v < min || v > max)
      this.notes.add(
        'warning',
        'number.range',
        way,
        [`"${said(way)}" é ${v}, e vai de ${min} a ${max}. Ficou ${it}.`, `"${said(way)}" is ${v}, and it goes from ${min} to ${max}. It was made ${it}.`],
        [`Põe um número entre ${min} e ${max}.`, `Write a number between ${min} and ${max}.`],
      );
    return it;
  }
  three(v: unknown, way: Way, min: number, max: number): V3 | undefined {
    if (v === undefined) return undefined;
    if (!Array.isArray(v) || v.length !== 3) return void this.kind(way, 'três números: [x, y, z]', 'three numbers: [x, y, z]');
    const all = v.map((n, i) => this.number(n, [...way, i], min, max));
    return all.some((n) => n === undefined) ? undefined : (all as V3);
  }
  one<T extends string>(v: unknown, way: Way, of: readonly T[]): T | undefined {
    if (v === undefined) return undefined;
    if (of.includes(v as T)) return v as T;
    this.notes.add(
      'error',
      'field.choice',
      way,
      [`"${said(way)}" não pode ser ${show(v)}.`, `"${said(way)}" cannot be ${show(v)}.`],
      [`Escolhe uma destas: ${of.join(', ')}.`, `Choose one of these: ${of.join(', ')}.`],
    );
    return undefined;
  }
  text(v: unknown, way: Way, most: number): string | undefined {
    if (v === undefined) return undefined;
    if (typeof v !== 'string') return void this.kind(way, 'um texto', 'a text');
    // eslint-disable-next-line no-control-regex
    const clean = v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim();
    if ([...clean].length <= most) return clean || undefined;
    this.notes.add(
      'warning',
      'text.long',
      way,
      [`"${said(way)}" tem mais de ${most} letras, e foi cortado.`, `"${said(way)}" has more than ${most} letters, and was cut.`],
      [`Encurta-o para ${most} letras.`, `Make it ${most} letters or less.`],
    );
    return [...clean].slice(0, most).join('');
  }
  both(v: unknown, way: Way, most: number): Both | undefined {
    if (v === undefined) return undefined;
    if (typeof v === 'string') {
      const it = this.text(v, way, most);
      return it === undefined ? undefined : { pt: it, en: it };
    }
    if (!isAny(v)) return void this.kind(way, 'um texto em duas línguas: { "pt", "en" }', 'a text in two languages: { "pt", "en" }');
    const [pt, en] = [this.text(v.pt, [...way, 'pt'], most), this.text(v.en, [...way, 'en'], most)];
    if (pt === undefined && en === undefined) return undefined;
    if (pt === undefined || en === undefined)
      this.notes.add('hint', 'text.language', way, [`"${said(way)}" só está numa língua.`, `"${said(way)}" is in one language only.`], [
        'Escreve-o também na outra, em "pt" e em "en".',
        'Write it in the other one too, in "pt" and in "en".',
      ]);
    return { pt: (pt ?? en)!, en: (en ?? pt)! };
  }
  yes(v: unknown, way: Way): boolean | undefined {
    if (v === undefined || typeof v === 'boolean') return v;
    return void this.kind(way, 'true ou false', 'true or false');
  }
  color(v: unknown, way: Way): string | undefined {
    if (v === undefined) return undefined;
    if (typeof v === 'string') {
      if ((COLORS as readonly string[]).includes(v)) return v;
      if (/^#[0-9a-f]{6}$/i.test(v)) return v.toUpperCase();
      if (/^#[0-9a-f]{3}$/i.test(v)) return v.replace(/[0-9a-f]/gi, '$&$&').toUpperCase();
    }
    this.notes.add(
      'error',
      'field.color',
      way,
      [`"${said(way)}" não é uma cor: ${show(v)}.`, `"${said(way)}" is not a colour: ${show(v)}.`],
      [`Usa ${COLORS.join(', ')}, ou uma como #FF7A59.`, `Use ${COLORS.join(', ')}, or one like #FF7A59.`],
    );
    return undefined;
  }
  /** What is written and nobody knows. */
  rest(v: Any, way: Way, known: readonly string[]) {
    for (const k of Object.keys(v))
      if (!known.includes(k)) {
        const near = this.notes.meant('field.unknown', k, known);
        this.notes.add(
          'warning',
          'field.unknown',
          [...way, k],
          [`"${said([...way, k])}" não existe, e não faz nada.`, `"${said([...way, k])}" does not exist, and does nothing.`],
          near ? [`Querias dizer "${near}"?`, `Did you mean "${near}"?`] : ['Tira-o.', 'Take it out.'],
        );
      }
  }
  /** Something without which the rest of it means nothing. */
  missing(way: Way, what: string) {
    this.notes.add('error', 'field.missing', way, [`Falta "${what}" em "${said(way)}".`, `"${what}" is missing in "${said(way)}".`], [
      'Escreve-o, ou tira esta parte. O que cada uma leva está nos tipos de @zwosocial/world, em Does e em Rules.',
      'Write it, or take this part out. What each one takes is in the types of @zwosocial/world, in Does and in Rules.',
    ]);
  }
}

const show = (v: unknown) => {
  const s = JSON.stringify(v) ?? 'undefined';
  return s.length > 40 ? `${s.slice(0, 40)}…` : s;
};

/** The word of a list that is nearest to one that somebody wrote, if it is near at all. */
export function closest(word: string, of: Iterable<string>): string | undefined {
  let best: string | undefined;
  let least = Math.max(2, Math.floor(word.length / 3)) + 1;
  for (const it of of) {
    if (Math.abs(it.length - word.length) >= least) continue;
    let row = Array.from({ length: it.length + 1 }, (_, i) => i);
    for (let i = 1; i <= word.length; i++) {
      const next = [i];
      for (let j = 1; j <= it.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (word[i - 1] === it[j - 1] ? 0 : 1));
      row = next;
    }
    if (row[it.length] < least) [best, least] = [it, row[it.length]];
  }
  return best;
}

// ---- what things do

type Said = Record<string, unknown>;
type Doing = keyof Does;
/** The fields that a sentence has, and how each is read. `must`: without it, it is nothing. */
type Sentence = { must: readonly string[]; all: Record<string, (r: Reader, v: unknown, way: Way) => unknown> };
const DOES: { [K in Doing]: Sentence } = (() => {
  const n = (min: number, max: number, whole = false) => (r: Reader, v: unknown, way: Way) => r.number(v, way, min, max, whole);
  const v3 = (most: number) => (r: Reader, v: unknown, way: Way) => r.three(v, way, -most, most);
  const of = (...all: string[]) => (r: Reader, v: unknown, way: Way) => r.one(v, way, all);
  const words = (most: number) => (r: Reader, v: unknown, way: Way) => r.text(v, way, most);
  const counts = (r: Reader, v: unknown, way: Way) => {
    if (v === undefined) return undefined;
    if (!isAny(v)) return void r.three(0, way, 0, 0);
    const out: Record<string, number> = {};
    for (const [k, much] of Object.entries(v).slice(0, MOST.gives)) {
      const [name, it] = [k.trim().slice(0, 24), r.number(much, [...way, k], -1e6, 1e6)];
      if (name && name !== '__proto__' && it !== undefined) out[name] = it;
    }
    return out;
  };
  const late = n(-600, 600);
  return {
    move: { must: ['by', 'in'], all: { by: v3(400), in: n(0.2, 600), wait: n(0, 600), ease: of('soft', 'even', 'snap'), way: of('back', 'loop', 'once'), late } },
    spin: { must: ['in'], all: { in: n(-600, 600), around: of('x', 'y', 'z'), late } },
    swing: { must: ['angle', 'in'], all: { angle: n(-180, 180), in: n(0.4, 600), around: of('x', 'z'), late } },
    blink: { must: ['on', 'off'], all: { on: n(0.2, 600), off: n(0.2, 600), late } },
    crumble: { must: [], all: { after: n(0, 60), back: n(0.5, 600) } },
    bounce: { must: ['high'], all: { high: n(0.2, 60) } },
    push: { must: ['by'], all: { by: v3(60) } },
    slip: { must: [], all: { much: n(0, 1) } },
    take: { must: [], all: { gives: counts, back: n(0.2, 3600) } },
    check: { must: [], all: { n: n(0, 999, true) } },
    hurt: { must: [], all: { how: of('back', 'out'), push: n(0, 30) } },
    finish: { must: [], all: {} },
    send: { must: ['to'], all: { to: words(40) } },
    opens: {
      must: ['by'],
      all: {
        by: v3(50),
        when: (r, v, way) => (isAny(v) ? counts(r, v, way) : r.one(v, way, ['near', 'button'])),
        button: words(40),
        stays: n(0.2, 3600),
      },
    },
    button: { must: [], all: { for: words(40) } },
    says: { must: ['text'], all: { text: (r, v, way) => r.both(v, way, 200), near: n(0.5, 60) } },
    sits: { must: [], all: {} },
    rides: { must: [], all: { speed: n(1, 60), seats: n(1, 8, true), kind: of('car', 'boat', 'kite') } },
    climbs: { must: [], all: {} },
    swims: { must: [], all: {} },
    sound: { must: ['file'], all: { file: sound, near: n(1, 200) } },
  };
  function sound(r: Reader, v: unknown, way: Way) {
    const it = r.text(v, way, 200);
    if (it === undefined || /^(?!.*\.\.)[\w][\w./-]*\.(mp3|ogg|wav|m4a|webm)$/i.test(it)) return it;
    r.notes.add('error', 'sound.file', way, [`"${it}" não é um ficheiro de som do jogo.`, `"${it}" is not a sound file of the game.`], [
      'Põe o som na pasta public e escreve o seu caminho, como "sons/mar.mp3".',
      'Put the sound in the folder public and write its path, like "sounds/sea.mp3".',
    ]);
    return undefined;
  }
})();
export const DOINGS = Object.keys(DOES) as readonly Doing[];
/** What is meant where nothing is said. */
const USUAL: { [K in Doing]?: Said } = {
  crumble: { after: 0.7, back: 4 },
  slip: { much: 0.8 },
  check: { n: 0 },
  opens: { when: 'near' },
  rides: { speed: 14, seats: 2, kind: 'car' },
};

/** What is said in sentences: a name, and its measures. `true` is the usual ones, and `false` takes away what would be there. */
function readSentences(r: Reader, v: unknown, way: Way, table: Record<string, Sentence>, usual: Record<string, Said | undefined>): Said | undefined {
  if (v === undefined) return undefined;
  if (!isAny(v)) {
    r.notes.add('error', 'field.kind', way, [`"${said(way)}" tem de ser um objeto.`, `"${said(way)}" has to be an object.`], LEAVE_OUT);
    return undefined;
  }
  const names = Object.keys(table);
  r.rest(v, way, names);
  const out: Said = {};
  for (const name of names) {
    const it = v[name];
    if (it === undefined) continue;
    if (it === false) {
      out[name] = false;
      continue;
    }
    const here = [...way, name];
    const { must, all } = table[name];
    if (!isAny(it) && it !== true) {
      r.notes.add('error', 'field.kind', here, [`"${said(here)}" tem de ser um objeto.`, `"${said(here)}" has to be an object.`], LEAVE_OUT);
      continue;
    }
    const from = it === true ? {} : it;
    r.rest(from, here, Object.keys(all));
    const read: Said = {};
    for (const [k, how] of Object.entries(all)) {
      const got = how(r, from[k], [...here, k]) ?? usual[name]?.[k];
      if (got !== undefined) read[k] = got;
    }
    const lacks = must.find((k) => read[k] === undefined);
    if (lacks === undefined) out[name] = read;
    else if (from[lacks] === undefined) r.missing(here, lacks);
  }
  return out;
}
function readDoes(r: Reader, v: unknown, way: Way): Doings | undefined {
  const out = readSentences(r, v, way, DOES, USUAL);
  if (!out) return undefined;
  const { spin, opens } = out as Does;
  if (spin && Math.abs(spin.in) < 0.4) {
    r.notes.add('warning', 'spin.fast', [...way, 'spin', 'in'], ['Uma volta em menos de 0,4 s é tão depressa que não se vê.', 'A turn in less than 0.4 s is so fast that nobody sees it.'], [
      'Põe 0.4 ou mais.',
      'Write 0.4 or more.',
    ]);
    spin.in = spin.in < 0 ? -0.4 : 0.4;
  }
  // A door that waits for a button has to be found by it, or to say which one it waits for.
  if (opens?.button) opens.when = 'button';
  return Object.keys(out).length ? (out as Doings) : undefined;
}

/**
 * What a script says that a thing does while the game runs, or another phone: read as the file is. `now` is what it does
 * already, for whoever only says what is another measure of it.
 */
export function readDoings(v: unknown, now: Does = {}): { does: Doings; findings: Finding[] } {
  const notes = new Notes();
  const whole = isAny(v) ? Object.fromEntries(Object.entries(v).map(([k, it]) => [k, owns(now, k) && (it === true || isAny(it)) ? { ...now[k as Doing], ...(it === true ? {} : it) } : it])) : v;
  const does = readDoes(new Reader(notes), whole, ['does']) ?? {};
  return { does, findings: notes.done() };
}
/** A colour of the kit, or `#RRGGBB`. */
export const isColor = (v: unknown): v is string => typeof v === 'string' && ((COLORS as readonly string[]).includes(v) || /^#[0-9a-f]{6}$/i.test(v));

// ---- how it is played

const RULES: { [K in keyof Rules]-?: Sentence } = {
  wins: { must: ['who'], all: { who: (r, v, way) => r.one(v, way, ['first', 'most', 'fewest', 'last', 'longest', 'nobody']), of: (r, v, way) => r.text(v, way, 24) } },
  round: {
    must: [],
    all: {
      lasts: (r, v, way) => r.number(v, way, 0, 3600),
      count: (r, v, way) => r.number(v, way, 0, 10, true),
      least: (r, v, way) => r.number(v, way, 1, 8, true),
      rest: (r, v, way) => r.number(v, way, 1, 600),
    },
  },
  lives: { must: ['n'], all: { n: (r, v, way) => r.number(v, way, 1, 99, true) } },
  back: { must: ['to'], all: { to: (r, v, way) => r.one(v, way, ['check', 'start']) } },
  water: { must: ['is'], all: { is: (r, v, way) => r.one(v, way, ['swim', 'fall']) } },
  teams: { must: ['colors'], all: { colors: readTeams } },
  podium: { must: [], all: {} },
};
export const RULE_NAMES = Object.keys(RULES) as readonly (keyof Rules)[];
const USUAL_RULES: Record<string, Said> = { lives: { n: 3 }, back: { to: 'check' }, water: { is: 'fall' }, teams: { colors: ['coral', 'sea'] } };

function readTeams(r: Reader, v: unknown, way: Way): [string, string] | undefined {
  if (v === undefined) return undefined;
  const all = Array.isArray(v) && v.length === 2 ? v.map((c, i) => r.color(c, [...way, i])) : [];
  const [a, b] = all;
  if (a && b && a !== b && ![a, b].some((c) => c === 'main' || c === 'pop')) return [a, b];
  if (all.length !== 2 || (a && b))
    r.notes.add('error', 'teams.colors', way, ['As equipas têm duas cores diferentes, que são as mesmas em todos os telemóveis.', 'Teams have two different colours, and the same ones on every phone.'], [
      'Escreve duas, como ["coral", "sea"], sem "main" nem "pop".',
      'Write two, like ["coral", "sea"], without "main" or "pop".',
    ]);
  return undefined;
}

/** `gives`: what things give in this world, and `ends`: whether there is somewhere to arrive. */
function readRules(r: Reader, v: unknown, gives: ReadonlySet<string>, ends: boolean, code?: string): Rules | undefined {
  const out = readSentences(r, v, ['rules'], RULES, USUAL_RULES);
  if (!out) return undefined;
  // Only a podium is there without being asked for.
  for (const k of Object.keys(out)) if (out[k] === false && k !== 'podium') delete out[k];
  const rules = out as Rules;
  const { wins } = rules;
  const { notes } = r;
  if (wins?.who === 'most' || wins?.who === 'fewest') {
    const way = ['rules', 'wins', 'of'];
    if (wins.of === undefined && gives.size === 1) [wins.of] = gives;
    if (wins.of === undefined) {
      r.missing(['rules', 'wins'], 'of');
      delete rules.wins;
    } else if (code !== undefined && !gives.has(wins.of) && !code.includes(wins.of)) {
      const near = notes.meant('rules.gives', wins.of, gives);
      notes.add('warning', 'rules.gives', way, [`Nada neste mundo dá "${wins.of}".`, `Nothing in this world gives "${wins.of}".`], near ? [`Querias dizer "${near}"?`, `Did you mean "${near}"?`] : ['Põe-no em "take.gives" de alguma coisa, ou dá-o num script.', 'Put it in "take.gives" of something, or give it in a script.']);
    }
  } else if (wins) delete wins.of;
  if (wins?.who === 'first' && !ends) notes.add('warning', 'rules.finish', ['rules', 'wins'], ['Ganha quem chegar primeiro, e não há onde chegar.', 'Who arrives first wins, and there is nowhere to arrive.'], ['Põe "finish" numa coisa.', 'Put "finish" on something.']);
  if (rules.wins && ['most', 'fewest', 'longest'].includes(rules.wins.who) && inFull(rules).round.lasts === 0)
    notes.add('warning', 'rules.endless', ['rules', 'round', 'lasts'], ['Assim a ronda nunca acaba.', 'Like this the round never ends.'], ['Diz quantos segundos dura.', 'Say how many seconds it lasts.']);
  return Object.keys(rules).length ? rules : undefined;
}

/** The rules that a script gives: read as those of a file are. */
export function readRulesOf(v: unknown, gives: ReadonlySet<string>, ends: boolean): { rules?: Rules; findings: Finding[] } {
  const notes = new Notes();
  const rules = readRules(new Reader(notes), v, gives, ends, undefined);
  return { rules, findings: notes.done() };
}

// ---- the parts of a file

export type ReadHow = {
  /**
   * The scripts of the game, one after the other. With them it is said when nothing gives what a rule counts, in the world or in
   * the code. Without them it is not known, and nothing is said.
   */
  code?: string;
  /** The world is about to be played: what is only of use to whoever makes it is not looked at. */
  plays?: boolean;
};
/** What has to be known of the pieces to look at a file. */
export type Known = Readonly<Record<string, { options?: Readonly<Record<string, Option>>; does?: unknown }>>;

function readWith(r: Reader, v: unknown, way: Way, options: Readonly<Record<string, Option>> | undefined): Chosen | undefined {
  if (v === undefined) return undefined;
  if (!isAny(v)) {
    r.notes.add('error', 'field.kind', way, [`"${said(way)}" tem de ser um objeto.`, `"${said(way)}" has to be an object.`], LEAVE_OUT);
    return undefined;
  }
  const out: Record<string, number | string | boolean> = {};
  if (options) r.rest(v, way, Object.keys(options));
  for (const [k, it] of Object.entries(v).slice(0, 32)) {
    const here = [...way, k];
    if (!options) {
      // Of a piece that is not known here, what cannot do harm is kept.
      if (typeof it === 'boolean') out[k] = it;
      else if (typeof it === 'number' && isFinite(it)) out[k] = round(Math.min(1e6, Math.max(-1e6, it)));
      else if (typeof it === 'string') out[k] = it.slice(0, 200);
      continue;
    }
    if (!owns(options, k)) continue;
    const o = options[k];
    const got =
      o.kind === 'number' ? r.number(it, here, o.min, o.max) : o.kind === 'yes' ? r.yes(it, here) : o.kind === 'text' ? r.text(it, here, o.most) : r.one(it, here, o.of.map((x) => x.id));
    if (got !== undefined) out[k] = got;
  }
  return Object.keys(out).length ? out : undefined;
}

const ID = /^[a-z0-9]{1,12}$/;
const PIECE = /^[a-z][a-z0-9]*(\.[a-z0-9][a-zA-Z0-9_-]*){0,3}$/;
const FIELDS = ['id', 'piece', 'at', 'turn', 'tilt', 'size', 'color', 'name', 'tags', 'with', 'does', 'still', 'ghost', 'guide', 'group', 'locked'];

function readThing(r: Reader, v: unknown, way: Way, known: Known | undefined): (Omit<Thing, 'id'> & { id?: string }) | null {
  const { notes } = r;
  if (!isAny(v)) {
    notes.add('error', 'field.kind', way, [`"${said(way)}" tem de ser um objeto.`, `"${said(way)}" has to be an object.`], LEAVE_OUT);
    return null;
  }
  r.rest(v, way, FIELDS);
  const { piece } = v;
  if (typeof piece !== 'string' || !PIECE.test(piece)) {
    if (piece === undefined) r.missing(way, 'piece');
    else notes.add('error', 'piece.name', [...way, 'piece'], [`${show(piece)} não é o nome de uma peça.`, `${show(piece)} is not the name of a piece.`], ['Escreve um como "tree.palm".', 'Write one like "tree.palm".']);
    return null;
  }
  const mine = piece.startsWith('my.');
  if (known && !mine && !owns(known, piece)) {
    const near = notes.meant('piece.unknown', piece, Object.keys(known));
    notes.add(
      'error',
      'piece.unknown',
      [...way, 'piece'],
      [`A peça "${piece}" não existe no kit, e ficou de fora.`, `There is no piece "${piece}" in the kit, and it was left out.`],
      near ? [`Querias dizer "${near}"?`, `Did you mean "${near}"?`] : ['As do jogo começam por "my.". As do kit estão no Estúdio.', 'Those of the game begin with "my.". Those of the kit are in the Studio.'],
    );
    return null;
  }
  const at = r.three(v.at, [...way, 'at'], -1000, 1000);
  if (!at) {
    if (v.at === undefined) r.missing(way, 'at');
    return null;
  }
  const out: Omit<Thing, 'id'> & { id?: string } = { piece, at };
  if (typeof v.id === 'string' && ID.test(v.id)) out.id = v.id;
  else if (v.id !== undefined)
    notes.add('warning', 'id.shape', [...way, 'id'], [`${show(v.id)} não serve de "id", e ficou com outro.`, `${show(v.id)} will not do as an "id", and it got another one.`], [
      'Usa até 12 letras pequenas e algarismos.',
      'Use up to 12 small letters and digits.',
    ]);
  const turn = r.number(v.turn, [...way, 'turn'], -3600, 3600);
  if (turn !== undefined && turn % 360 !== 0) out.turn = round(((turn % 360) + 360) % 360);
  if (v.tilt !== undefined) {
    const tilt = Array.isArray(v.tilt) && v.tilt.length === 2 ? r.three([...(v.tilt as unknown[]), 0], [...way, 'tilt'], -180, 180) : undefined;
    if (tilt) {
      if (tilt[0] || tilt[1]) out.tilt = [tilt[0], tilt[1]];
    } else notes.add('error', 'field.kind', [...way, 'tilt'], [`"${said(way)}.tilt" tem de ser dois números: [x, z].`, `"${said(way)}.tilt" has to be two numbers: [x, z].`], LEAVE_OUT);
  }
  if (Array.isArray(v.size)) {
    const size = r.three(v.size, [...way, 'size'], 0.1, 20);
    if (size) {
      if (size[0] !== size[1] || size[1] !== size[2]) out.size = size;
      else if (size[0] !== 1) out.size = size[0];
    }
  } else {
    const size = r.number(v.size, [...way, 'size'], 0.1, 20);
    if (size !== undefined && size !== 1) out.size = size;
  }
  const color = r.color(v.color, [...way, 'color']);
  if (color) out.color = color;
  const name = r.text(v.name, [...way, 'name'], 40);
  if (name) out.name = name;
  if (v.tags !== undefined) {
    if (!Array.isArray(v.tags)) notes.add('error', 'field.kind', [...way, 'tags'], [`"${said(way)}.tags" tem de ser uma lista.`, `"${said(way)}.tags" has to be a list.`], LEAVE_OUT);
    else {
      const tags = [...new Set(v.tags.slice(0, MOST.tags).map((t, i) => r.text(t, [...way, 'tags', i], 24)))].filter((t): t is string => t !== undefined);
      if (v.tags.length > MOST.tags) notes.add('warning', 'tags.many', [...way, 'tags'], ['Só valem as primeiras 8 etiquetas.', 'Only the first 8 tags count.'], ['Tira as que não usas.', 'Take out those you do not use.']);
      if (tags.length) out.tags = tags;
    }
  }
  const chosen = readWith(r, v.with, [...way, 'with'], mine ? undefined : known?.[piece].options);
  if (chosen) out.with = chosen;
  const does = readDoes(r, v.does, [...way, 'does']);
  if (does) out.does = does;
  if (r.yes(v.still, [...way, 'still']) === false) {
    if (does && (does.move || does.spin || does.swing))
      notes.add('warning', 'still.moves', [...way, 'still'], ['O que se move sozinho não pode também cair e rolar: "still" não conta.', 'What moves by itself cannot also fall and roll: "still" does not count.'], [
        'Tira "still", ou tira o que o faz mover.',
        'Take out "still", or what makes it move.',
      ]);
    else out.still = false;
  }
  if (r.yes(v.ghost, [...way, 'ghost'])) out.ghost = true;
  if (r.yes(v.guide, [...way, 'guide'])) out.guide = true;
  if (typeof v.group === 'string' && ID.test(v.group)) out.group = v.group;
  else if (v.group !== undefined)
    notes.add('warning', 'id.shape', [...way, 'group'], [`${show(v.group)} não serve de "group", e ficou sem ele.`, `${show(v.group)} will not do as a "group", and it was left without one.`], [
      'Usa até 12 letras pequenas e algarismos.',
      'Use up to 12 small letters and digits.',
    ]);
  if (r.yes(v.locked, [...way, 'locked'])) out.locked = true;
  return out;
}

function bytes(text: string): Uint8Array | null {
  try {
    const raw = atob(text);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}
function letters(from: Uint8Array): string {
  let raw = '';
  for (let i = 0; i < from.length; i += 8192) raw += String.fromCharCode(...from.subarray(i, i + 8192));
  return btoa(raw);
}

function readLand(r: Reader, v: unknown, way: Way): Land | null {
  if (v === undefined || v === null) return null;
  const { notes } = r;
  if (!isAny(v)) {
    notes.add('error', 'field.kind', way, ['"land" tem de ser um objeto.', '"land" has to be an object.'], LEAVE_OUT);
    return null;
  }
  r.rest(v, way, ['side', 'cells', 'heights', 'paint', 'water', 'beyond']);
  const side = r.number(v.side, [...way, 'side'], 16, MOST.side) ?? 80;
  const cells = r.number(v.cells, [...way, 'cells'], 16, MOST.cells, true) ?? 64;
  const water = v.water === null ? null : (r.number(v.water, [...way, 'water'], -100, 200) ?? (v.beyond === 'sea' ? 0 : null));
  const beyond = r.one(v.beyond, [...way, 'beyond'], ['sea', 'sand', 'hills', 'nothing'] as const) ?? (water === null ? 'hills' : 'sea');
  const many = (cells + 1) ** 2;
  const list = (name: 'heights' | 'paint', each: number) => {
    const it = v[name];
    if (it === undefined) return null;
    const got = typeof it === 'string' ? bytes(it) : null;
    if (got?.length === many * each) return got;
    notes.add(
      'error',
      `land.${name}`,
      [...way, name],
      got
        ? [`"land.${name}" tem ${got.length} bytes, e com ${cells} quadrados por lado são ${many * each}.`, `"land.${name}" has ${got.length} bytes, and with ${cells} cells on each side it is ${many * each}.`]
        : [`"land.${name}" não está em base64.`, `"land.${name}" is not base64.`],
      ['Abre o mundo no Estúdio e grava-o outra vez, ou tira este campo.', 'Open the world in the Studio and save it again, or take this field out.'],
    );
    return null;
  };
  const [high, kinds] = [list('heights', 2), list('paint', 1)];
  // Flat ground is a little above the sea, or it would be a beach with no land.
  const heights = new Float32Array(many).fill(high ? 0 : water === null ? 0 : round(water + 0.6));
  if (high) {
    const view = new DataView(high.buffer);
    for (let i = 0; i < many; i++) heights[i] = view.getInt16(i * 2, true) / 100;
  }
  const paint = new Uint8Array(many);
  if (kinds) {
    let odd = 0;
    for (let i = 0; i < many; i++) {
      if (kinds[i] < GROUNDS.length) paint[i] = kinds[i];
      else odd++;
    }
    if (odd)
      notes.add('warning', 'land.kinds', [...way, 'paint'], [`${odd} pontos do chão são de um tipo que não existe, e ficaram com relva.`, `${odd} points of the ground are of a kind that does not exist, and became grass.`], [
        `Os tipos vão de 0 a ${GROUNDS.length - 1}.`,
        `The kinds go from 0 to ${GROUNDS.length - 1}.`,
      ]);
  }
  return { side, cells, heights, paint, water, beyond };
}

const EMPTY = (): WorldFile => ({ name: 'Mundo', land: null, sky: { look: 'theme', clouds: 0.4, haze: 0.3, wind: 0.35 }, starts: [], things: [] });

/**
 * Turns anything into a world that is safe to open, and a list of what was wrong in it. Give it the text of the file, and
 * each finding says its line; give it what `JSON.parse` or an `import` made of it, and it does not.
 *
 * `known` are the pieces there are (`PIECES`). Without them, nothing is said about a piece that does not exist.
 */
export function readWorld(from: unknown, known?: Known, how: ReadHow = {}): { world: WorldFile; findings: Finding[] } {
  const notes = new Notes();
  const text = typeof from === 'string' ? from : undefined;
  if (text !== undefined) {
    if (text.length > MOST.file) {
      notes.add('error', 'file.big', [], ['O ficheiro do mundo tem mais de 4 MB.', 'The world file is over 4 MB.'], ['Tira coisas, ou usa menos quadrados no chão.', 'Take things out, or use fewer cells in the ground.']);
      return { world: EMPTY(), findings: notes.done() };
    }
    try {
      from = JSON.parse(text);
    } catch {
      const { line, why } = brokenAt(text);
      notes.add('error', 'json.broken', [], [`Isto não é JSON: ${why.pt}`, `This is not JSON: ${why.en}`], [`Vê a linha ${line}.`, `Look at line ${line}.`]);
      return { world: EMPTY(), findings: notes.done().map((f) => ({ ...f, line })) };
    }
  }
  const world = EMPTY();
  if (!isAny(from)) {
    notes.add('error', 'file.kind', [], ['Isto não é um mundo.', 'This is not a world.'], ['Um mundo começa por { "format": "zwo.world", "version": 1 }.', 'A world begins with { "format": "zwo.world", "version": 1 }.']);
    return { world, findings: notes.done(text) };
  }
  const r = new Reader(notes);
  r.rest(from, [], ['format', 'version', 'name', 'land', 'sky', 'starts', 'rules', 'words', 'things']);
  if (from.format !== 'zwo.world')
    notes.add('error', 'file.format', 'format' in from ? ['format'] : [], ['Falta dizer que isto é um mundo.', 'It does not say that this is a world.'], ['Escreve "format": "zwo.world".', 'Write "format": "zwo.world".']);
  if (typeof from.version === 'number' && from.version > 1)
    notes.add('error', 'file.version', ['version'], ['Este mundo foi feito com um kit mais novo, e pode faltar-lhe alguma coisa.', 'This world was made with a newer kit, and something may be missing in it.'], ['Atualiza @zwosocial/world.', 'Update @zwosocial/world.']);
  else if (from.version !== 1) notes.add('warning', 'file.version', 'version' in from ? ['version'] : [], ['Falta a versão do ficheiro.', 'The version of the file is missing.'], ['Escreve "version": 1.', 'Write "version": 1.']);
  const name = r.text(from.name, ['name'], 40);
  if (name) world.name = name;
  world.land = readLand(r, from.land, ['land']);

  if (isAny(from.sky)) {
    const s = from.sky;
    r.rest(s, ['sky'], ['look', 'clouds', 'haze', 'wind']);
    const look = r.one(s.look, ['sky', 'look'], SKIES);
    if (look) world.sky.look = look;
    for (const k of ['clouds', 'haze', 'wind'] as const) world.sky[k] = r.number(s[k], ['sky', k], 0, 1) ?? world.sky[k];
  } else if (from.sky !== undefined) notes.add('error', 'field.kind', ['sky'], ['"sky" tem de ser um objeto.', '"sky" has to be an object.'], LEAVE_OUT);

  const list = (field: 'starts' | 'things', most: number): unknown[] => {
    const v = from[field];
    if (v === undefined) return [];
    if (!Array.isArray(v)) {
      notes.add('error', 'field.kind', [field], [`"${field}" tem de ser uma lista.`, `"${field}" has to be a list.`], LEAVE_OUT);
      return [];
    }
    if (v.length > most)
      notes.add('error', `${field}.many`, [field, most], [`São ${v.length}, e só cabem ${most}. O resto ficou de fora.`, `There are ${v.length}, and only ${most} fit. The rest was left out.`], [
        field === 'things' ? 'Junta coisas pequenas numa peça tua, ou tira algumas.' : 'Tira alguns.',
        field === 'things' ? 'Put small things together in a piece of your own, or take some out.' : 'Take some out.',
      ]);
    return v.slice(0, most);
  };
  const starts: { at: V3; turn: number }[] = [];
  list('starts', MOST.starts).forEach((v, i) => {
    const way = ['starts', i];
    if (!isAny(v)) return void notes.add('error', 'field.kind', way, [`"${said(way)}" tem de ser um objeto.`, `"${said(way)}" has to be an object.`], LEAVE_OUT);
    r.rest(v, way, ['at', 'turn']);
    const at = r.three(v.at, [...way, 'at'], -1000, 1000);
    if (!at) return void (v.at === undefined && r.missing(way, 'at'));
    const turn = r.number(v.turn, [...way, 'turn'], -3600, 3600) ?? 0;
    starts.push({ at, turn: round(((turn % 360) + 360) % 360) });
  });
  world.starts = starts;

  const things: Thing[] = [];
  const taken = new Map<string, number>();
  const nameless: { at: number; to: Omit<Thing, 'id'> & { id?: string } }[] = [];
  const places: number[] = [];
  list('things', MOST.things).forEach((v, i) => {
    const it = readThing(r, v, ['things', i], known);
    if (!it) return;
    if (it.id !== undefined && taken.has(it.id)) {
      notes.add(
        'warning',
        'id.twice',
        ['things', i, 'id'],
        [`O "id" ${it.id} já é de things[${taken.get(it.id)}]. Esta ficou com outro.`, `The "id" ${it.id} already belongs to things[${taken.get(it.id)}]. This one got another.`],
        ['Dá a cada coisa o seu.', 'Give each thing its own.'],
      );
      delete it.id;
    }
    if (it.id === undefined) nameless.push({ at: i, to: it });
    else taken.set(it.id, i);
    things.push(it as Thing);
    places.push(i);
  });
  // The same file gives the same names each time and on every phone, or friends would speak of different things.
  for (const { at, to } of nameless) {
    let id = `t${at.toString(36)}`;
    while (taken.has(id)) id += 'x';
    taken.set(id, at);
    to.id = id;
  }
  world.things = things.map(({ id, ...rest }) => ({ id, ...rest }));

  // What points at something by its name has to find it.
  const names = new Set(things.map((t) => t.name).filter((n): n is string => !!n));
  things.forEach(({ does }, i) => {
    if (!does) return;
    const looks: [string | undefined, Way][] = [
      [does.send ? does.send.to : undefined, ['send', 'to']],
      [does.opens ? does.opens.button : undefined, ['opens', 'button']],
      [does.button ? does.button.for : undefined, ['button', 'for']],
    ];
    for (const [to, way] of looks)
      if (to !== undefined && !names.has(to)) {
        const near = notes.meant('name.nobody', to, names);
        notes.add('warning', 'name.nobody', ['things', places[i], 'does', ...way], [`Não há nada com o nome "${to}".`, `There is nothing with the name "${to}".`], near ? [`Querias dizer "${near}"?`, `Did you mean "${near}"?`] : ['Dá esse "name" à outra coisa.', 'Give that "name" to the other thing.']);
      }
  });
  if (from.words !== undefined) {
    if (!isAny(from.words)) notes.add('error', 'field.kind', ['words'], ['"words" tem de ser um objeto.', '"words" has to be an object.'], LEAVE_OUT);
    else {
      const words: Record<string, Both> = {};
      for (const [k, v] of Object.entries(from.words).slice(0, 32)) {
        const [name, it] = [k.trim().slice(0, 24), r.both(v, ['words', k], 24)];
        if (name && name !== '__proto__' && it) words[name] = it;
      }
      if (Object.keys(words).length) world.words = words;
    }
  }
  const does = things.flatMap((t) => [t.does, known?.[t.piece]?.does as Doings | undefined]).filter((d): d is Doings => !!d);
  const gives = new Set(does.flatMap((d) => (d.take ? Object.keys(d.take.gives ?? {}) : [])));
  const rules = readRules(r, from.rules, gives, does.some((d) => !!d.finish), how.code);
  if (rules) world.rules = rules;
  return { world, findings: notes.done(text) };
}

// ---- writing

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const tidy = (v: unknown): unknown => (typeof v === 'number' ? round(v) : Array.isArray(v) ? v.map(tidy) : isAny(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, tidy(x)])) : v);
/** One line, with a little air, as a person would write it. */
const line = (v: unknown): string => {
  if (Array.isArray(v)) return `[${v.map(line).join(', ')}]`;
  if (!isAny(v)) return JSON.stringify(v);
  const all = Object.entries(v).filter(([, x]) => x !== undefined);
  return all.length ? `{ ${all.map(([k, x]) => `${JSON.stringify(k)}: ${line(x)}`).join(', ')} }` : '{}';
};

/** The measures of a sentence, always one after the other in the same way. */
const inOrder = (it: Any, { all }: Sentence): Any => Object.fromEntries(Object.keys(all).filter((f) => it[f] !== undefined).map((f) => [f, it[f]]));

/**
 * The text of a world: small, readable, and the same letters for the same world, so that a change of one thing is a change of
 * one line. What is as it would be anyway is not written.
 */
export function writeWorld(world: WorldFile): string {
  const out: string[] = ['  "format": "zwo.world", "version": 1', `  "name": ${JSON.stringify(world.name)}`];
  const { land, sky, starts, rules, words, things } = world;
  if (land) {
    const heights = new DataView(new ArrayBuffer(land.heights.length * 2));
    land.heights.forEach((h, i) => heights.setInt16(i * 2, Math.max(-32768, Math.min(32767, Math.round(h * 100))), true));
    out.push(
      `  "land": {\n    "side": ${round(land.side)}, "cells": ${land.cells}, "water": ${land.water === null ? 'null' : round(land.water)}, "beyond": ${JSON.stringify(land.beyond)},\n    "heights": "${letters(new Uint8Array(heights.buffer))}",\n    "paint": "${letters(land.paint)}"\n  }`,
    );
  }
  out.push(`  "sky": ${line(tidy(sky))}`);
  const rows = (name: string, all: unknown[]) => all.length && out.push(`  "${name}": [\n${all.map((v) => `    ${line(v)}`).join(',\n')}\n  ]`);
  rows('starts', starts.map(({ at, turn }) => tidy({ at, turn })) as unknown[]);
  if (rules && Object.keys(rules).length)
    out.push(`  "rules": {\n${RULE_NAMES.filter((k) => rules[k] !== undefined).map((k) => `    ${JSON.stringify(k)}: ${line(rules[k] === false ? false : inOrder(rules[k] as Any, RULES[k]))}`).join(',\n')}\n  }`);
  if (words && Object.keys(words).length) out.push(`  "words": {\n${Object.entries(words).map(([k, v]) => `    ${JSON.stringify(k)}: ${line(tidy(v))}`).join(',\n')}\n  }`);
  rows(
    'things',
    things.map((t) => {
      const it: Any = {};
      for (const k of FIELDS) {
        let v = t[k as keyof Thing] as unknown;
        if (v === undefined || (k === 'turn' && v === 0) || (k === 'tilt' && same(v, [0, 0])) || (k === 'size' && v === 1) || (k === 'still' && v === true) || ((k === 'ghost' || k === 'guide' || k === 'locked') && v === false)) continue;
        if (Array.isArray(v) && !v.length) continue;
        if (k === 'does' && isAny(v)) {
          const does = v;
          v = Object.fromEntries(DOINGS.filter((d) => does[d] !== undefined).map((d) => [d, does[d] === false ? false : inOrder(does[d] as Any, DOES[d])]));
        }
        if (k === 'with' && isAny(v)) {
          const chosen = v;
          v = Object.fromEntries(Object.keys(v).sort().map((o) => [o, chosen[o]]));
        }
        if (isAny(v) && !Object.keys(v).length) continue;
        it[k] = tidy(v);
      }
      return it;
    }),
  );
  return `{\n${out.join(',\n')}\n}\n`;
}
