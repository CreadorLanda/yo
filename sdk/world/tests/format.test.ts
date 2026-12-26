import { expect, test } from 'bun:test';
import { closest, GROUNDS, inFull, readWorld, writeWorld, type Known, type WorldFile } from '../src/format';
import { brokenAt } from '../src/json';
import { PIECES } from '../src/pieces';
import { ready } from '../src/ready';

const known: Known = {
  coin: {},
  'tree.palm': { options: { tall: { kind: 'number', name: { pt: 'Altura', en: 'Height' }, min: 1, max: 3, start: 2 } } },
  'house.small': {
    options: {
      roof: { kind: 'one', name: { pt: 'Telhado', en: 'Roof' }, of: [{ id: 'tin', name: { pt: 'Zinco', en: 'Tin' } }, { id: 'straw', name: { pt: 'Capim', en: 'Straw' } }], start: 'tin' },
      open: { kind: 'yes', name: { pt: 'Aberta', en: 'Open' }, start: false },
      words: { kind: 'text', name: { pt: 'Letreiro', en: 'Sign' }, most: 12, start: '' },
    },
  },
};
const world = (things: string[], rest = '') => `{
  "format": "zwo.world", "version": 1,
  "name": "Ilha",
  ${rest}
  "things": [
${things.map((t) => `    ${t}`).join(',\n')}
  ]
}`;
const rules = (text: unknown) => readWorld(text, known).findings.map((f) => `${f.level} ${f.rule} ${f.path}:${f.line}`);

test('a world as the contract writes it is read without a word', () => {
  const text = world([
    '{ "id": "k3f", "piece": "tree.palm", "at": [14, 0, -6], "turn": 40, "size": 1.2, "with": { "tall": 2.5 } }',
    '{ "id": "p01", "piece": "coin", "at": [4, 2, 0], "color": "main", "does": { "move": { "by": [0, 4, 0], "in": 3 } } }',
    '{ "id": "m01", "piece": "coin", "at": [4, 7.4, 0], "tags": ["moeda"], "does": { "take": { "gives": { "moedas": 1 }, "back": 8 } } }',
  ]);
  const { world: it, findings } = readWorld(text, known);
  expect(findings).toEqual([]);
  expect(it.things.length).toBe(3);
  expect(it.things[2]).toEqual({ id: 'm01', piece: 'coin', at: [4, 7.4, 0], tags: ['moeda'], does: { take: { gives: { moedas: 1 }, back: 8 } } });
  expect(it.land).toBeNull();
  expect(it.sky).toEqual({ look: 'theme', clouds: 0.4, haze: 0.3, wind: 0.35 });
});

test('what is wrong is said with its line, its place and the way out', () => {
  const text = world(['{ "id": "a", "piece": "coin", "at": [0, 1, 0] }', '{ "id": "b", "piece": "coins", "at": [0, 1, 0] }', '{ "id": "c", "piece": "coin", "at": [0, "1", 0], "colour": "main" }']);
  const { world: it, findings } = readWorld(text, known);
  expect(it.things.map((t) => t.id)).toEqual(['a']);
  expect(findings.map((f) => [f.rule, f.path, f.line])).toEqual([
    ['piece.unknown', 'things[1].piece', 7],
    ['field.kind', 'things[2].at[1]', 8],
    ['field.unknown', 'things[2].colour', 8],
  ]);
  expect(findings[0].fix).toEqual({ pt: 'Querias dizer "coin"?', en: 'Did you mean "coin"?' });
  expect(findings[2].fix.en).toBe('Did you mean "color"?');
  for (const f of findings) for (const words of [f.message, f.fix]) expect(words.pt.length > 3 && words.en.length > 3).toBe(true);
});

test('numbers are held to what the kit can do', () => {
  const { world: it, findings } = readWorld(
    { format: 'zwo.world', version: 1, name: 'x', land: { side: 9000, cells: 3.2 }, things: [{ id: 'a', piece: 'coin', at: [1e9, 0, 0], size: 0, turn: -90, does: { spin: { in: 0.01 }, bounce: { high: 1e6 } } }] },
    known,
  );
  expect(it.land!.side).toBe(400);
  expect(it.land!.cells).toBe(16);
  expect(it.land!.heights.length).toBe(17 * 17);
  expect(it.things[0]).toEqual({ id: 'a', piece: 'coin', at: [1000, 0, 0], turn: 270, size: 0.1, does: { spin: { in: 0.4 }, bounce: { high: 60 } } });
  // Without a text there are no lines to count.
  expect(findings.every((f) => f.line === 0)).toBe(true);
});

