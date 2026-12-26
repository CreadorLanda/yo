import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Button, World } from '../src/api';
import { play, type Phone, type Script } from '../src/testing';

/** Section 5 of the contract: what a script may say, and what of it the other phone sees. */
const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const file = (things: object[] = [], more: object = {}) => ({ format: 'zwo.world', version: 1, name: 'x', land: { side: 80, cells: 16 }, starts: [{ at: [0, 0, 0], turn: 0 }, { at: [3, 0, 0], turn: 0 }], things, ...more });
/** Two phones with this file and this script, and what each one heard. */
async function two(things: object[], script: (world: World, heard: string[]) => unknown = () => {}, more: object = {}, names = ['Yara', 'Kiala']) {
  const heard: string[][] = [];
  const open: Script = async ({ open }) => {
    const mine: string[] = [];
    heard.push(mine);
    await script(await open(file(things, more), { together: true, ...((more as { how?: object }).how ?? {}) }), mine);
  };
  const it = await play(open, names, { network: { delay: 50 } });
  return { ...it, yara: it.phones[0], kiala: it.phones[1], heard };
}

test('events: heard once, on the phone of whoever does it', async () => {
  const { yara, kiala, wait, heard } = await two(
    [
      { id: 'lugar', piece: 'pad.square', at: [0, 0, 5], size: [1.5, 6, 1.5], ghost: true, name: 'lugar' },
      { id: 'tapete', piece: 'pad.round', at: [0, 0, 12], name: 'tapete' },
    ],
    (world, mine) => {
      world.on('join', (who) => mine.push(`join ${who.name}`));
      world.on('enter', 'lugar', (who) => mine.push(`enter ${who.name}`));
      world.on('exit', 'lugar', (who) => mine.push(`exit ${who.name}`));
      world.on('touch', 'tapete', (who, it) => mine.push(`touch ${who.name} ${it.name}`));
      world.on('land', (who, it) => mine.push(`land ${who.name} ${it?.name ?? 'ground'}`));
      world.on('say', (who, words) => mine.push(`say ${who.name} ${words}`));
      world.on('leave', (who) => mine.push(`leave ${who.name}`));
    },
  );
  await wait(0.5);
  for (const h of heard) h.length = 0;
  yara.go([0, 9]);
  await wait(2.2);
  expect(heard[0]).toEqual(['enter Yara', 'exit Yara']);
  yara.jump();
  await wait(1.2);
  expect(heard[0].slice(2)).toEqual(['land Yara ground']);
  yara.go('tapete');
  await wait(1);
  expect(heard[0].slice(3)).toEqual(['touch Yara tapete']);
  kiala.say(kiala.phrases[0]);
  await wait(0.5);
  expect(heard[1]).toEqual([`say Kiala ${kiala.phrases[0]}`]);
  expect(yara.said).toEqual([{ who: 'Kiala', words: kiala.phrases[0] }]);
  kiala.leaves();
  await wait(1);
  expect(heard[0].slice(4)).toEqual(['leave Kiala']);
});

