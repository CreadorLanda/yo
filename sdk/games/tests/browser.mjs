/**
 * The SDK in a real browser, by the ways in which a game meets it:
 *
 *   - in the closed frame of the app, with a room of two;
 *   - in a web view of a phone, where there is no frame and the line is another one;
 *   - in the app of today, from before rooms (mobile/data/web-games/bridge.ts);
 *   - on a page by itself, where two tabs of the same browser play together;
 *   - as one file opened from a disk;
 *   - and the example, in two of those ways.
 *
 *   node tests/browser.mjs                          the Chrome of this computer
 *   CHROME=/path/to/chromium-83 node tests/browser.mjs    the one that Android 11 came with
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openChrome } from '../../../games/tools/chrome.mjs';
import { all } from '../build.mjs';
import { bench, folder, HELLO } from './bench/bench.mjs';
import { check } from './bench/check.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wrong = [];
const must = (yes, what) => yes || wrong.push(what);
const until = async (ask, ms = 20000) => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(40)) if (await ask()) return true;
  return false;
};

/** The smallest game: it says all that it is told. */
const GAME = `
(async () => {
  window.heard = [];
  await zwo.ready();
  window.me = await zwo.player();
  document.body.textContent = me.name;
  zwo.on('theme', () => heard.push(['theme', zwo.theme.dark]));
  zwo.on('pause', () => heard.push(['pause']));
  zwo.on('resume', () => heard.push(['resume']));
  window.room = await zwo.rooms.join();
  if (!room) return;
  room.on('message', (from, data) => heard.push(['message', from.id, data]));
  room.on('state', (key, value, by) => heard.push(['state', key, value, by && by.id]));
  for (const event of ['join', 'leave', 'host', 'seat']) room.on(event, (p) => heard.push([event, p.id]));
  room.on('end', (why) => heard.push(['end', why]));
  window.breaks = () => setTimeout(() => window.nothing.here);
})();`;
const MANIFEST = {
  permissions: ['profile.basic', 'rooms', 'leaderboard', 'storage', 'share'],
  leaderboards: [{ id: 'time', order: 'asc' }],
  players: { max: 2 },
};
const built = await all();
const files = {
  'index.html':
    '<!doctype html><html lang="pt"><meta charset="utf-8"><title>x</title><body style="background:var(--zwo-ground);padding-top:var(--zwo-top)"><script src="zwo.js" crossorigin></script><script src="game.js" crossorigin></script>',
  'zwo.js': built['zwo.js'],
  'zwo-alone.js': built['zwo-alone.js'],
  'game.js': GAME,
  'zwo-game.json': JSON.stringify(MANIFEST),
};
const said = (page) => page.run(() => window.heard);
/** An old browser says that it does not know a rule of ours, and goes on. */
const errorsOf = (page) => page.errors.filter((e) => !e.includes("invalid source: ''wasm-unsafe-eval''"));