test('options of a piece are those it has', () => {
  const read = (chosen: object) => readWorld({ format: 'zwo.world', version: 1, things: [{ id: 'a', piece: 'house.small', at: [0, 0, 0], with: chosen }] }, known);
  expect(read({ roof: 'straw', open: true, words: 'Cantina' }).world.things[0].with).toEqual({ roof: 'straw', open: true, words: 'Cantina' });
  const bad = read({ roof: 'gold', open: 1, words: 'uma cantina com muito para vender', walls: 4 });
  expect(bad.world.things[0].with).toEqual({ words: 'uma cantina ' .slice(0, 12) });
  expect(bad.findings.map((f) => f.rule).sort()).toEqual(['field.choice', 'field.kind', 'field.unknown', 'text.long']);
});

test('the same id twice, and none at all, get names that are the same on every phone', () => {
  const file = { format: 'zwo.world', version: 1, name: 'x', things: [{ id: 'a', piece: 'coin', at: [0, 0, 0] }, { id: 'a', piece: 'coin', at: [1, 0, 0] }, { piece: 'coin', at: [2, 0, 0] }, { id: 't1', piece: 'coin', at: [3, 0, 0] }] };
  const [one, two] = [readWorld(file, known), readWorld(JSON.parse(JSON.stringify(file)), known)];
  expect(one.world.things.map((t) => t.id)).toEqual(['a', 't1x', 't2', 't1']);
  expect(two.world).toEqual(one.world);
  expect(one.findings.map((f) => f.rule)).toEqual(['id.twice']);
});

test('what points at a name has to find it', () => {
  const file = { format: 'zwo.world', version: 1, things: [{ id: 'a', piece: 'coin', at: [0, 0, 0], name: 'porta' }, { id: 'b', piece: 'coin', at: [0, 0, 0], does: { button: { for: 'prota' }, send: { to: 'porta' } } }] };
  const { findings } = readWorld(file, known);
  expect(findings.map((f) => [f.rule, f.path])).toEqual([['name.nobody', 'things[1].does.button.for']]);
  expect(findings[0].fix.en).toBe('Did you mean "porta"?');
});

test('what a piece does by itself is taken away with false, and true is what is usual', () => {
  const read = (does: unknown) => readWorld({ format: 'zwo.world', version: 1, things: [{ id: 'a', piece: 'coin', at: [0, 0, 0], does }] }, known);
  expect(read({ take: false }).world.things[0].does).toEqual({ take: false });
  expect(read({ crumble: true, sits: {}, finish: true }).world.things[0].does).toEqual({ crumble: { after: 0.7, back: 4 }, finish: {}, sits: {} });
  expect(read({ move: true }).findings[0].rule).toBe('field.missing');
  expect(read({ opens: { by: [0, 3, 0], when: { moedas: 10 } } }).world.things[0].does).toEqual({ opens: { by: [0, 3, 0], when: { moedas: 10 } } });
  expect(read({ sound: { file: '../../x.mp3' } }).findings[0].rule).toBe('sound.file');
  expect(read({ sound: { file: 'https://x.ao/a.mp3' } }).findings[0].rule).toBe('sound.file');
});

test('a text that is not JSON says where it stops being it', () => {
  const broken = (text: string) => brokenAt(text);
  expect(broken('{\n "a": 1,\n}')).toEqual({ line: 3, why: { pt: 'há uma vírgula a mais antes de fechar.', en: 'there is a comma too many before the end.' } });
  expect(broken('{\n "a": 1\n "b": 2\n}').line).toBe(3);
  expect(broken('{\n "a": [1, 2\n').why.en).toBe('"[" opens and never closes.');
  expect(broken('{\n\n a: 1 }').why.en).toBe('the name of a field has to be in quotes.');
  expect(broken('{ "a": tru }').why.en).toBe('"tru" means nothing here.');
  expect(broken('{ "a": "x\n" }').why.en).toBe('a text has no quote at its end.');
  const { world: it, findings } = readWorld('{\n "format": "zwo.world",\n "things": [,]\n}');
  expect(it.things).toEqual([]);
  expect(findings.map((f) => [f.rule, f.line])).toEqual([['json.broken', 3]]);
});