test('things: moved, coloured, hidden, changed, pushed and dropped for everybody', async () => {
  const { yara, kiala, wait, joins } = await two([
    { id: 'a', piece: 'pad.round', at: [0, 0, 8] },
    { id: 'b', piece: 'pad.square', at: [8, 0, 8] },
    { id: 'c', piece: 'crate', at: [-6, 0, 6], still: false },
    { id: 'd', piece: 'door.slide', at: [0, 0, -8], does: { opens: { by: [0, 2.8, 0], when: 'button', button: 'nenhum' } } },
  ]);
  const [mine, theirs] = [yara, kiala].map((p) => (id: string) => p.world.find(id));
  mine('a')!.put([4, 1, 8], 90);
  mine('b')!.go([8, 3, 12], 1);
  mine('b')!.color('coral');
  mine('b')!.set('dono', { nome: 'Yara' });
  mine('c')!.push([0, 0, 6]);
  mine('d')!.open();
  await wait(0.6);
  expect(theirs('a')!.at).toEqual([4, 1, 8]);
  expect(theirs('a')!.turn).toBe(90);
  const half = theirs('b')!.at;
  expect(half[1]).toBeGreaterThan(0.5);
  expect(half[1]).toBeLessThan(2.9);
  expect(theirs('b')!.get<{ nome: string }>('dono')).toEqual({ nome: 'Yara' });
  await wait(1.4);
  expect(far(theirs('b')!.at, [8, 3, 12])).toBeLessThan(0.02);
  expect(theirs('c')!.at[2]).toBeGreaterThan(6.8);
  expect(far(theirs('c')!.at, mine('c')!.at)).toBeLessThan(0.05);
  expect(theirs('d')!.at[1]).toBeGreaterThan(2.5);
  mine('b')!.hide();
  mine('a')!.does({ spin: { in: 2 } });
  await wait(0.5);
  expect(theirs('b')!.there).toBe(false);
  expect(Math.abs(theirs('a')!.turn - mine('a')!.turn)).toBeLessThan(0.01);
  expect(theirs('a')!.turn).not.toBe(90);
  mine('b')!.show();
  mine('a')!.does({ spin: false });
  mine('c')!.drop();
  await wait(0.5);
  expect(theirs('b')!.there).toBe(true);
  const still = theirs('a')!.turn;
  await wait(0.5);
  expect(theirs('a')!.turn).toBe(still);
  expect([mine('c'), theirs('c')].map((c) => c === undefined)).toEqual([true, true]);
  expect((await joins('Zuri')).world.find('c') === undefined).toBe(true);
  expect(kiala.world.all('pad.square').map((t) => t.id)).toEqual(['b']);
});

test('spawn from what somebody does, and add from the script: one of each for everybody', async () => {
  let more = 0;
  const { yara, kiala, wait } = await two([], (world) => {
    world.add({ id: 'casa', piece: 'house.round', at: [0, 0, 20] });
    world.each(1, () => {
      more++;
      world.spawn({ piece: 'coin', at: [more * 3 - 20, 1, 15], tags: ['chuva'], does: { take: { gives: { moedas: 5 } } } });
    });
  });
  await wait(3.5);
  expect(more).toBe(3);
  expect([yara, kiala].map((p) => p.world.all('chuva').length)).toEqual([3, 3]);
  expect(kiala.world.all('chuva').map((t) => t.id)).toEqual(yara.world.all('chuva').map((t) => t.id));
  kiala.me.put(yara.world.all('chuva')[1]);
  await wait(0.6);
  expect(kiala.get('moedas')).toBe(5);
  expect(yara.world.all('chuva').filter((t) => t.there).length).toBe(yara.world.all('chuva').length - 1);
  expect([yara, kiala].map((p) => p.world.all('house.round').length)).toEqual([1, 1]);
});

