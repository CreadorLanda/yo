import { expect, test } from 'bun:test';

import { drawn, find, group, KIALA, NZINGA, phone, press, YARA } from './phone';

const IMPORTS = `
import { chat, messages, ZwoError } from '@zwosocial/mod/chat';
import { Button, effects, haptic, openSheet, confirm, Text, toast, View } from '@zwosocial/mod/ui';
import { storage, useStored } from '@zwosocial/mod/storage';
import { fetch } from '@zwosocial/mod/net';
import { camera, location, mic } from '@zwosocial/mod/device';
`;

test('the example of the specification runs as it is written', async () => {
  const p = phone(`${IMPORTS}
messages.defineType('abanar', {
  render: ({ from }) => (<View style={{ padding: 12 }}><Text weight="bold">{from.name} abanou a conversa!</Text></View>),
  onReceive: () => effects.shake({ durationMs: 600 }),
});
chat.commands.register('abanar', async ({ chat }) => { await chat.send({ type: 'abanar' }); });
chat.composer.addButton({ icon: 'game-controller', onPress: ({ chat }) => chat.openScreen(() => (<View><Text>UNO com {chat.members.length} jogadores</Text><Button label="Começar" onPress={() => {}} /></View>)) });
`);
  await p.settle();
  expect(p.mod.offers()).toEqual({
    commands: [{ id: 'abanar', about: null, options: [] }],
    buttons: [{ id: 'button-1', label: null, icon: 'game-controller' }],
    actions: [], types: ['abanar'], screens: [], words: [], transforms: false,
  });
  p.mod.command('abanar', '', {});
  await p.settle();
  expect(p.of('send')).toEqual([['chat1', { text: 'Teste', type: 'abanar', data: null }]]);
  const message = p.mod.open({ message: { id: 'm1', type: 'abanar', data: null, from: KIALA, mine: false, at: 1 } });
  await p.settle();
  expect(drawn(message)).toBe('View(Text("Kiala abanou a conversa!"))');
  p.mod.receive({ id: 'm1', type: 'abanar', data: null, from: KIALA, mine: false, at: 1 });
  await p.settle();
  expect(p.of('effect')).toEqual([[{ name: 'shake', ms: 600 }]]);
  p.mod.button('button-1');
  await p.settle();
  const page = p.page();
  await p.settle();
  expect(drawn(page)).toBe('View(Text("UNO com 2 jogadores"), Button "Começar")');
  expect(p.logs).toEqual([]);
});

test('a command gets its words and options, and the words that others read', async () => {
  const p = phone(`${IMPORTS}
messages.defineType('dado', { render: ({ data }: { data: { n: number } }) => <Text>{data.n}</Text>, words: (d) => ({ pt: 'Saiu ' + d.n, en: 'Got ' + d.n }) });
chat.commands.register('dado', { about: { pt: 'Lança dados', en: 'Rolls dice' }, options: [{ name: 'lados', type: 'number', about: 'lados' }, { name: 'cor', type: 'choice', options: [{ value: 'r', label: 'Vermelho' }] }] },
  ({ chat, options, text }) => chat.send({ type: 'dado', data: { n: Number(options.lados) } }));`);
  await p.settle();
  expect(p.mod.offers().commands[0]).toEqual({
    id: 'dado', about: { pt: 'Lança dados', en: 'Rolls dice' },
    options: [
      { name: 'lados', about: { pt: 'lados', en: 'lados' }, type: 'number', required: false, options: [] },
      { name: 'cor', about: null, type: 'choice', required: false, options: [{ value: 'r', label: { pt: 'Vermelho', en: 'Vermelho' } }] },
    ],
  });
  p.mod.command('dado', '6', { lados: 6 });
  await p.settle();
  expect(p.of('send')).toEqual([['chat1', { text: 'Saiu 6', type: 'dado', data: { n: 6 } }]]);
});

test('a mod sends only right after a touch, only here, and only if allowed', async () => {
  const source = `${IMPORTS}
const why = (e: unknown) => console.log(e instanceof ZwoError ? e.code : 'other ' + e);
chat.send('sozinho').catch(why);
chat.commands.register('x', ({ chat }) => { chat.send('olá').then(() => console.log('sent'), why); });
chat.commands.register('late', ({ chat }) => { setTimeout(() => chat.send('tarde').catch(why), 30); });`;
  const p = phone(source);
  await p.settle();
  expect(p.logs).toEqual(['log: denied']);
  p.mod.command('x', '', {});
  await p.settle();
  expect(p.logs.at(-1)).toBe('log: sent');
  // The person went to another chat while it was thinking.
  p.mod.command('late', '', {});
  p.mod.chat({ id: 'chat2', kind: 'direct', name: null, members: [], canSend: true });
  await p.wait(60);
  await p.settle();
  expect(p.logs.at(-1)).toBe('log: unavailable');
  expect(p.of('send')).toHaveLength(1);

  const no = phone(source, { grants: [] });
  no.mod.command('x', '', {});
  await no.settle();
  expect(no.logs.at(-1)).toBe('log: denied');
  expect(no.of('send')).toEqual([]);
});

