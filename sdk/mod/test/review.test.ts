import { expect, test } from 'bun:test';

import { play } from '@/data/mods/canvas';
import { openBox } from '@/data/mods/engine/box';
import { makeTree } from '@/data/mods/nodes';
import { readEngine } from '../testing/inline';
import { find, phone, press } from './phone';

/** Everything that two reviews of the mods found, on the side of the mod and of the host. */
const PAGE = (body: string, more = '') => `
import { chat } from '@zwosocial/mod/chat';
import { Button, Card, Name, Text, View, memo, useEffect, useState } from '@zwosocial/mod/ui';
${more}
chat.commands.register('go', ({ chat }) => chat.openScreen(() => ${body}));`;
async function page(source: string) {
  const p = phone(source);
  await p.settle();
  p.mod.command('go', '', {});
  await p.settle();
  const view = p.page();
  await p.settle();
  return { p, view };
}

test('one that talks without end is stopped, and what it said does not stay in the app', async () => {
  const p = phone(`const go = () => { Promise.reject('x'.repeat(9e5)); setTimeout(go, 1); }; go();`);
  await p.settle();
  for (let i = 0; i < 60; i++) await p.wait(50);
  expect(p.mod.over()).toEqual({ why: 'time', detail: 'talk' });
  expect(p.logs.join('').length).toBeLessThan(2e6);
  const long = phone(`JSON.stringify = () => 'x'.repeat(3e5); console.log(1);`);
  await long.settle();
  expect(long.mod.over()).toEqual({ why: 'time', detail: 'talk' });
});

test('an error of the app is an error of the app, and not of the engine', () => {
  const box = openBox(readEngine(), { say: () => { throw new Error('mine'); }, failed: () => {}, later: () => {} });
  expect(() => box.run('x', `const a = __app; a.say('x');`, false)).toThrow('mine');
});

test('nothing becomes a program after the first line of the mod', async () => {
  const p = phone(`let got = ''; try { got = (() => {}).constructor('return 7')(); } catch (e) { got = e.message; } console.log(got);`);
  await p.settle();
  expect(p.logs).toEqual(['log: eval is not supported']);
});

test('a node is inside one thing only', () => {
  const tree = makeTree();
  const ops: unknown[] = [];
  for (let i = 0; i < 24; i++) ops.push(['+', i * 2 + 1, 'View', {}], ['+', i * 2 + 2, 'View', {}]);
  for (let i = 0; i < 23; i++) for (const n of [1, 2]) ops.push(['>', i * 2 + n, [i * 2 + 3, i * 2 + 4]]);
  tree.apply([...ops, ['>', 0, [1, 2]]]);
  const count = (id: number): number => 1 + (tree.get(id)?.kids ?? []).reduce((n, k) => n + count(k), 0);
  expect(tree.roots().reduce((n, k) => n + count(k), 0)).toBe(48);
  // It can still go from one place to another, once it left the first.
  tree.apply([['+', 101, 'View', {}], ['+', 102, 'View', {}], ['+', 103, 'View', {}], ['>', 101, [103]], ['>', 101, []], ['>', 102, [103]]]);
  expect(tree.get(102)?.kids).toEqual([103]);
});

test('a picture with more in it than the runtime gives is not drawn', () => {
  let drawn = 0;
  const pen = new Proxy({}, { get: () => () => drawn++ }) as never;
  play(new Float32Array((1 << 17) + 1).fill(20), pen, () => undefined);
  expect(drawn).toBe(0);
  play(Float32Array.of(20, 30), pen, () => undefined);
  expect(drawn).toBe(2);
});

test('without the permissions in the manifest, nothing of it is offered', async () => {
  const p = phone(`import { chat } from '@zwosocial/mod/chat'; import { app } from '@zwosocial/mod/ui';
    chat.actions.add({ id: 'a', label: 'a', onPress: () => {} }); chat.words.on(['oi'], 'shake'); chat.composer.transform((t) => t); app.addScreen('x', { title: 'x', render: () => null }); chat.commands.register('ok', () => {});`, { grants: [] });
  await p.settle();
  expect(p.mod.offers()).toMatchObject({ actions: [], words: [], screens: [], transforms: false });
  expect(p.mod.offers().commands).toHaveLength(1);
  expect(p.logs.some((l) => l.includes('"message.selected" is not in the permissions'))).toBe(true);
});