test('people: faster, higher, bigger, dressed, thrown, told and carrying', async () => {
  const { yara, kiala, wait } = await two([{ id: 'caixa', piece: 'gift', at: [0, 0, 2] }]);
  yara.me.fast = 1.8;
  yara.me.size = 1.5;
  yara.me.look = { ...yara.me.look, hair: 4, top: 2 };
  await wait(0.3);
  yara.push(90);
  await wait(1.5);
  const a = yara.at[0];
  await wait(0.5);
  expect((yara.at[0] - a) * 2).toBeCloseTo(6.2 * 1.8, 0);
  yara.stop();
  expect(kiala.sees('Yara').size).toBe(1.5);
  expect(kiala.sees('Yara').fast).toBe(1.8);
  expect(kiala.sees('Yara').look.hair).toBe(4);
  const jumps = async () => {
    await wait(1.5);
    yara.jump(0.6);
    let high = 0;
    for (let i = 0; i < 12; i++) {
      await wait(0.1);
      high = Math.max(high, yara.at[1]);
    }
    return high;
  };
  yara.me.size = 1;
  const once = await jumps();
  yara.me.high = 2;
  expect(await jumps()).toBeGreaterThan(once * 1.7);
  yara.me.hold('caixa');
  await wait(0.4);
  expect(kiala.sees('Yara').holding?.id).toBe('caixa');
  expect(far(kiala.world.find('caixa')!.at, kiala.sees('Yara').at)).toBeLessThan(1.6);
  // Nobody takes it out of their hands.
  kiala.me.hold('caixa');
  await wait(0.4);
  expect([yara, kiala].map((p) => p.sees('Yara').holding?.id)).toEqual(['caixa', 'caixa']);
  yara.me.drop();
  await wait(1.5);
  expect(kiala.sees('Yara').holding).toBeNull();
  expect(kiala.world.find('caixa')!.at[1]).toBeLessThan(0.1);
  kiala.sees('Yara').tell({ pt: 'Só para ti', en: 'Only for you' });
  await wait(0.3);
  expect(yara.read).toContain('Só para ti');
  expect(kiala.read).not.toContain('Só para ti');
});

test('everybody sees each one as they made themselves in Zwo, and a script may dress them for a while', async () => {
  const look = '1.s2h7k1f3t8b0o4w5n10.D9553F.F1E7D2';
  const { phones: [yara, kiala], wait } = await play(file(), ['Yara', 'Kiala'], { looks: { Yara: look } });
  await wait(0.5);
  expect(yara.me.look).toMatchObject({ skin: 2, hair: 7, wear: 0, glasses: 1, main: '#D9553F' });
  expect(kiala.sees('Yara').look).toEqual(yara.me.look);
  // Who made none is the one of their id, the same for everybody.
  expect(yara.sees('Kiala').look).toEqual(kiala.me.look);
  yara.me.look = { ...yara.me.look, wear: 14 };
  await wait(0.4);
  expect(kiala.sees('Yara').look.wear).toBe(14);
  expect(await yara.me.portrait()).toBe('');
});

test('words: for all, for one, counted, on a clock, in the corner and in a list', async () => {
  const done: string[] = [];
  const { yara, kiala, wait } = await two([], (world, mine) => {
    world.points('Estrelas', { of: 5 });
    world.points('ponte', { words: { pt: 'Ponte', en: 'Bridge' } });
    world.places('Estrelas');
    world.arrow([0, 0, 30], { pt: 'Farol', en: 'Lighthouse' });
    if (world.me.name === 'Yara') void world.count(2).then(() => done.push('counted'));
    void mine;
  });
  await wait(2.6);
  expect(done).toEqual(['counted']);
  expect(kiala.read.filter((w) => /^\d$/.test(w))).toEqual(['2', '1', '0']);
  yara.world.title({ pt: 'Maré alta', en: 'High tide' }, { small: 'Corre' });
  yara.world.message('Olá a todos');
  yara.world.message('Só a Kiala', { to: yara.sees('Kiala') });
  yara.me.set('Estrelas', 3);
  yara.world.set('ponte', 7);
  yara.world.clock(9);
  await wait(0.5);
  expect(kiala.read).toContain('Maré alta Corre');
  expect(kiala.read).toContain('Olá a todos');
  expect(kiala.read).toContain('Só a Kiala');
  expect(yara.read).not.toContain('Só a Kiala');
  expect([yara, kiala].map((p) => p.points.ponte)).toEqual([7, 7]);
  expect([yara, kiala].map((p) => p.points.Estrelas)).toEqual([3, 0]);
});

test('values: numbers that two add to at once, and an ear for each one', async () => {
  const { yara, kiala, wait, heard } = await two([], (world, mine) => {
    world.set('golos', 0);
    world.on('value', 'golos', (v) => mine.push(String(v)));
  });
  await wait(0.3);
  yara.world.add('golos');
  kiala.world.add('golos', 2);
  await wait(0.5);
  expect([yara, kiala].map((p) => p.world.get('golos'))).toEqual([3, 3]);
  expect(heard.map((h) => h.at(-1))).toEqual(['3', '3']);
  yara.world.set('mapa', { nivel: 2, abertas: ['a', 'b'] });
  await wait(0.3);
  expect(kiala.world.get('mapa', {})).toEqual({ nivel: 2, abertas: ['a', 'b'] });
});