// Each frame in a process of its own, as in the browser of whoever plays, also where an old one would not.
const chrome = await openChrome(['--site-per-process']);
try {
  // ---- two phones in the app
  {
    const at = await bench({ files, phones: 2 });
    const page = await chrome.page({ width: 760, height: 660, scale: 1, touch: false });
    await page.go(at.app);
    const both = await until(
      async () => (await page.run(() => app.phones.every((p) => p.in))) && (await page.within(1, () => !!window.room)),
    );
    must(both, 'app: two phones do not come into a room');
    must((await page.within(0, () => zwo.inApp)) === true, 'app: does not know that it is in the app');
    must((await page.within(0, () => document.body.textContent)) === 'Nzinga', 'app: does not know who plays');
    // Whichever came first sits in the first seat, and decides.
    must(
      await until(() => page.within(1, () => room.players.length === 2 && room.host?.id === (room.me.seat === 1 ? 'p1' : 'p2'))),
      'app: seats and host are wrong',
    );
    must((await page.within(0, () => getComputedStyle(document.body).paddingTop)) === '48px', 'app: the sides are not in CSS');
    await page.within(0, () => {
      room.set('round', 2);
      room.send({ x: 1 });
      room.me.set('at', [3, 4]);
      zwo.storage.set('best', 7);
    });
    must(
      await until(() => page.within(1, () => JSON.stringify(room.players.find((p) => !p.isMe).get('at')) === '[3,4]')),
      'app: what a player sets does not get to the other',
    );
    const heard = await page.within(1, () => window.heard);
    must(
      heard.some((h) => String(h) === 'message,p1,[object Object]') && heard.some((h) => String(h) === 'state,round,2,p1'),
      `app: the other heard ${JSON.stringify(heard)}`,
    );
    must(await until(() => page.run(() => app.phones[0].box.best === 7)), 'app: nothing is kept');
    must((await page.within(0, () => zwo.leaderboard.submit({ score: 12 }))).best === 12, 'app: no board');

    // Moves for a while: what the other draws goes on evenly, and the app is not flooded. A computer that is busy with
    // something else draws unevenly by itself, so it has a few tries.
    const batchesNow = () => page.run(() => app.count(0, 'room'));
    let before = 0;
    let drawn = [];
    let paces = [];
    const even = () => paces.length > 8 && paces.every((p) => Math.abs(p - 1) < 0.25);
    for (let tries = 0; tries < 6 && !even(); tries++) {
      before = await batchesNow();
      [drawn] = await Promise.all([
        page.within(1, async () => {
          const seen = [];
          const other = room.players.find((p) => !p.isMe);
          for (const end = performance.now() + 2500; performance.now() < end; await new Promise(requestAnimationFrame))
            seen.push([performance.now(), room.smooth(other, 'x', 0)]);
          return seen;
        }),
        page.within(0, async () => {
          for (const begin = performance.now(); performance.now() < begin + 2600; await new Promise(requestAnimationFrame))
            room.me.set('x', performance.now() - begin);
        }),
      ]);
      // How far it went in each tenth of a second, against how far it should have gone.
      const late = drawn.filter(([t]) => t > drawn[0][0] + 900);
      paces = [];
      for (let i = 0, j = 0; j < late.length; j++)
        if (late[j][0] - late[i][0] >= 100) {
          paces.push((late[j][1] - late[i][1]) / (late[j][0] - late[i][0]));
          i = j;
        }
    }
    must(even(), `app: a player that moves is drawn at ${paces.map((p) => p.toFixed(2))} of the pace`);
    const [frames, batches] = [drawn.length, (await batchesNow()) - before];
    must(batches > 20 && batches < frames * 1.3 + 10, `app: ${batches} messages in ${frames} frames of moving`);

    // Falls and comes back; the first one leaves, and the other decides.
    await page.run(() => app.fall(1, 700));
    await page.within(0, () => room.set('round', 3));
    await sleep(500);
    must((await page.within(1, () => room.get('round', 0))) === 2, 'app: the fall did nothing, and the test would prove nothing');
    must(await until(() => page.within(1, () => room.get('round', 0) === 3)), 'app: does not get what it missed');
    await page.within(0, () => room.leave());
    must(
      await until(() => page.within(1, () => room.isHost && room.players.length === 1)),
      'app: nobody decides after the host leaves',
    );
    must(
      (await page.within(0, () => window.heard)).some(([e]) => e === 'end'),
      'app: leaving is not told',
    );

    await page.run(() => {
      app.say(1, { say: 'pause' });
      app.say(1, { say: 'theme', hello: { theme: { dark: true, main: '#FF5A5F' }, insets: [48, 0, 0, 0] } });
      app.say(1, { say: 'resume' });
    });
    must(
      await until(async () => String((await page.within(1, () => window.heard)).slice(-3)) === 'pause,theme,true,resume'),
      'app: a pause and a theme are not told',
    );
    // What breaks is told with its place: the page has no origin, and without `crossorigin` it would only say "Script error."
    await page.within(1, () => void window.breaks());
    must(
      await until(() =>
        page.run(() => app.phones[1].errors.some((e) => /undefined/.test(e.message) && /game\.js/.test(e.stack))),
      ),
      'app: an error is not told',
    );
    must(
      (await page.run(() => app.count(0, 'painted'))) === 1 && (await until(() => page.run(() => app.count(0, 'alive') >= 3))),
      'app: painted and alive are not said',
    );
    await page.close();
    at.close();
  }

  // ---- the app of today, and its own reading of what is said
  {
    const at = await bench({ files, hello: { caps: undefined, letters: undefined, share: true } });
    const page = await chrome.page({ width: 400, height: 660, scale: 1, touch: false });
    await page.go(at.app);
    must(await until(() => page.within(0, () => window.room === null)), 'old app: a room is not refused');
    must((await page.within(0, () => zwo.share({ title: 'a', text: 'b', data: 1 }))) === true, 'old app: does not send a card');
    await page.within(0, () => zwo.haptic('win'));
    await sleep(1300);
    const heard = await page.run(() => [...new Set(app.phones[0].heard)].sort().join());
    must(heard === 'alive,haptic,painted,share', `old app: it took ${heard}`);
    must(!errorsOf(page).length, `old app: ${page.errors.join(' / ')}`);
    await page.close();
    at.close();
  }

  // ---- a web view
  {
    const at = await bench({ files });
    const page = await chrome.page({ width: 360, height: 640, scale: 1 });
    const source = `(${(hello) => {
      window.said = [];
      window.ReactNativeWebView = {
        postMessage(text) {
          const m = JSON.parse(text);
          window.said.push(m);
          const say = (it) => setTimeout(() => window.zwoHear(it), 20);
          if (m.zwo === 'here') say({ zwo: 'hello', hello });
          if (m.what === 'player') say({ id: m.id, value: { id: 'k', name: 'Zola' } });
          if (m.what === 'join') {
            say({ id: m.id, value: true });
            say({
              room: [
                [
                  'here',
                  { me: 'k', people: [{ id: 'k', name: 'Zola', seat: 0 }], host: 'k', state: {}, mine: {}, seed: 1, clock: 0 },
                ],
              ],
            });
          }
        },
      };
    }})(${JSON.stringify(HELLO)})`;
    await page.cmd('Page.addScriptToEvaluateOnNewDocument', { source });
    await page.go(at.game);
    must(await until(() => page.run(() => !!window.room)), 'web view: no room');
    must(
      (await page.run(() => `${document.body.textContent} ${zwo.inApp} ${room.isHost}`)) === 'Zola true true',
      'web view: does not know who plays',
    );
    must(!errorsOf(page).length, `web view: ${page.errors.join(' / ')}`);
    await page.close();
    at.close();
  }

  // ---- by itself, in two tabs and a third one
  {
    const at = await bench({ files });
    const tab = async (more = '') => {
      const page = await chrome.page({ width: 360, height: 640, scale: 1, touch: false });
      page.words = [];
      page.on('Runtime.consoleAPICalled', (m) => page.words.push(m.args.map((a) => a.value ?? '').join(' ')));
      await page.go(`${at.plain}?room=1${more}`);
      must(await until(() => page.run(() => !!window.room)), `tabs: no room in ${more || 'the first'}`);
      return page;
    };
    const one = await tab('&name=Yara&theme=dark&color=FF7A59&top=30&letters=1.6');
    const two = await tab();
    const three = await tab();
    must(
      (await one.run(() => `${me.name} ${zwo.theme.dark} ${zwo.theme.main} ${zwo.insets.top} ${zwo.letters} ${zwo.inApp}`)) ===
        'Yara true #ff7a59 30 1.6 false',
      'tabs: the address does not dress the page',
    );
    must(
      await until(() => one.run(() => room.players.length === 2 && room.watchers.length === 1)),
      'tabs: with room for two, the third one does not watch',
    );
    must(
      (await two.run(() => `${room.me.seat} ${room.me.name} ${room.host.name}`)) === '1 Player 2 Yara',
      `tabs: the second is ${await two.run(() => `${room.me.seat} ${room.me.name} ${room.host.name}`)}`,
    );
    await one.run(() => {
      room.set('ball', [1, 2]);
      room.send('hi');
      room.me.set('x', 5);
    });
    must(
      await until(() => two.run(() => room.players[0].get('x') === 5 && String(room.get('ball')) === '1,2')),
      'tabs: what one sets does not get to the other',
    );
    must(
      await until(async () => (await said(three)).some((h) => String(h) === 'message,player 1,hi')),
      'tabs: who watches does not hear',
    );
    must((await one.run(() => room.random('a'))) === (await three.run(() => room.random('a'))), 'tabs: numbers are not the same');
    must(
      Math.abs((await one.run(() => room.time())) - (await three.run(() => room.time()))) < 60,
      'tabs: clocks are not the same',
    );
    // Both write at the same moment, and end with the same.
    await Promise.all([one.run(() => room.set('last', 'one')), two.run(() => room.set('last', 'two'))]);
    const last = async () => [await one.run(() => room.get('last')), await two.run(() => room.get('last')), await three.run(() => room.get('last'))];
    await sleep(400);
    must(await until(async () => new Set(await last()).size === 1), `tabs: they ended with ${await last()}`);
    // The first one closes, and one that comes takes its seat with all that there was.
    await one.close();
    must(await until(() => two.run(() => room.isHost && room.players.length === 1)), 'tabs: a tab that closes does not leave');
    const four = await tab();
    must(
      (await four.run(() => `${room.me.seat} ${room.get('ball')}`)) === '0 1,2',
      'tabs: who comes later does not find what there was',
    );
    must(
      (await four.run(() => room.time())) > (await two.run(() => room.time())) - 100,
      'tabs: who comes later has another clock',
    );
    // Kept for the next time, and the board knows that less is better.
    await two.run(() => {
      zwo.storage.set('level', 4);
      return new Promise((r) => setTimeout(r, 50));
    });
    must((await two.run(() => zwo.leaderboard.submit({ score: 30, board: 'time' }))).best === 30, 'alone: no board');
    must(
      (await two.run(() => zwo.leaderboard.submit({ score: 40, board: 'time' }))).best === 30,
      'alone: more is taken for better on a board of times',
    );
    await two.go(`${at.plain}?again`);
    must(await until(() => two.run(() => window.zwo?.storage.get('level') === 4)), 'alone: nothing is kept');
    must(await until(() => two.run(() => window.room?.players.length === 1)), 'alone: no room for one');
    must(
      two.words.some((w) => w.includes('?room=1')),
      'alone: does not say how to try it with others',
    );
    for (const page of [two, three, four]) {
      must(!errorsOf(page).length, `tabs: ${page.errors.join(' / ')}`);
      await page.close();
    }
    at.close();
  }

  // ---- a file on a disk
  {
    const dir = mkdtempSync(path.join(tmpdir(), 'zwo-file-'));
    mkdirSync(dir, { recursive: true });
    // A browser refuses `crossorigin` between files of a disk. In the app it is needed, for errors to say where they were.
    for (const [name, body] of Object.entries(files))
      writeFileSync(path.join(dir, name), name === 'index.html' ? body.replaceAll(' crossorigin', '') : body);
    const tab = async () => {
      const page = await chrome.page({ width: 360, height: 640, scale: 1, touch: false });
      await page.go(`file://${dir}/index.html?room=x`);
      must(await until(() => page.run(() => !!window.room)), 'file: no room');
      return page;
    };
    const [one, two] = [await tab(), await tab()];
    must(await until(() => one.run(() => room.players.length === 2)), 'file: two tabs do not meet');
    must(!errorsOf(one).length && !errorsOf(two).length, `file: ${[...one.errors, ...two.errors].join(' / ')}`);
    await one.close();
    await two.close();
    rmSync(dir, { recursive: true, force: true });
  }

  // ---- the example, as whoever finds it opens it, and then as it is in the app
  {
    const example = path.join(import.meta.dirname, '../examples/pirilampos');
    const all = folder(example);
    for (const { level, message, path: name } of await check(all)) must(level === 'hint', `example: ${name} ${message.en}`);
    const page = await chrome.page({ width: 360, height: 640, scale: 1, touch: false });
    await page.go(`file://${example}/index.html`);
    // Straight to the light, which is where the room says on every phone.
    const light = async () => {
      const room = await zwo.rooms.join();
      return ['x', 'y'].map((side) => 0.15 + 0.7 * room.random(`${side} of ${room.get('light', 0)}`));
    };
    const press = (page, [x, y]) =>
      page.cmd('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x: x * 360,
        y: y * 640,
        button: 'left',
        clickCount: 1,
        buttons: 1,
      });
    must(await until(() => page.run(() => !!document.getElementById('say').textContent)), 'example: says nothing');
    await press(page, await page.run(light));
    must(
      await until(() => page.run(() => /^1\./.test(document.getElementById('say').textContent))),
      'example: the light is there, and is not found',
    );
    must(!errorsOf(page).length, `example: ${page.errors.join(' / ')}`);
    await page.close();

    const at = await bench({ files: all, phones: 2 });
    const app = await chrome.page({ width: 760, height: 640, scale: 0, touch: false });
    await app.go(at.app);
    must(
      await until(() => app.run(() => app.phones.every((p) => p.said.some((m) => m.type === 'painted')))),
      'example: no picture',
    );
    await press(app, await app.within(0, light));
    must(
      await until(() => app.run(() => app.phones[1].state.get('light')?.value > 0)),
      'example: the other phone never hears that the light was found',
    );
    must(!errorsOf(app).length, `example, in the app: ${app.errors.join(' / ')}`);
    await app.close();
    at.close();
  }
} finally {
  await chrome.close();
}
if (wrong.length) {
  console.error(wrong.join('\n'));
  process.exit(1);
}
console.log('The SDK does its part in the app, in a web view, in the app of today, in tabs and from a file.');