test('one touch opens one page, and nothing shakes or sounds by itself', async () => {
  const p = phone(`import { chat } from '@zwosocial/mod/chat'; import { haptic, Text } from '@zwosocial/mod/ui'; import { sound } from '@zwosocial/mod/game';
    chat.commands.register('go', ({ chat }) => { for (let i = 0; i < 150; i++) chat.openScreen(() => null); });
    for (let i = 0; i < 20; i++) haptic('firm'); sound('a.mp3').play({ loop: true });`, { grants: ['message.send'], files: { 'a.mp3': [0, 0] } });
  await p.settle();
  expect(p.of('haptic')).toEqual([]);
  expect(p.of('sound')).toEqual([]);
  p.mod.command('go', '', {});
  await p.settle();
  expect(p.of('open')).toHaveLength(1);
});

test('after it was told to stop, it only hands over what is shared', async () => {
  const p = phone(`import { chat } from '@zwosocial/mod/chat'; import { storage } from '@zwosocial/mod/storage'; import { sound } from '@zwosocial/mod/game';
    chat.commands.register('go', () => { setInterval(() => { storage.set('n', Math.random()); sound('a.mp3').play({ loop: true }); }, 5); });`, { files: { 'a.mp3': [0, 0] } });
  await p.settle();
  p.mod.command('go', '', {});
  await p.wait(20);
  const before = p.did.length;
  p.mod.stop();
  await p.wait(200);
  expect(p.did.length).toBe(before);
  expect(p.mod.over()?.why).toBe('stopped');
});

test('what a chat shares reaches the mod in pieces, and whole', async () => {
  const p = phone(`import { chat } from '@zwosocial/mod/chat'; const v = chat.shared('v', { start: { n: 0 }, do: { add(s) { s.n++; } } }); chat.commands.register('say', () => console.log(v.state.n));`);
  await p.settle();
  p.mod.shared('chat1', Array.from({ length: 731 }, (_, i) => ({ n: 'v', a: 'add', x: ['x'.repeat(12_000)], k: `k${i}`, seq: i + 1, at: i, by: 'kiala' })));
  await p.settle();
  p.mod.command('say', '', {});
  await p.settle();
  expect(p.logs).toEqual(['log: 731']);
});

test('chance hangs on the moment of the server, and `by` has nothing that differs between phones', async () => {
  const p = phone(`import { chat } from '@zwosocial/mod/chat'; const v = chat.shared('v', { start: { by: [] }, do: { add(s, by) { s.by.push([Object.keys(by).sort().join(), by.random()]); } } }); chat.commands.register('say', () => console.log(JSON.stringify(v.state.by)));`);
  await p.settle();
  const one = { n: 'v', a: 'add', x: [], k: 'same', by: 'kiala' };
  p.mod.shared('chat1', [{ ...one, seq: 1, at: 1000 }]);
  p.mod.command('say', '', {});
  await p.settle();
  p.mod.shared('chat1', [{ ...one, seq: 1, at: 1001 }], { upto: 0, states: {} }, true);
  p.mod.command('say', '', {});
  await p.settle();
  const [[a], [b]] = p.logs.map((l) => JSON.parse(l.slice(5)) as [string, number][]);
  expect(a[0]).toBe('at,id,random');
  expect(a[1]).not.toBe(b[1]);
});

test('what is shared is the same object until something is done to it', async () => {
  const { p } = await page(PAGE('<Page />', `const v = chat.shared('v', { start: { items: ['b', 'a'] }, do: { add(s) { s.items.push('c'); } } });
    const Page = () => { const s = v.use(); const [n, set] = useState([]); useEffect(() => set([...s.items].sort()), [s]); return <Text>{n.join('')}</Text>; };`));
  await p.settle();
  expect(p.logs).toEqual([]);
});

test('effects run as in React: those inside first, and everything is cleaned before anything begins', async () => {
  const { p, view } = await page(PAGE('<Page />', `const One = ({ name, n }) => { useEffect(() => { console.log('+' + name + n); return () => console.log('-' + name + n); }, [n]); return null; };
    const Page = () => { const [n, set] = useState(0); useEffect(() => { console.log('+page' + n); return () => console.log('-page' + n); }, [n]); return <View><Button label="more" onPress={() => set(n + 1)} /><One name="a" n={n} /><One name="b" n={n} /></View>; };`));
  press(view, 'more');
  await p.settle();
  expect(p.logs.map((l) => l.slice(5))).toEqual(['+a0', '+b0', '+page0', '-a0', '-b0', '-page0', '+a1', '+b1', '+page1']);
});