test('one rule is said three times, and the rest is counted', () => {
  const { findings } = readWorld({ format: 'zwo.world', version: 1, things: Array.from({ length: 30 }, (_, i) => ({ id: `a${i}`, piece: 'nada', at: [0, 0, 0] })) }, known);
  expect(findings.length).toBe(3);
  expect(findings[2].message.pt).toEndWith('Há mais 27 assim.');
});

const land = (cells: number, side = 60) => {
  const n = (cells + 1) ** 2;
  return { side, cells, heights: Float32Array.from({ length: n }, (_, i) => Math.round(Math.sin(i / 7) * 400) / 100), paint: Uint8Array.from({ length: n }, (_, i) => i % GROUNDS.length), water: 0.5, beyond: 'sea' as const };
};
const whole: WorldFile = {
  name: 'Largo "da" Mãe',
  land: land(16),
  sky: { look: 'sunset', clouds: 0.25, haze: 0.5, wind: 1 },
  starts: [{ at: [0, 1, 2], turn: 180 }],
  things: [
    { id: 'a', piece: 'tree.palm', at: [1.23456, 0, -7], turn: 12.5, tilt: [3, 0], size: [1, 2, 1], with: { tall: 2 }, tags: ['x', 'y'], name: 'palmeira' },
    { id: 'b', piece: 'coin', at: [0, 1, 0], still: true, ghost: false, size: 1, turn: 0, does: { take: { back: 8, gives: { moedas: 1 } }, move: { in: 3, by: [0, 4, 0] } } },
    { id: 'c', piece: 'coin', at: [0, 1, 0], still: false, ghost: true, color: '#FF7A59', does: { take: false } },
  ],
};

test('writing gives one line for each thing, and what is usual is not written', () => {
  const text = writeWorld(whole);
  expect(text.split('\n').filter((l) => l.includes('"piece"'))).toEqual([
    '    { "id": "a", "piece": "tree.palm", "at": [1.235, 0, -7], "turn": 12.5, "tilt": [3, 0], "size": [1, 2, 1], "name": "palmeira", "tags": ["x", "y"], "with": { "tall": 2 } },',
    '    { "id": "b", "piece": "coin", "at": [0, 1, 0], "does": { "move": { "by": [0, 4, 0], "in": 3 }, "take": { "gives": { "moedas": 1 }, "back": 8 } } },',
    '    { "id": "c", "piece": "coin", "at": [0, 1, 0], "color": "#FF7A59", "does": { "take": false }, "still": false, "ghost": true }',
  ]);
});

test('what is written is read as it was, and written again it is the same letters', () => {
  const text = writeWorld(whole);
  const { world: it, findings } = readWorld(text, known);
  expect(findings).toEqual([]);
  expect([...it.land!.heights].every((h, i) => Math.abs(h - whole.land!.heights[i]) < 0.0051)).toBe(true);
  expect([...it.land!.paint]).toEqual([...whole.land!.paint]);
  expect(writeWorld(it)).toBe(text);
});

test('land that does not fit its own size is flat, and says why', () => {
  const read = (l: object) => readWorld({ format: 'zwo.world', version: 1, land: l });
  const short = read({ side: 40, cells: 16, heights: 'AAAA' });
  expect(short.findings.map((f) => f.rule)).toEqual(['land.heights']);
  expect(new Set(short.world.land!.heights)).toEqual(new Set([0]));
  expect(read({ side: 40, cells: 16, heights: '!!' }).findings[0].message.en).toContain('base64');
  // Land by the sea with no heights is not under it.
  expect(read({ side: 40, beyond: 'sea' }).world.land!.heights[0]).toBeCloseTo(0.6);
  expect(read({ side: 40 }).world.land!.beyond).toBe('hills');
});

