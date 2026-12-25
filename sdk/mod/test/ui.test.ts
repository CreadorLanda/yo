import { expect, test } from 'bun:test';

import { drawn, find, LOOK, phone, press } from './phone';

const command = (body: string, more = '') => `
import { chat } from '@zwosocial/mod/chat';
import { Animated, Button, Card, createContext, Input, List, memo, openSheet, Row, Slider, Switch, Text, t, useContext, useEffect, useMemo, useReducer, useRef, useState, useTheme, View } from '@zwosocial/mod/ui';
${more}
const Page = () => { ${body} };
chat.commands.register('go', ({ chat }) => chat.openScreen(() => <Page />, { title: 'Página' }));
`;
async function opened(body: string, more = '', options = {}) {
  const p = phone(command(body, more), options);
  p.mod.command('go', '', {});
  await p.settle();
  expect(p.logs).toEqual([]);
  const view = p.page();
  await p.settle();
  return { p, view };
}

test('a counter counts, and only what changed is sent', async () => {
  const { p, view } = await opened(`const [n, set] = useState(0); return <View><Text kind="title">Tens {n} pontos</Text><Button label="Mais" onPress={() => set(n + 1)} /></View>;`);
  expect(p.of('open')).toEqual([['screen', 1, 'Página']]);
  expect(drawn(view)).toBe('View(Text("Tens 0 pontos"), Button "Mais")');
  let changes = 0;
  const words = find(view, (n) => n.type === '#')!;
  view.tree.listen(words.id, () => changes++);
  view.tree.listen(0, () => (changes += 100));
  press(view, 'Mais');
  await p.settle();
  expect(drawn(view)).toBe('View(Text("Tens 1 pontos"), Button "Mais")');
  expect(changes).toBe(1);
});

test('things come, go and change places, and keep what they know', async () => {
  const { p, view } = await opened(
    `const [names, set] = useState(['a', 'b', 'c']); return <View><Button label="virar" onPress={() => set([...names].reverse())} /><Button label="tirar" onPress={() => set(names.slice(1))} />{names.map((n) => <Item key={n} name={n} />)}{names.length === 2 && <Text>dois</Text>}</View>;`,
    `let made = 0; const Item = ({ name }: { name: string }) => { const id = useRef(0); if (!id.current) id.current = ++made; return <Text>{name}{id.current}</Text>; };`,
  );
  expect(drawn(view)).toContain('Text("a1"), Text("b2"), Text("c3")');
  press(view, 'virar');
  await p.settle();
  expect(drawn(view)).toContain('Text("c3"), Text("b2"), Text("a1")');
  press(view, 'tirar');
  await p.settle();
  expect(drawn(view)).toContain('Text("b2"), Text("a1"), Text("dois"))');
});

test('effects run after the drawing, and are cleaned up', async () => {
  const { p, view } = await opened(
    `const [on, set] = useState(true); return <View><Button label="x" onPress={() => set(!on)} />{on ? <Clock /> : null}</View>;`,
    `const Clock = () => { const [n, set] = useState(0); useEffect(() => { const id = setInterval(() => set((v) => v + 1), 5); return () => { clearInterval(id); console.info('stopped'); }; }, []); return <Text>{n}</Text>; };`,
  );
  await new Promise((r) => setTimeout(r, 60));
  expect(Number(/"(\d+)"/.exec(drawn(view))![1])).toBeGreaterThan(2);
  press(view, 'x');
  await p.settle();
  expect(p.logs).toEqual(['info: stopped']);
  expect(drawn(view)).toBe('View(Button "x")');
});

test('context, memo, reducer and memo of values', async () => {
  const { p, view } = await opened(
    `const [n, send] = useReducer((s: number, a: number) => s + a, 1); const twice = useMemo(() => n * 2, [n]); return <Name.Provider value={'n' + n}><Button label="+" onPress={() => send(5)} /><Still /><Text>{twice}</Text></Name.Provider>;`,
    `const Name = createContext('none'); let times = 0; const Inner = () => <Text>{useContext(Name)}</Text>; const Still = memo(() => { times++; return <View><Inner /><Text>{times}</Text></View>; });`,
  );
  expect(drawn(view)).toBe('Button "+", View(Text("n1"), Text("1")), Text("2")');
  press(view, '+');
  await p.settle();
  // The one in the middle was not drawn again, and the one inside it was: it reads what changed.
  expect(drawn(view)).toBe('Button "+", View(Text("n6"), Text("1")), Text("12")');
});

test('the theme and the language of the person', async () => {
  const { p, view } = await opened(`const { dark, colors } = useTheme(); return <Text color="primary/20">{t({ pt: 'Olá', en: 'Hello' })} {dark ? 'escuro' : 'claro'} {colors.primary}</Text>;`);
  expect(drawn(view)).toBe('Text("Olá claro #5B3DF5")');
  p.mod.look({ ...LOOK, dark: true, lang: 'en', colors: { ...LOOK.colors, primary: '#9680FF' } });
  await p.settle();
  expect(drawn(view)).toBe('Text("Hello escuro #9680FF")');
});

test('a list, and what is shown when it is empty', async () => {
  const { p, view } = await opened(`const [all, set] = useState<string[]>([]); return <View><Button label="+" onPress={() => set(['z', ...all])} /><List items={all} keyOf={(x, i) => x + i} render={(x, i) => <Text>{i}{x}</Text>} empty={<Text>nada</Text>} /></View>;`);
  expect(drawn(view)).toBe('View(Button "+", Text("nada"))');
  press(view, '+');
  press(view, '+');
  await p.settle();
  expect(drawn(view)).toBe('View(Button "+", List(Text("0z"), Text("1z")))');
});

test('what is not on the list of the app is not there', async () => {
  const { view } = await opened(`return <View style={{ padding: 9999, background: 'url(x)' as never, position: 'fixed' as never, radius: 4, evil: 1 } as never}><Text>a<View /></Text>{'solto'}<Slider value={NaN} min={-1e99} label={'x'.repeat(999)} /></View>;`);
  const box = view.tree.get(view.tree.roots()[0])!;
  expect(box.props.style).toEqual({ padding: 160, radius: 4 });
  // Words only go in a text, and a text holds only words.
  expect(drawn(view)).toStartWith('View(Text("a"), Slider');
  const slider = find(view, (n) => n.type === 'Slider')!;
  expect(slider.props).toEqual({ min: -1e6, label: 'x'.repeat(200) });
});

test('a component that breaks says which one, and why', async () => {
  const p = phone(command(`return <Bad />;`, `const Bad = () => { const x = null as unknown as { y: number }; return <Text>{x.y}</Text>; };`));
  p.mod.command('go', '', {});
  await p.settle();
  const view = p.page();
  await p.settle();
  expect(view.broken()).toBe(true);
  expect(p.logs[0]).toContain('could not be drawn');
  expect(p.logs[0]).toContain('TypeError: cannot read property');
});

test('one that never settles is stopped, and says how to mend it', async () => {
  const p = phone(command(`const [n, set] = useState(0); useEffect(() => set(n + 1)); return <Text>{n}</Text>;`));
  p.mod.command('go', '', {});
  await p.settle();
  p.page();
  await p.settle();
  expect(p.logs.join()).toContain('changes its state every time it is drawn');
  expect(p.mod.over()).toBeNull();
});

test('hooks inside an if are told', async () => {
  const { p, view } = await opened(`const [n, set] = useState(0); if (n) useState(1); return <Button label="x" onPress={() => set(1)} />;`);
  press(view, 'x');
  await p.settle();
  expect(p.logs.join()).toContain('Hooks cannot be inside an "if"');
});