test('the same key twice is said, and leaves nothing behind', async () => {
  const { p, view } = await page(PAGE('<Page />', `const Page = () => { const [n, set] = useState(0); return <View><Button label="more" onPress={() => set(n + 1)} />{['Funge', 'Funge', 'Calulu'].map((x) => <Text key={x}>{x}{n}</Text>)}</View>; };`));
  const size = view.tree.size();
  for (let i = 0; i < 10; i++) {
    press(view, 'more');
    await p.settle();
  }
  expect(view.tree.size()).toBe(size);
  expect(p.logs).toEqual(['warn: In <Page>: two children have the same key, "Funge". Give each one a key of its own, or what is kept in one goes to the other.']);
});

test('one that throws while it is drawn again leaves nothing of its brothers', async () => {
  const { p, view } = await page(PAGE('<Page />', `const Bad = ({ n }) => { if (n) throw new Error('ups'); return null; }; const Tick = () => { useEffect(() => { const t = setInterval(() => console.log('tick'), 1000); return () => clearInterval(t); }, []); return <Text>x</Text>; };
    const Page = () => { const [n, set] = useState(0); return <View><Button label="more" onPress={() => set(n + 1)} />{n ? <Tick key={n} /> : null}<Bad n={n} /></View>; };`));
  const size = view.tree.size();
  press(view, 'more');
  await p.wait(3500);
  expect(view.tree.size()).toBe(size);
  expect(p.logs.filter((l) => l.includes('tick'))).toEqual([]);
});

test('words outside a text are said to be unseen, once', async () => {
  const { p } = await page(PAGE('<Page />', `const Page = () => <View>Olá malta{[1, 2, 3].map((n) => <Card key={n}>e tu</Card>)}</View>;`));
  expect(p.logs).toEqual(['warn: In <Page>: "Olá malta" is not seen. Words go inside <Text>.']);
});

test('what React writes by itself works: props spread before a key', async () => {
  const { p, view } = await page(PAGE('<Page />', `const Item = ({ name }) => <Text>{name}</Text>; const Page = () => <View>{[{ id: 1, name: 'a' }, { id: 2, name: 'b' }].map((it) => <Item {...it} key={it.id} />)}</View>;`));
  expect(p.mod.over()).toBeNull();
  expect(find(view, (n) => n.type === '#' && n.props.text === 'b')).toBeDefined();
});

test('two that keep the same thing show the same', async () => {
  const { p, view } = await page(PAGE('<Page />', `import { useStored } from '@zwosocial/mod/storage'; const One = () => { const [n, set] = useStored('n', 0); return <Button label={'n' + n} onPress={() => set((x) => x + 1)} />; }; const Two = () => { const [n] = useStored('n', 0); return <Text>{'two' + n}</Text>; }; const Page = () => <View><One /><Two /></View>;`));
  press(view, 'n0');
  await p.settle();
  expect(find(view, (n) => n.props.label === 'n1')).toBeDefined();
  expect(find(view, (n) => n.props.text === 'two1')).toBeDefined();
});

test('a mod that starts in a chat hears that it is open', async () => {
  const p = phone(`import { chat } from '@zwosocial/mod/chat'; chat.on('open', (c) => console.log('open ' + c.name)); chat.on('close', () => console.log('close'));`);
  await p.settle();
  p.mod.chat(null);
  await p.settle();
  expect(p.logs).toEqual(['log: open Kota', 'log: close']);
});

test('a copy is a copy: also of a Map, a Date and what goes round in circles', async () => {
  const p = phone(`const a = { m: new Map([['x', new Set([1])]]), d: new Date(5), l: [1, , 3], u: undefined }; a.me = a; const b = structuredClone(a);
    console.log(b.me === b, b.m.get('x').has(1), b.m !== a.m, b.d.getTime(), 1 in b.l, 'u' in b); try { structuredClone(() => {}); } catch (e) { console.log(e.name); }`);
  await p.settle();
  expect(p.logs).toEqual(['log: true true true 5 false true', 'log: TypeError']);
});

test('a page with a lot in it goes in pieces', async () => {
  const { p, view } = await page(PAGE('<Page />', `const Page = () => <View>{Array.from({ length: 900 }, (_, i) => <Text key={i}>{'x'.repeat(400) + i}</Text>)}</View>;`));
  expect(p.mod.over()).toBeNull();
  expect(view.tree.size()).toBe(1801);
});

test('a name is written by the app, and the mod does not need to know it', async () => {
  const { view } = await page(PAGE('<Text><Name of={{ id: "k", name: "" }} /> chegou</Text>'));
  expect(find(view, (n) => n.type === 'Name')?.props).toEqual({ of: { id: 'k', name: '' } });
});