/** Anything at all, of the kinds that somebody could send: a test of what never stops a game. */
function anything(luck: () => number, deep = 0): unknown {
  const words = ['', 'coin', 'tree.palm', 'zwo.world', 'main', '#fff', '__proto__', 'constructor', 'near', 'button', 'a'.repeat(300), '\u202e\u0000x', 'my.casa'];
  const keys = ['format', 'version', 'name', 'land', 'sky', 'starts', 'things', 'id', 'piece', 'at', 'turn', 'tilt', 'size', 'color', 'tags', 'with', 'does', 'still', 'ghost', 'move', 'by', 'in', 'take', 'gives', 'opens', 'when', 'text', 'side', 'cells', 'heights', 'paint', 'water', '__proto__', 'constructor', 'toString'];
  const pick = <T,>(of: T[]) => of[Math.floor(luck() * of.length)];
  const kind = luck();
  if (deep > 5 || kind < 0.45) return pick<unknown>([null, true, false, 0, -1, 3, 1e308, -1e308, 0.0001, NaN, Infinity, undefined, ...words]);
  if (kind < 0.6) return Array.from({ length: Math.floor(luck() * 5) }, () => anything(luck, deep + 1));
  return Object.fromEntries(Array.from({ length: Math.floor(luck() * 8) }, () => [pick(keys), anything(luck, deep + 1)]));
}
test('whatever comes in, what goes out is a world that is safe and that reads again with nothing to say', () => {
  let seed = 11;
  const luck = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);
  for (let i = 0; i < 1500; i++) {
    const body = anything(luck);
    const file = { format: 'zwo.world', version: 1, land: anything(luck, 3), sky: anything(luck, 3), starts: [anything(luck, 3)], things: Array.from({ length: 3 }, () => ({ piece: 'coin', at: [1, 2, 3], ...(anything(luck, 3) as object) })) };
    for (const it of [body, file]) {
      const read = readWorld(it, known);
      for (const t of read.world.things) expect(t.at.every((n) => Math.abs(n) <= 1000) && /^[a-z0-9]{1,16}$/.test(t.id)).toBe(true);
      const again = readWorld(writeWorld(read.world), known);
      expect(again.findings.filter((f) => f.rule !== 'name.nobody')).toEqual([]);
      expect(writeWorld(again.world)).toBe(writeWorld(read.world));
    }
  }
});

test('four thousand things are read in no time', () => {
  const text = writeWorld({ ...whole, land: land(256, 400), things: Array.from({ length: 4000 }, (_, i) => ({ id: `t${i}`, piece: 'coin', at: [i % 90, 1, i / 90], does: { take: { back: 8 } } })) });
  const from = performance.now();
  expect(readWorld(text, known).findings).toEqual([]);
  expect(performance.now() - from).toBeLessThan(1500);
});

test('the nearest word', () => {
  expect(closest('tre.palm', Object.keys(known))).toBe('tree.palm');
  expect(closest('zzzzzz', Object.keys(known))).toBeUndefined();
});

const played = (rules: unknown, things: unknown[] = [{ piece: 'coin', at: [0, 0, 0] }, { piece: 'gate.finish', at: [9, 0, 0] }]) => readWorld(JSON.stringify({ format: 'zwo.world', version: 1, rules, things }), PIECES);

test('the rules of a game are read in sentences, and written as they were', () => {
  const all = { wins: { who: 'most', of: 'moedas' }, round: { lasts: 90, count: 5, least: 2, rest: 10 }, lives: { n: 2 }, back: { to: 'start' }, water: { is: 'fall' }, teams: { colors: ['mint', '#FF7A59'] }, podium: false };
  const { world, findings } = played(all);
  expect(findings).toEqual([]);
  expect(world.rules).toEqual(all as never);
  const text = writeWorld(world);
  expect(text).toContain('"rules": {\n    "wins": { "who": "most", "of": "moedas" },\n    "round": { "lasts": 90,');
  expect(writeWorld(readWorld(text, PIECES).world)).toBe(text);
  expect(writeWorld(readWorld({ format: 'zwo.world', version: 1 }).world)).not.toContain('rules');
});

test('one sentence is enough, and `true` is the usual measures', () => {
  const race = played({ wins: { who: 'first' } });
  expect(race.findings).toEqual([]);
  expect(inFull(race.world.rules!)).toEqual({ wins: { who: 'first', of: undefined }, round: { lasts: 120, count: 3, least: 1, rest: 7 }, lives: null, back: 'check', water: 'swim', teams: null, podium: true });
  expect(inFull(played({ wins: { who: 'last' } }).world.rules!)).toMatchObject({ round: { lasts: 0 }, lives: 1 });
  expect(played({ lives: true, teams: true, back: true, water: true }).world.rules).toEqual({ lives: { n: 3 }, back: { to: 'check' }, water: { is: 'fall' }, teams: { colors: ['coral', 'sea'] } });
  // One thing is given here, so it is that one.
  expect(played({ wins: { who: 'most' } }).world.rules?.wins).toEqual({ who: 'most', of: 'moedas' });
  expect(played({ wins: false, lives: false }).world.rules).toBeUndefined();
});

