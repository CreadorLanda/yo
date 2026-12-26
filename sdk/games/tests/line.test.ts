import { expect, test } from 'bun:test';
import { HELLO, page } from './page';

const ready = async (how?: Parameters<typeof page>[0]) => {
  const app = await page(how);
  const here = app.zwo.ready();
  await app.pass();
  await here;
  return app;
};

for (const as of ['phone', 'frame'] as const)
  test(`says that it is here, hears who plays, and answers in text (${as})`, async () => {
    const { zwo, said, of, style } = await ready({ as });
    expect(said[0]).toMatchObject({ zwo: 'here', v: 1 });
    expect(typeof (said[0] as { sdk?: unknown }).sdk).toBe('string');
    expect(zwo.inApp).toBe(true);
    expect(zwo.pt).toBe(true);
    expect(zwo.insets).toEqual({ top: 48, right: 0, bottom: 20, left: 0 });
    expect(zwo.storage.get('level', 1)).toBe(3);
    expect(style.get('--zwo-top')).toBe('48px');
    expect(style.get('--zwo-on-main')).toMatch(/^#[\da-f]{6}$/);
    expect(style.get('--zwo-letters')).toBe('1');
    expect(of('alive').length).toBe(1);
  });

const LOOK = '1.s2h7k1f3t8b0o4w5n10.D9553F.F1E7D2';
test('a game that draws people says so, is given the look, and hears when it is another one', async () => {
  const app = await ready();
  const me = app.zwo.player({ look: true });
  await app.pass();
  expect(app.said.at(-1)).toMatchObject({ type: 'ask', what: 'player', look: true });
  app.answer('player', { id: 'k7', name: 'Nzinga', look: LOOK });
  await app.pass();
  expect(await me).toEqual({ id: 'k7', name: 'Nzinga', avatarUrl: undefined, look: LOOK });
  const heard: string[] = [];
  for (const event of ['look', 'resume'] as const) app.zwo.on(event, () => heard.push(event));
  app.say({ say: 'pause' });
  app.say({ say: 'look' });
  await app.pass();
  expect(heard).toEqual(['look']);
  // It is no news of a pause.
  expect(app.zwo.paused).toBe(true);
});

test('alive is said once a second, also in a pause', async () => {
  const app = await ready();
  app.say({ say: 'pause' });
  await app.pass(5000);
  expect(app.of('alive').length).toBe(6);
});

test('painted is said for a game that forgets it, a second after ready, and once', async () => {
  const app = await ready();
  await app.pass(900);
  expect(app.of('painted').length).toBe(0);
  await app.pass(300);
  expect(app.of('painted').length).toBe(1);
  app.zwo.painted();
  app.zwo.painted();
  await app.pass(100);
  expect(app.of('painted').length).toBe(1);
});

test('painted waits for the graphics card, and for the frame that shows it', async () => {
  const app = await ready();
  const read: unknown[][] = [];
  app.zwo.painted({ RGBA: 1, UNSIGNED_BYTE: 2, readPixels: (...given: unknown[]) => read.push(given) } as never);
  expect(read.length).toBe(1);
  expect(app.of('painted').length).toBe(0);
  await app.pass(20);
  expect(app.of('painted').length).toBe(1);
});

test('a game that is still loading is not taken to have painted, until it has loaded', async () => {
  const app = await page();
  void app.zwo.ready();
  await app.pass();
  for (let i = 0; i <= 990; i++) app.zwo.progress(i / 1000);
  await app.pass(4000);
  expect(app.of('painted').length).toBe(0);
  // Not a word for each byte that comes.
  expect(app.of('progress').length).toBeLessThanOrEqual(100);
  app.zwo.progress(1);
  expect(app.of('progress').at(-1)).toMatchObject({ done: 1 });
  await app.pass(1100);
  expect(app.of('painted').length).toBe(1);
});

test('answers find their question, in whatever order they come', async () => {
  const app = await ready();
  const [me, sent] = [app.zwo.player(), app.zwo.share({ title: 'a', text: 'b', data: 1 })];
  await app.pass();
  expect(app.of('ask').map((m) => m.what)).toEqual(['player', 'share']);
  expect(app.of('ask')[1]).toMatchObject({ card: { title: 'a', text: 'b', data: 1 } });
  app.answer('share', true);
  app.answer('player', { id: 'k7', name: 'Nzinga', avatar: 'data:image/jpeg;base64,AA' });
  expect(await sent).toBe(true);
  expect(await me).toEqual({ id: 'k7', name: 'Nzinga', avatarUrl: 'data:image/jpeg;base64,AA' });
});

test('what could not be done is null or false, with the reason in the console', async () => {
  const app = await ready();
  const all = [
    app.zwo.leaderboard.submit({ score: 5 }),
    app.zwo.leaderboard.top(),
    app.zwo.invite(),
    app.zwo.rooms.join(),
  ] as const;
  await app.pass();
  app.answer('score', undefined, 'offline');
  app.answer('scores', undefined, 'offline');
  app.answer('invite', false);
  app.answer('join', false);
  expect(await Promise.all(all)).toEqual([null, [], false, null]);
  expect(app.words.join('\n')).toContain('"score" did not work: offline');
});

test('an app from before rooms still works, and nothing is asked that it does not know', async () => {
  const app = await ready({ hello: { caps: undefined, share: true, name: 'Zola' } });
  const { zwo } = app;
  expect([zwo.can('share'), zwo.can('rooms'), zwo.can('leaderboard'), zwo.can('invite'), zwo.can('player')]).toEqual([
    true,
    false,
    false,
    false,
    false,
  ]);
  expect(await zwo.player()).toEqual({ id: 'me', name: 'Zola', avatarUrl: undefined });
  expect(await zwo.rooms.join()).toBeNull();
  expect(await zwo.leaderboard.submit({ score: 1 })).toBeNull();
  expect(await zwo.leaderboard.top()).toEqual([]);
  expect(await zwo.invite()).toBe(false);
  const sent = zwo.share({ title: 'a', text: 'b' });
  await app.pass();
  expect(app.of('ask')).toEqual([]);
  expect(app.of('share')[0]).toMatchObject({ card: { title: 'a', text: 'b' } });
  app.answer('share', true);
  expect(await sent).toBe(true);
  zwo.storage.set('a', 1);
  zwo.haptic('win');
  await app.pass(300);
  expect(app.of('store')).toHaveLength(1);
  expect(app.of('haptic')).toHaveLength(1);
});

test('an app that cannot send has no card to offer', async () => {
  const app = await ready({ hello: { caps: undefined, share: false } });
  expect(app.zwo.can('share')).toBe(false);
  expect(await app.zwo.share({ title: 'a', text: 'b' })).toBe(false);
});

test('a new theme, other sides and a pause are told, until the game stops hearing', async () => {
  const app = await ready();
  const heard: string[] = [];
  const stop = app.zwo.on('theme', () => heard.push(`theme ${app.zwo.theme.dark}`));
  app.zwo.on('insets', () => heard.push(`insets ${app.zwo.insets.top}`));
  app.zwo.on('pause', () => heard.push(`pause ${app.zwo.paused}`));
  app.zwo.on('resume', () => heard.push(`resume ${app.zwo.paused}`));
  const { theme, insets } = HELLO;
  app.say({ say: 'theme', hello: { theme: { ...theme, dark: true }, insets } });
  app.say({ say: 'theme', hello: { theme: { ...theme, dark: true }, insets: [60, 0, 0, 0] } });
  app.say({ say: 'pause' });
  app.say({ say: 'resume' });
  stop();
  app.say({ say: 'theme', hello: { theme, insets: [60, 0, 0, 0] } });
  expect(heard).toEqual(['theme true', 'insets 60', 'pause true', 'resume false']);
  expect(app.style.get('--zwo-top')).toBe('60px');
});

test('what breaks in one hand does not hold back the others', async () => {
  const app = await ready();
  let heard = 0;
  app.zwo.on('pause', () => {
    throw new Error('mine');
  });
  app.zwo.on('pause', () => heard++);
  app.say({ say: 'pause' });
  expect(heard).toBe(1);
  // It is not swallowed either: it comes out as any other error of the page.
  await expect(app.pass(1)).rejects.toThrow('mine');
});

test('errors are told once each, and not without end', async () => {
  const app = await ready();
  for (let i = 0; i < 5; i++) app.breaks('x is not defined', new Error('x is not defined'));
  expect(app.of('error')).toHaveLength(1);
  expect(app.of('error')[0].stack).toContain('x is not defined');
  for (let i = 0; i < 200; i++) app.breaks(`at ${i}`);
  expect(app.of('error').length).toBeLessThanOrEqual(20);
});

test('a game that broke before it was ready is heard all the same', async () => {
  const app = await page();
  app.breaks('no such thing');
  await app.pass();
  expect(app.of('error')).toMatchObject([{ message: 'no such thing' }]);
});

test('what is kept goes together a moment later, and not more than four times a second', async () => {
  const app = await ready();
  for (let i = 0; i < 100; i++) app.zwo.storage.set('best', i);
  app.zwo.storage.set('other', true);
  expect(app.of('store')).toHaveLength(0);
  expect(app.zwo.storage.get('best', 0)).toBe(99);
  await app.pass(300);
  expect(app.of('store')).toMatchObject([
    { key: 'best', value: 99 },
    { key: 'other', value: true },
  ]);
  // Whoever closes the game a moment later loses nothing: the app says that it stops first.
  app.zwo.storage.set('best', 100);
  app.say({ say: 'pause' });
  expect(app.of('store').at(-1)).toMatchObject({ key: 'best', value: 100 });
  app.zwo.storage.set('best', 101);
  app.zwo.exit();
  expect(app.said.slice(-2)).toMatchObject([{ key: 'best', value: 101 }, { type: 'exit' }]);
  await app.pass(1000);
  expect(app.of('store')).toHaveLength(4);
});

test('what is kept is a copy, and what does not fit is refused in words', async () => {
  const app = await ready();
  const { storage } = app.zwo;
  const mine = { x: 1 };
  expect(storage.set('mine', mine)).toBe(true);
  mine.x = 2;
  expect(storage.get('mine', { x: 0 })).toEqual({ x: 1 });
  expect(storage.set('1st', 1)).toBe(false);
  expect(storage.set('long', 'x'.repeat(70_000))).toBe(false);
  const round: { self?: unknown } = {};
  round.self = round;
  expect(storage.set('round', round)).toBe(false);
  expect(storage.set('fn', () => 1)).toBe(false);
  for (let i = 0; i < 80; i++) storage.set(`k${i}`, i);
  expect(storage.keys().length).toBe(64);
  storage.remove('mine');
  expect(storage.get('mine', 'none')).toBe('none');
  await app.pass(300);
  expect(
    app
      .of('store')
      .filter((m) => m.key === 'mine')
      .at(-1),
  ).toEqual({ type: 'store', key: 'mine' });
  // What every object has by itself was not kept by anybody.
  expect(storage.get('constructor', 1)).toBe(1);
  expect(app.words.length).toBeGreaterThanOrEqual(4);
});

test('a permission that is missing is said by its name, once', async () => {
  const app = await ready({ hello: { caps: ['share'] }, manifest: { permissions: ['share'] } });
  await app.zwo.leaderboard.submit({ score: 1 });
  await app.zwo.leaderboard.submit({ score: 2 });
  await app.pass();
  expect(app.words).toEqual(['[zwo] zwo.leaderboard takes the permission "leaderboard" in zwo-game.json.']);
});

test('a touch in every frame does not use up what the app hears', async () => {
  const app = await ready();
  for (let i = 0; i < 60; i++) {
    app.zwo.haptic('light');
    await app.pass(16);
  }
  expect(app.of('haptic').length).toBeLessThanOrEqual(25);
});

test('in a page that is not Zwo the game goes on by itself, and changes when the app answers late', async () => {
  const alone = () =>
    Promise.resolve({
      standIn: () => ({ hello: { ...HELLO, name: 'Alone', theme: { dark: true, main: '#000000' } }, say: () => {} }),
    });
  const app = await page({ after: 9000, alone });
  let here = false;
  void app.zwo.ready().then(() => (here = true));
  await app.pass(5900);
  expect(here).toBe(false);
  await app.pass(200);
  expect(here).toBe(true);
  expect(app.zwo.inApp).toBe(false);
  let changed = 0;
  app.zwo.on('theme', () => changed++);
  await app.pass(3000);
  expect(app.zwo.inApp).toBe(true);
  expect(app.zwo.theme.dark).toBe(false);
  expect(changed).toBe(1);
});

test('only the page around it is the app', async () => {
  const app = await page({ after: 500 });
  const here = app.zwo.ready();
  await app.pass(100);
  app.stranger({ zwo: 'hello', hello: { ...HELLO, name: 'Somebody else' } });
  await app.pass(100);
  expect(app.zwo.inApp).toBe(false);
  await app.pass(500);
  await here;
  expect(app.zwo.inApp).toBe(true);
  expect(app.zwo.insets.top).toBe(48);
});

test('without its stand-in it still opens, and says what is missing', async () => {
  const app = await page({ as: 'mute' });
  const here = app.zwo.ready();
  await app.pass(6100);
  await here;
  expect(await app.zwo.rooms.join()).toBeNull();
  expect(app.words[0]).toContain('zwo-alone.js');
});