test('buttons: up to three, with words, a wait and another time when they cannot be pressed', async () => {
  let kick: Button;
  const { yara, kiala, wait, heard } = await two([], (world, mine) => {
    const it = world.button({ words: { pt: 'Chutar', en: 'Kick' }, icon: 'kick', wait: 2 }, (who) => {
      mine.push(who.name);
      who.play('kick');
    });
    if (world.me.name === 'Yara') kick = it;
  });
  await wait(0.2);
  yara.button('Chutar');
  yara.button('Chutar');
  await wait(0.3);
  expect(heard).toEqual([['Yara'], []]);
  await wait(2);
  yara.button('Chutar');
  expect(heard[0]).toEqual(['Yara', 'Yara']);
  await wait(2.2);
  kick!.ready(false);
  yara.button('Chutar');
  expect(heard[0].length).toBe(2);
  kick!.ready(true);
  kick!.words('Rematar');
  yara.button('Rematar');
  expect(heard[0].length).toBe(3);
  kick!.show(false);
  expect(() => yara.button('Rematar')).toThrow('no button');
  kick!.drop();
  expect([...kiala.buttons.values()]).toEqual(['Chutar']);
});

test('sounds, music, bursts and the sky are for everybody, and a sound may be for one', async () => {
  const { yara, kiala, wait } = await two([], (world) => {
    world.phrases([{ pt: 'Olha a onda', en: 'Look, a wave' }]);
  });
  await wait(0.2);
  for (const p of [yara, kiala]) p.heard.length = 0;
  yara.world.sound('win');
  yara.world.sound('sino.mp3', { at: [0, 1, 4] });
  yara.world.sound('lose', { to: yara.sees('Kiala') });
  yara.world.puff('confetti', [0, 2, 0], { color: 'sun' });
  yara.world.sky({ look: 'night' });
  await wait(0.4);
  expect(yara.heard.map((h) => h.name)).toEqual(['win', 'sino.mp3']);
  expect(kiala.heard.map((h) => h.name)).toEqual(['win', 'sino.mp3', 'lose']);
  expect(kiala.puffs.map((p) => p.kind)).toEqual(['confetti']);
  expect(kiala.phrases[0]).toBe('Olha a onda');
  expect(kiala.phrases.length).toBe(6);
  expect(yara.world.height(0, 0)).toBe(0);
  expect(yara.world.ground(0, 0)).toBe('grass');
});

test('time: after, wait and each picture, on the clock of the world', async () => {
  const { yara, wait, heard } = await two([], async (world, mine) => {
    let pictures = 0;
    world.on('frame', () => void pictures++);
    const stop = world.each(0.5, () => mine.push('each'));
    world.after(1.2, () => mine.push('after'));
    await world.wait(2);
    stop();
    mine.push(pictures > 100 ? 'waited' : `only ${pictures} pictures`);
  });
  await wait(3);
  expect(heard[0]).toEqual(['each', 'each', 'after', 'each', 'each', 'waited']);
  expect(heard[1]).toEqual(['after', 'waited']);
  expect(yara.world.time).toBeGreaterThan(2.9);
});