test('5: with a sea, who gets wet in a game of who falls is out, if the rules say nothing else', () => {
  expect(inFull({ wins: { who: 'last' } }, true).water).toBe('fall');
  expect(inFull({ lives: { n: 2 } }, true).water).toBe('fall');
  expect(inFull({ wins: { who: 'last' }, water: { is: 'swim' } }, true).water).toBe('swim');
  expect(inFull({ wins: { who: 'last' } }).water).toBe('swim');
  expect(inFull({ wins: { who: 'most' } }, true).water).toBe('swim');
});

test('rules that make no game are said, in words', () => {
  const rule = (rules: unknown, things?: unknown[]) => played(rules, things).findings.map((f) => f.rule);
  // Only whoever has the code can know that nothing gives it: a script may.
  const coded = (code?: string) => readWorld({ format: 'zwo.world', version: 1, rules: { wins: { who: 'most', of: 'moeda' } }, things: [{ piece: 'coin', at: [0, 0, 0] }] }, PIECES, { code }).findings;
  expect(coded()).toEqual([]);
  expect(coded("who.add('moeda', 2)")).toEqual([]);
  expect(coded('const x = 1;').map((f) => f.rule)).toEqual(['rules.gives']);
  expect(coded('')[0].fix.pt).toBe('Querias dizer "moedas"?');
  expect(rule({ wins: { who: 'first' } }, [])).toEqual(['rules.finish']);
  expect(rule({ wins: { who: 'longest' }, round: { lasts: 0 } })).toEqual(['rules.endless']);
  expect(rule({ wins: { who: 'best' } })).toEqual(['field.choice']);
  expect(rule({ teams: { colors: ['main', 'sea'] } })).toEqual(['teams.colors']);
  expect(rule({ teams: { colors: ['sea', 'sea'] } })).toEqual(['teams.colors']);
  expect(rule({ win: { who: 'first' } })).toEqual(['field.unknown']);
  for (const odd of [4, [], 'first', { wins: 3 }, { lives: { n: 'a' } }, { round: { lasts: -1 } }, { __proto__: { wins: 1 } }]) expect(() => played(odd)).not.toThrow();
});

test('thousands of names that nobody has are said at once', () => {
  const things = Array.from({ length: 4000 }, (_, i) => ({ id: `a${i}`, name: `portal numero ${i}`, piece: 'coin', at: [0, 0, 0], does: { send: { to: `portal numera ${i}` } } }));
  const from = performance.now();
  const { findings } = readWorld({ format: 'zwo.world', version: 1, things }, PIECES);
  expect(findings[2].message.en).toContain('3997 more');
  // It took a minute. It takes a tenth of a second, and this computer may be busy.
  expect(performance.now() - from).toBeLessThan(5000);
});

test('on the table of the Studio a world begins as it is there now', async () => {
  const file = { format: 'zwo.world', version: 1, name: 'Old', [Symbol.for('zwo.file')]: 'src/ilha.world.json' };
  const place = { clock: () => 0, me: { id: 'me', name: 'Yara' }, pt: true, modelOf: () => Promise.reject(new Error('none')) };
  const on = globalThis as { zwoWorld?: (name: unknown) => unknown };
  try {
    on.zwoWorld = (name) => (name === 'src/ilha.world.json' ? '{ "format": "zwo.world", "version": 1, "name": "New", "starts": [{ "at": [7, 0, 0] }] }' : undefined);
    const now = await ready(file, {}, place);
    expect([now.file.name, now.me.at[0]]).toEqual(['New', 7]);
    expect((await ready({ ...file, [Symbol.for('zwo.file')]: 'other' }, {}, place)).file.name).toBe('Old');
    // An older Studio answers nothing, and wants somebody to tell.
    on.zwoWorld = (_name, ...ear: unknown[]) => (ear[0] as () => void)();
    expect((await ready(file, {}, place)).file.name).toBe('Old');
  } finally {
    delete on.zwoWorld;
  }
});