test('a mod that sends without end is held back', async () => {
  const p = phone(`${IMPORTS} chat.commands.register('x', async ({ chat }) => { let ok = 0; for (let i = 0; i < 100; i++) await chat.send('a' + i).then(() => ok++, () => {}); console.log(ok); });`);
  p.mod.command('x', '', {});
  await p.settle();
  expect(p.logs).toEqual(['log: 5']);
});

test('it opens nothing by itself', async () => {
  const p = phone(`${IMPORTS} openSheet(() => <Text>olá</Text>); setTimeout(() => openSheet(() => <Text>olá</Text>), 5);`);
  await p.wait(40);
  expect(p.of('open')).toEqual([]);
  expect(p.logs[0]).toContain('only right after the person touched');
});

test('what the person writes comes back changed, or as it was', async () => {
  const p = phone(`${IMPORTS} chat.composer.transform((text) => (text === 'erro' ? (() => { throw new Error('não'); })() : text === 'nada' ? null : text.toUpperCase()));`);
  await p.settle();
  expect(p.mod.offers().transforms).toBe(true);
  expect(await p.mod.compose('olá')).toBe('OLÁ');
  expect(await p.mod.compose('nada')).toBe('nada');
  expect(await p.mod.compose('erro')).toBe('erro');
  const slow = phone(`${IMPORTS} chat.composer.transform(() => new Promise(() => {}));`);
  await slow.settle();
  const got = slow.mod.compose('olá');
  await slow.wait(600);
  expect(await got).toBe('olá');
});

test('storage is there at once, and the app keeps it', async () => {
  const source = `${IMPORTS}
storage.set('n', storage.get('n', 1) + 1);
const Page = () => { const [n, set] = useStored('n', 0); return <Button label={'n ' + n} onPress={() => set((v) => v * 10)} />; };
chat.commands.register('go', ({ chat }) => chat.openScreen(() => <Page />));`;
  const p = phone(source, { kept: { n: 4 } });
  p.mod.command('go', '', {});
  await p.settle();
  const view = p.page();
  await p.settle();
  press(view, 'n 5');
  await p.settle();
  expect(drawn(view)).toBe('Button "n 50"');
  // The disk gets the last of each moment, and not each one.
  await p.wait(500);
  expect(p.of('keep')).toEqual([['n', 5], ['n', 50]]);
  const no = phone(source, { grants: [] });
  await no.settle();
  expect(no.of('keep')).toEqual([]);
  expect(no.logs[0]).toContain('"storage.local" is not in the permissions');
});