test('whoever only watches sees it all, is seen by nobody, and changes nothing', async () => {
  const { yara, wait, joins } = await two([{ id: 'm', piece: 'coin', at: [0, 1, 5] }], () => {}, {}, ['Yara']);
  await wait(0.5);
  const zuri = await joins('Zuri', { watch: true });
  await wait(0.5);
  expect(yara.world.people.map((p) => p.name)).toEqual(['Yara']);
  expect(zuri.world.people.map((p) => p.name)).toEqual(['Yara']);
  zuri.go('m');
  yara.go([6, 6]);
  await wait(2);
  expect(far(zuri.sees('Yara').at, yara.at)).toBeLessThan(0.1);
  expect(yara.world.find('m')!.there).toBe(true);
  yara.go('m');
  await wait(2);
  expect(zuri.world.find('m')!.there).toBe(false);
  expect(zuri.get('moedas')).toBe(0);
});

test('a world that floats, with its own depth to fall from', async () => {
  const { phones: [yara], wait } = await play(
    async ({ open }) => void (await open({ format: 'zwo.world', version: 1, name: 'x', starts: [{ at: [0, 1, 0], turn: 0 }], things: [{ id: 'a', piece: 'pad.square', at: [0, 0, 0] }] }, { below: -3 })),
    ['Yara'],
  );
  await wait(0.5);
  expect(yara.state).toBe('stand');
  yara.push(0);
  await wait(0.9);
  yara.stop();
  expect(yara.state).toBe('fall');
  await wait(2);
  expect(yara.state).toBe('stand');
  expect(far(yara.at, [0, 0.42, 0])).toBeLessThan(0.4);
});

test('every sound that the types promise is made', () => {
  const read = (name: string) => readFileSync(path.join(import.meta.dir, '../src', name), 'utf8');
  const promised = /export type KitSound = ([^;]+);/.exec(read('api.ts'))![1].split('|').map((w) => w.trim().slice(1, -1));
  const made = [...read('sound.ts').matchAll(/case '(\w+)'/g)].map((m) => m[1]);
  expect(promised.filter((name) => !made.includes(name))).toEqual([]);
});

test('an arrow is for everybody, also for who comes later, or for one', async () => {
  // What each phone is shown now, by whom it is for.
  const shown = (p: Phone) => {
    const now: Record<string, string> = {};
    p.game.face.arrow = (id, to) => void (to ? (now[id] = to.words) : delete now[id]);
    return now;
  };
  const t = await play(async ({ open }) => void (await open({ format: 'zwo.world', version: 1, things: [{ id: 'x', piece: 'tree.palm', name: 'palmeira', at: [20, 0, 0] }] }, { together: true })), ['Yara', 'Kiala']);
  const [yara, kiala] = t.phones;
  const [y, k] = [shown(yara), shown(kiala)];
  await t.wait(0.3);
  yara.world.arrow('palmeira', { pt: 'Ali', en: 'There' });
  await t.wait(0.5);
  expect([y, k]).toEqual([{ all: 'Ali' }, { all: 'Ali' }]);
  yara.world.arrow([0, 0, 30], 'Farol');
  yara.world.arrow(yara.me, 'Só tua', { to: yara.sees('Kiala') });
  await t.wait(0.5);
  expect([y, k]).toEqual([{ all: 'Farol' }, { all: 'Farol', mine: 'Só tua' }]);
  const z = shown(await t.joins('Zuri'));
  await t.wait(0.5);
  expect(z).toEqual({ all: 'Farol' });
  // Nobody is shown the way to themselves.
  yara.world.arrow(yara.sees('Kiala'), 'Apanha');
  await t.wait(0.5);
  expect([y, k, z]).toEqual([{ all: 'Apanha' }, { mine: 'Só tua' }, { all: 'Apanha' }]);
  kiala.world.arrow(null);
  await t.wait(0.5);
  expect([y, z]).toEqual([{}, {}]);
});

test('a value may have any name, and stays', async () => {
  const t = await play(async ({ open }) => void (await open({ format: 'zwo.world', version: 1 }, { together: true })), ['Yara', 'Kiala']);
  const [yara, kiala] = t.phones;
  yara.world.set('nível~1', 7);
  yara.world.add('são~tomé', 2);
  await t.wait(3);
  expect([kiala.world.get('nível~1'), kiala.world.get('são~tomé')]).toEqual([7, 2]);
});