test('the network, the camera and the rest go through the app', async () => {
  const p = phone(`${IMPORTS} chat.commands.register('x', async () => {
    const got = await (await fetch('https://api.exemplo.com/x', { query: { q: 'a b' }, json: { a: 1 }, method: 'POST' })).json(); console.log(got);
    console.log(await camera.photo()); console.log(await location.now()); console.log(await confirm({ title: 'Certo?' })); toast('feito', 'success'); haptic('win'); });`);
  p.mod.command('x', '', {});
  await p.settle();
  expect(p.of('net')).toEqual([[{ url: 'https://api.exemplo.com/x?q=a%20b', method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"a":1}' }]]);
  expect(p.logs).toEqual(['log: { ok: true }', 'log: { src: "kept:a1", width: 10, height: 20 }', 'log: { latitude: -8.8, longitude: 13.2, accuracy: 20 }', 'log: false']);
  // Three questions in a row were one too many. The other two were answered.
  expect(p.of('toast')).toEqual([['feito', 'success']]);
});

const VOTES = `${IMPORTS}
const votes = chat.shared('votes', {
  start: { by: {} as Record<string, string>, winner: null as string | null, rolls: [] as number[] },
  do: {
    vote(state, by, option: string) { state.by[by.id] = option; },
    draw(state, by) { const names = Object.keys(state.by).sort(); state.winner = names[Math.floor(by.random() * names.length)] ?? null; state.rolls.push(Math.floor(by.random() * 6) + 1); },
    bad(state) { state.by = {}; throw new Error('sempre'); },
  },
});
const Page = () => { const s = votes.use(); return <View><Text>{JSON.stringify(s)}</Text><Button label="a" onPress={() => votes.vote('a')} /><Button label="b" onPress={() => votes.vote('b')} /><Button label="sorteio" onPress={() => votes.draw()} /><Button label="mau" onPress={() => votes.bad()} /></View>; };
chat.commands.register('go', ({ chat }) => chat.openScreen(() => <Page />));`;
const state = (view: Parameters<typeof find>[0]) => JSON.parse(find(view, (n) => n.type === '#')!.props.text as string) as { by: Record<string, string>; winner: string | null; rolls: number[] };

test('a group shares the same thing, in the order of the server', async () => {
  const g = group(VOTES);
  const views = [];
  for (const p of g.phones) {
    p.mod.command('go', '', {});
    await p.settle();
    views.push(p.page());
    await p.settle();
  }
  const [a, b, c] = views;
  press(a, 'a');
  press(b, 'b');
  press(c, 'a');
  press(c, 'b');
  for (const p of g.phones) await p.settle();
  // Each one sees what they did at once, before anybody else knows.
  expect(state(a).by).toEqual({ yara: 'a' });
  expect(state(c).by).toEqual({ nzinga: 'b' });
  await g.deliver((all) => all.reverse());
  expect(state(a)).toEqual({ by: { yara: 'a', kiala: 'b', nzinga: 'a' }, winner: null, rolls: [] });
  expect(state(b)).toEqual(state(a));
  expect(state(c)).toEqual(state(a));

  press(b, 'sorteio');
  await g.phones[1].settle();
  // Not even the phone that asked knows before the server gave it a place.
  expect(state(b).winner).toBeNull();
  await g.deliver();
  expect(state(b).winner).toBeOneOf(['yara', 'kiala', 'nzinga']);
  expect(state(a)).toEqual(state(b));
  expect(state(c)).toEqual(state(b));

  press(a, 'mau');
  press(a, 'a');
  await g.deliver();
  expect(state(a)).toEqual(state(c));
  expect(state(a).by).toEqual({ yara: 'a' });
});

test('somebody who comes later gets to the same place, from the beginning or from a picture', async () => {
  const g = group(VOTES, [YARA, KIALA]);
  const [p] = g.phones;
  p.mod.command('go', '', {});
  await p.settle();
  const view = p.page();
  await p.settle();
  for (let i = 0; i < 60; i++) {
    await p.wait(5000);
    press(view, i % 3 ? 'sorteio' : i % 2 ? 'a' : 'b');
    await g.deliver();
  }
  const [chat, upto, states] = p.of('sharedKeep').at(-1) as [string, number, Record<string, unknown>];
  expect([chat, upto]).toEqual(['chat1', 50]);
  for (const from of [undefined, { upto, states }]) {
    const late = phone(VOTES, { me: NZINGA, people: [YARA, KIALA, NZINGA] });
    late.mod.shared('chat1', from ? g.log.filter((e) => e.seq > upto) : g.log, from);
    late.mod.command('go', '', {});
    await late.settle();
    const its = late.page();
    await late.settle();
    expect(state(its)).toEqual(state(view));
  }
});

test('what the server did not take is taken back', async () => {
  const p = phone(VOTES);
  p.mod.command('go', '', {});
  await p.settle();
  const view = p.page();
  await p.settle();
  press(view, 'a');
  await p.settle();
  expect(state(view).by).toEqual({ yara: 'a' });
  const [, entry] = p.of('sharedAdd')[0] as [string, { k: string }];
  p.mod.sharedLost('chat1', entry.k);
  await p.settle();
  expect(state(view).by).toEqual({});
});

test('two phones that answer each other do not go on for ever', async () => {
  const g = group(`${IMPORTS}
import { useEffect } from '@zwosocial/mod/ui';
const ping = chat.shared('ping', { start: { n: 0 }, do: { hit(state) { state.n++; } } });
const Page = () => { const { n } = ping.use(); useEffect(() => ping.hit(), [n]); return <Text>{n}</Text>; };
chat.commands.register('go', ({ chat }) => chat.openScreen(() => <Page />));`, [YARA, KIALA]);
  for (const p of g.phones) {
    p.mod.command('go', '', {});
    await p.settle();
    p.page();
  }
  for (let i = 0; i < 12; i++) await g.deliver();
  // Thirty at once for each phone, and then two a second, of which hardly any has passed here.
  expect(g.log.length).toBeLessThanOrEqual(62);
  expect(g.phones[0].mod.over()).toBeNull();
});

test('an action while something is being drawn is refused, with how to mend it', async () => {
  const p = phone(`${IMPORTS}
const ping = chat.shared('ping', { start: { n: 0 }, do: { hit(state) { state.n++; } } });
const Page = () => { ping.hit(); return <Text>{ping.use().n}</Text>; };
chat.commands.register('go', ({ chat }) => chat.openScreen(() => <Page />));`);
  p.mod.command('go', '', {});
  await p.settle();
  p.page();
  await p.settle();
  expect(p.logs[0]).toContain('"ping.hit" was called while Page was being drawn');
});
