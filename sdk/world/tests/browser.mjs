/**
 * The kit in a real browser, where a game lives: two phones in the closed frame of the app, with the rules of the server and the
 * room of the app between them (sdk/games/tests/bench). What only a page can prove is proved here: hands, keys, words, files,
 * sound, a graphics card that is lost, a phone that turns, and that nothing is left when a world is closed.
 *
 *   node tests/browser.mjs                                   the Chrome of this computer
 *   CHROME=/path/to/chromium-83 node tests/browser.mjs       the one that Android 11 came with
 *   PICTURES=/some/folder node tests/browser.mjs             keeps what was seen
 *   SLOW=300 node tests/browser.mjs                          each picture takes so many ms more, as on a computer that is slow
 */
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { openChrome } from '../../../games/tools/chrome.mjs';
import { bench } from '../../games/tests/bench/bench.mjs';
import { OLDEST } from '../build.mjs';
import { glb, wav } from './glb.mjs';

const here = import.meta.dirname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wrong = [];
const must = (yes, what) => (yes ? console.log(`ok  ${what}`) : (console.log(`NOT ${what}`), wrong.push(what)));
/** Waits for something to be so, for as long as a computer with no graphics card may need. Nothing here waits for a time to go by. */
const until = async (ask, ms = 90000) => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(60)) if (await ask().catch(() => false)) return true;
  return false;
};
const pictures = process.env.PICTURES;
if (pictures) mkdirSync(pictures, { recursive: true });

const { outputFiles } = await build({
  entryPoints: { game: path.join(here, 'browser/game.ts') },
  bundle: true,
  minify: true,
  keepNames: false,
  format: 'esm',
  supported: { 'top-level-await': true },
  banner: { js: '"use strict";(async()=>{' },
  footer: { js: '})();' },
  target: OLDEST,
  external: ['./alone.js'],
  write: false,
  outdir: here,
  absWorkingDir: path.join(here, '..'),
  logLevel: 'error',
});
const files = {
  'index.html': '<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>x</title><body><script src="game.js" crossorigin></script>',
  'game.js': outputFiles[0].text,
  'torre.glb': await glb({ plays: 'gira' }),
  'caixa.glb': await glb({ small: true }),
  'nota.wav': wav(1.2),
  'zwo-game.json': JSON.stringify({ permissions: ['profile.basic', 'rooms'], players: { max: 8 } }),
};

const chrome = await openChrome(['--site-per-process', '--autoplay-policy=user-gesture-required']);
/** As they made themselves: long braids and glasses, and an afro with a straw hat. */
const LOOKS = ['1.s2h7k0f3t8b0o4w5n10.D9553F.F1E7D2', '1.s0h3k0f1t1b2o1w3n7.0587AC.F6D56B'];
const at = await bench({ files, phones: [{ width: 390, height: 720, look: LOOKS[0] }, { width: 390, height: 720, look: LOOKS[1], hello: { theme: { dark: true, main: '#FF7A59' }, letters: 1.6 } }] });
try {
  const page = await chrome.page({ width: 800, height: 740, scale: 1, touch: true });
  const said = [];
  page.on('Runtime.consoleAPICalled', (m) => said.push(m.args.map((a) => a.value ?? '').join(' ')));
  await page.go(at.app);
  const on = (i, f, ...given) => page.within(i, f, ...given);
  must(await until(async () => (await on(0, () => window.world?.begun && world.people.length)) === 2 && (await on(1, () => window.world?.begun && world.people.length)) === 2, 120000), 'both open in the closed frame, and see each other');
  if (page.errors.length) console.log(page.errors.join('\n'));
  const slow = Number(process.env.SLOW);
  if (slow)
    for (const i of [0, 1])
      await on(i, (ms) => {
        const next = requestAnimationFrame;
        window.requestAnimationFrame = (draw) =>
          next((t) => {
            for (const end = performance.now() + ms; performance.now() < end; );
            draw(t);
          });
      }, slow);
  // Of all that the page is not allowed to do, nothing was asked for.
  must(!page.errors.some((e) => /Content Security|Refused|violates/i.test(e)), 'nothing was asked for that the closed page refuses');
  const shot = async (name) => pictures && writeFileSync(path.join(pictures, `${name}.png`), await page.shot());

  // ---- models, with their picture and their animation
  const models = await on(0, () => {
    const found = [];
    world.scene.traverse((o) => o.material?.map?.image?.width === 8 && found.push([o.material.map.image.width, o.getWorldQuaternion(o.quaternion.clone()).y]));
    return found;
  });
  must(models.length === 2, `two models are there with their pictures (${JSON.stringify(models)})`);
  must(
    await until(async () => {
      const later = await on(0, () => {
        const found = [];
        world.scene.traverse((o) => o.material?.map?.image?.width === 8 && found.push(o.getWorldQuaternion(o.quaternion.clone()).y));
        return found;
      });
      return later.some((y, i) => Math.abs(y - models[i][1]) > 0.01);
    }),
    'the one with an animation moves',
  );

  // ---- hands
  const touch = (type, points) => page.cmd('Input.dispatchTouchEvent', { type, touchPoints: points.map(([id, x, y]) => ({ id, x, y })) });
  const box = await on(0, () => {
    const all = {};
    for (const [name, css] of [['jump', '.zw-jump'], ['fan', '.zw-fan']]) {
      const r = document.querySelector(css).getBoundingClientRect();
      all[name] = [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height];
    }
    return all;
  });
  await touch('touchStart', [[1, 90, 560]]);
  await touch('touchMove', [[1, 90, 500]]);
  must(await until(() => on(0, () => world.me.state === 'run')), 'a thumb on the left makes them run');
  const way = await on(0, () => world.me.at);
  await touch('touchStart', [[1, 90, 500], [2, box.jump[0], box.jump[1]]]);
  must(await until(() => on(0, () => world.me.state === 'jump' || world.me.at[1] > 0.5)), 'the other thumb makes them jump, while they run');
  await touch('touchEnd', [[1, 90, 500]]);
  must(await until(async () => (await on(0, () => world.me.at))[2] < way[2] - 0.5), 'away from the camera is forward');
  await touch('touchEnd', []);
  must(await until(() => on(0, () => world.me.state === 'stand')), 'with the thumb up they stop');
  await on(0, () => world.me.put([0, 0, -5]));
  must(await until(() => on(0, () => told.some(([what]) => what === 'take'))), 'a coin is taken');
  must(await until(() => on(1, () => world.people.find((p) => !p.isMe).get('moedas') === 1)), 'the other phone knows of the coin');
  must(box.jump[2] >= 48 && box.fan[2] >= 44, `buttons are big enough for a thumb (${box.jump[2]}, ${box.fan[2]})`);
  const look = await on(0, () => world.camera3.position.toArray());
  await touch('touchStart', [[3, 300, 300]]);
  for (const x of [270, 230, 190]) await touch('touchMove', [[3, x, 300]]);
  await touch('touchEnd', []);
  must(
    await until(async () => {
      const looked = await on(0, () => world.camera3.position.toArray());
      return Math.hypot(looked[0] - look[0], looked[2] - look[2]) > 0.8;
    }),
    'a finger on the right turns the camera',
  );

  // ---- the button beside the thumb, the fan, and what a reader of the screen is told
  await on(0, () => world.me.put([-2, 0, 0]));
  must(await until(() => on(0, () => document.querySelector('.zw-act')?.textContent === 'Sentar')), 'beside a bench there is a button that says "Sentar"');
  await on(0, () => document.querySelector('.zw-act').click());
  must(await until(() => on(0, () => world.me.state === 'sit')), 'pressed as a reader of the screen presses, they sit');
  must(await until(() => on(1, () => world.people.find((p) => !p.isMe).state === 'sit')), 'and are seen to sit');
  await shot('sits');
  await on(0, () => world.pressAct?.() ?? document.querySelector('.zw-act')?.click());
  await on(0, () => {
    world.phrases(['Vamos', 'Espera por mim']);
    document.querySelector('.zw-fan').click();
  });
  const leaves = await on(0, () => [...document.querySelectorAll('.zw-leaf,.zw-says button')].map((b) => [b.getAttribute('aria-label') ?? b.textContent, ...Object.values(b.getBoundingClientRect().toJSON())]));
  must(leaves.length === 14 && new Set(leaves.map(([name]) => name)).size === 14 && leaves.every(([name, x, y, w, h]) => name && x >= 0 && y >= 0 && x + w <= 390 && y + h <= 720), `the fan has eight moves and six phrases, all with a name and all on the screen (${leaves.length})`);
  await sleep(500);
  await shot('fan');
  await on(0, () => [...document.querySelectorAll('.zw-says button')].find((b) => b.textContent === 'Vamos').click());
  must(await until(() => on(1, () => [...document.querySelectorAll('.zw-talk')].some((t) => t.textContent === 'Vamos'))), 'a phrase is read over their head on the other phone');

  // ---- keys and a controller
  // Held until it is seen, however long a picture takes.
  const RUNS = async (down, up) => {
    const seen = async (what) => {
      for (const end = performance.now() + 60000; performance.now() < end; await new Promise((r) => setTimeout(r, 30))) if (what()) return true;
      return false;
    };
    world.me.put([0, 0, 4]);
    await seen(() => world.me.state === 'stand' && world.me.at[2] === 4);
    const from = world.me.at;
    down('run');
    const runs = await seen(() => world.me.state === 'run');
    const goes = await seen(() => Math.hypot(world.me.at[0] - from[0], world.me.at[2] - from[2]) > 2);
    down('jump');
    const jumps = await seen(() => world.me.at[1] > 0.6);
    up();
    return { runs, goes, jumps, stops: await seen(() => world.me.state === 'stand') };
  };
  const all = (it) => Object.values(it).every(Boolean);
  const keyed = await on(0, `() => (${RUNS})(
    (what) => dispatchEvent(new KeyboardEvent('keydown', { code: what === 'run' ? 'KeyW' : 'Space' })),
    () => ['KeyW', 'Space'].forEach((code) => dispatchEvent(new KeyboardEvent('keyup', { code }))),
  )`);
  must(all(keyed), `keys run, jump and stop (${JSON.stringify(keyed)})`);
  const padded = await on(0, `() => {
    const was = navigator.getGamepads;
    const it = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
    navigator.getGamepads = () => [it];
    return (${RUNS})(
      (what) => (what === 'run' ? (it.axes[1] = -1) : (it.buttons[0].pressed = true)),
      () => { it.axes[1] = 0; it.buttons[0].pressed = false; },
    ).finally(() => (navigator.getGamepads = was));
  }`);
  must(all(padded), `a controller runs, jumps and stops (${JSON.stringify(padded)})`);

  // ---- words
  const words = await on(1, async () => {
    world.points('Estrelas', { icon: 'star', of: 5 });
    world.me.set('Estrelas', 3);
    world.clock(12);
    world.message('A maré está a subir e a ponte fecha daqui a pouco');
    world.places('moedas');
    const live = document.querySelector('.zw [aria-live]');
    // What a value is now is written in the next step of the world.
    for (const end = performance.now() + 60000; performance.now() < end && !/3/.test(document.querySelector('.zw').innerText); ) await new Promise((r) => setTimeout(r, 60));
    await new Promise((r) => setTimeout(r, 400));
    const out = [...document.querySelectorAll('.zw *')].filter((e) => {
      if (e.children.length || !e.textContent.trim() || e.closest('.zw-tag') || e.closest('svg')) return false;
      const r = e.getBoundingClientRect();
      return r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1);
    });
    return { live: live?.getAttribute('aria-live'), out: out.map((e) => e.textContent), text: document.querySelector('.zw').innerText };
  });
  must(words.live && !words.out.length && /3/.test(words.text) && /maré/.test(words.text), `words with letters 1.6 all stay on the screen, and are read aloud (${JSON.stringify(words)})`);
  await shot('words');

  // What there is to do can be read while it counts, also with large letters.
  const over = await on(1, async () => {
    world.message('Ganha a equipa com mais moedas', { to: world.me, seconds: 4 });
    void world.count(1);
    for (let i = 0; i < 40 && !document.querySelector('.zw-three'); i++) await new Promise((r) => setTimeout(r, 50));
    const [three, news] = ['.zw-three', '.zw-news'].map((q) => document.querySelector(q));
    // Where it stands: it comes in larger than it is.
    return three && news ? Math.round(news.getBoundingClientRect().bottom - three.offsetTop) + 0 : 'nothing';
  });
  must(typeof over === 'number' && over <= 1, `the count is under the words, and not over them (${over})`);

  // An arrow that says something else says it where it was.
  const arrow = () => on(0, () => [...document.querySelectorAll('.zw-arrow')].map((e) => e.textContent.trim()).join());
  for (const words of ['Farol', 'Porto']) {
    await on(0, (words) => world.arrow([0, 0, 900], words), words);
    must(await until(async () => (await arrow()) === words), `an arrow says "${words}" (${await arrow()})`);
  }
  await on(0, () => world.arrow(null));

  // A phone that draws with fewer points gets a canvas of another size, and that one is empty until it is drawn on.
  const empty = await on(0, async () => {
    const canvas = document.querySelector('canvas');
    const gl = canvas.getContext('webgl2');
    const { set } = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
    let [seen, resized, drawn] = [0, 0, 0];
    const draws = ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced'].map((name) => [name, gl[name]]);
    for (const [name, f] of draws) gl[name] = (...all) => ((drawn = 1), f.apply(gl, all));
    Object.defineProperty(canvas, 'width', { configurable: true, get: () => canvas.getAttribute('width') | 0, set(w) {
      resized++;
      drawn = 0;
      set.call(this, w);
      queueMicrotask(() => drawn || seen++);
    } });
    const quality = world.face.quality;
    const frame = quality.frame.bind(quality);
    let n = 0;
    quality.frame = (ms) => (++n > 3 ? frame(ms) : ((quality.sharp *= 0.9), true));
    for (let i = 0; i < 90 && resized < 3; i++) await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    quality.frame = frame;
    delete canvas.width;
    for (const [name, f] of draws) gl[name] = f;
    return [resized, seen];
  });
  must(empty[0] >= 3 && !empty[1], `a canvas of another size is never seen empty (${empty})`);

  // ---- each one as they made themselves
  const faces = () => on(1, () => [...document.querySelectorAll('.zw-list img')].map((i) => [i.naturalWidth, i.src.slice(0, 15)]));
  must(await until(async () => (await faces()).length === 2 && (await faces()).every(([w]) => w === 96)), `their faces are beside their names (${JSON.stringify(await faces())})`);
  const hair = (i) => on(i, () => world.people.map((p) => [p.isMe, p.look.hair, p.look.wear, p.look.glasses ?? 0]).sort());
  must(JSON.stringify([await hair(0), await hair(1)]) === JSON.stringify([[[false, 3, 3, 0], [true, 7, 0, 1]], [[false, 7, 0, 1], [true, 3, 3, 0]]]), `and both see the character that each one made (${JSON.stringify([await hair(0), await hair(1)])})`);
  await shot('faces');
  // Whose face it is, and not only that there is one: the picture beside a name is the one that this person has on their own phone.
  const faceOf = (i, mine) => on(i, (mine) => document.querySelector(mine ? '.zw-list .me img' : '.zw-list li:not(.me) img')?.src ?? '', mine);
  const same = async (whose, seenBy) => {
    const own = await faceOf(whose, true);
    return !!own && own === (await faceOf(seenBy, false));
  };
  must(await until(async () => (await same(0, 1)) && (await same(1, 0))), 'and it is the face that each one has on their own phone');
  const old = await faceOf(1, false);
  await page.run((look) => {
    app.phones[0].person.look = look;
    app.say(0, { say: 'look', look });
  }, LOOKS[0].replace('h7', 'h10'));
  must(await until(async () => (await hair(1)).some(([me, h]) => !me && h === 10)), 'made anew over the game, they are the new one for the other too');
  must(await until(async () => (await faceOf(1, false)) !== old && (await same(0, 1))), 'and so is the face beside their name');

  // ---- sound
  const heard = await on(0, async () => {
    // A touch was there already, so that the page may sound.
    const it = world.sound('nota.wav', { loud: 0.4 });
    world.music('nota.wav');
    world.sound('coin');
    await new Promise((r) => setTimeout(r, 600));
    it.stop();
    world.music(null);
    return typeof it.stop;
  });
  must(heard === 'function' && !said.some((s) => /cannot be played/.test(s)), `sounds, a file and music play (${said.filter((s) => /world\]/.test(s)).join(' | ')})`);

  // ---- pause, a theme, a phone that turns
  const paused = await (async () => {
    await page.run(() => app.say(0, { say: 'pause' }));
    await until(() => on(0, () => zwo.paused));
    const calls = () => on(0, () => world.renderer.info.render.frame);
    // One picture may be halfway. After that one there is no other, for a second and a half.
    let [a, b] = [await calls(), -1];
    for (let tries = 0; tries < 3 && a !== b; tries++) {
      a = await calls();
      await sleep(1500);
      b = await calls();
    }
    await page.run(() => app.say(0, { say: 'resume' }));
    await until(async () => (await calls()) > b);
    return [a, b, await calls()];
  })();
  must(paused[0] === paused[1] && paused[2] > paused[1], `nothing is drawn while the app is away (${paused})`);
  // Whoever is out watches the others: there is nothing for their thumbs, and they read when they play.
  // A third one plays too: with two, one of them out is the end of the round, and there is nothing to wait for.
  const third = () => void (window.third = world.bot({ id: 'zita', name: 'Zita', at: [6, 0, 6], plays: true }));
  await on(0, third);
  await on(1, third);
  await on(0, () => void world.rounds({ least: 1, count: 0, rest: null }));
  const watching = await on(1, async () => {
    const round = world.rounds({ least: 1, count: 0, rest: null });
    for (let i = 0; i < 600 && round.state !== 'playing'; i++) await new Promise((r) => setTimeout(r, 50));
    world.me.out();
    for (let i = 0; i < 600 && !/ronda/.test(document.querySelector('.zw-out')?.innerText ?? ''); i++) await new Promise((r) => setTimeout(r, 50));
    const seen = (q) => document.querySelector(q)?.getClientRects().length ?? 0;
    const out = [document.querySelector('.zw-out')?.innerText.replace(/\s+/g, ' ').trim(), seen('.zw-stick'), seen('.zw-jump')];
    world.me.back();
    for (let i = 0; i < 600 && document.querySelector('.zw-out'); i++) await new Promise((r) => setTimeout(r, 50));
    return [...out, seen('.zw-jump')];
  });
  for (const n of [0, 1]) await on(n, () => window.third.leave());
  must(/^A ver \S+ Entra na próxima ronda$/.test(watching[0]) && !watching[1] && !watching[2] && watching[3], `who watches reads when they play, with no stick and no jump (${watching})`);

  await page.run(() => app.say(0, { say: 'theme', hello: { theme: { dark: true, main: '#2E9E6B' }, insets: [48, 0, 0, 0] } }));
  must(await until(() => on(0, () => getComputedStyle(document.querySelector('.zw-jump')).backgroundColor === 'rgb(46, 158, 107)' || document.querySelector('.zw').style.getPropertyValue('--zw-glass').endsWith('0.76)'))), 'another theme changes the buttons without opening again');
  await page.run(() => {
    const { frame } = app.phones[0];
    frame.style.width = '720px';
    frame.style.height = '390px';
    frame.parentElement.style.width = '720px';
  });
  must(await until(() => on(0, () => Math.abs(world.camera3.aspect - 720 / 390) < 0.01 && document.querySelector('.zw-jump').getBoundingClientRect().bottom <= 390)), 'a phone that turns has the picture and the buttons in their place');
  await sleep(600);
  await shot('landscape');
  await page.run(() => {
    const { frame } = app.phones[0];
    frame.style.width = '390px';
    frame.style.height = '720px';
    frame.parentElement.style.width = '390px';
  });

  // ---- the phone stands, and whoever plays wants to hold it sideways
  await until(() => on(0, () => Math.abs(world.camera3.aspect - 390 / 720) < 0.01));
  const press = async (what) => {
    const [x, y] = await on(0, (what) => { const b = document.querySelector(what).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, what);
    await touch('touchStart', [[7, x, y]]);
    await touch('touchEnd', []);
  };
  await press('.zw-turn');
  must(await until(() => on(0, () => Math.abs(world.camera3.aspect - 720 / 390) < 0.01 && document.body.style.transform.includes('rotate(90deg)'))), 'the picture lies down when it is asked to');
  // Lying down, the left of whoever plays is the top of the phone, and up is to its right.
  const [ahead, before] = await on(0, () => { const e = world.camera3.matrixWorld.elements; return [[-e[8], -e[10]], [...world.me.at]]; });
  await touch('touchStart', [[8, 110, 160]]);
  await touch('touchMove', [[8, 175, 160]]);
  const walked = await until(() => on(0, (a, was) => (world.me.at[0] - was[0]) * a[0] + (world.me.at[2] - was[2]) * a[1] > 0.8, ahead, before), 30000);
  await touch('touchEnd', []);
  must(walked, 'and the thumb goes where it seems to go');
  await shot('lying');
  must(await until(() => on(0, () => zwo.storage.get('zw.lies', false) === true)), 'the phone remembers it');
  await press('.zw-turn');
  must(await until(() => on(0, () => Math.abs(world.camera3.aspect - 390 / 720) < 0.01 && !document.body.style.transform)), 'and it stands up again');
  await sleep(500);

  // ---- a graphics card that is lost, and comes back
  const colours = () =>
    on(0, () => {
      const gl = world.renderer.getContext();
      world.renderer.render(world.scene, world.camera3);
      const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      const all = [];
      const one = new Uint8Array(4);
      for (let y = 1; y < 8; y++)
        for (let x = 1; x < 6; x++) {
          gl.readPixels((w * x) / 6, (h * y) / 8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
          all.push(one[0], one[1], one[2]);
        }
      return all;
    });
  // Leaves, water and clouds move meanwhile, on a slow machine more from one picture to the next: it is compared with a few.
  const few = [];
  for (let i = 0; i < 6; i++) {
    few.push(await colours());
    await sleep(400);
  }
  const apart = (a, b) => a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0) / a.length;
  await on(0, () => {
    window.card = world.renderer.getContext().getExtension('WEBGL_lose_context');
    card.loseContext();
  });
  await until(() => on(0, () => world.renderer.getContext().isContextLost()));
  await on(0, () => card.restoreContext());
  let after = few[0];
  let off = 255;
  await until(async () => {
    after = await colours();
    off = Math.min(...few.map((p) => apart(p, after)));
    return off < 18 && new Set(after).size > 10;
  });
  must(off < 18 && new Set(after).size > 10, `after the graphics card is lost the picture is the same again (${off.toFixed(1)} of 255 apart)`);
  await shot('after-loss');

  // ---- the network falls, and one leaves
  await page.run(() => app.fall(1, 900));
  await on(0, () => world.set('ponte', 2));
  must(await until(() => on(1, () => world.get('ponte') === 2)), 'after a fall what was missed is there');

  // ---- alone, the world waits for whoever answers a message
  await on(0, () => world.room?.leave());
  await until(() => on(0, () => !world.room));
  const time = () => on(0, () => world.time);
  const before6 = await time();
  await until(async () => (await time()) > before6 + 0.3);
  await page.run(() => app.say(0, { say: 'pause' }));
  await until(() => on(0, () => zwo.paused));
  const stood = await time();
  await sleep(4000);
  await page.run(() => app.say(0, { say: 'resume' }));
  await until(async () => (await time()) > stood);
  const went = (await time()) - stood;
  must(went > 0 && went < 3, `alone, four seconds away are none in the world (${went.toFixed(2)} s)`);

  // ---- closing
  const closed = await on(0, async () => {
    const { renderer } = world;
    world.close();
    await new Promise((r) => setTimeout(r, 300));
    const frame = renderer.info.render.frame;
    await new Promise((r) => setTimeout(r, 400));
    return { ...renderer.info.memory, still: renderer.info.render.frame === frame, left: document.querySelectorAll('.zw').length };
  });
  must(closed.still && !closed.left && closed.geometries === 0 && closed.textures === 0, `closed, it stops and leaves nothing (${JSON.stringify(closed)})`);
  must(await until(() => on(1, () => world.people.length === 1)), 'and the other phone sees them leave');
  const again = await on(0, async () => {
    const other = await begin();
    for (const end = performance.now() + 60000; performance.now() < end && !(other.begun && other.renderer.info.render.calls > 3); ) await new Promise((r) => setTimeout(r, 60));
    return [other.begun, other.renderer.info.render.calls, document.querySelectorAll('.zw').length, document.querySelectorAll('canvas').length];
  });
  must(again[0] && again[1] > 3 && again[2] === 1 && again[3] === 1, `another world opens on the same page (${again})`);
  const bad = page.errors.filter((e) => !e.includes("invalid source: ''wasm-unsafe-eval''"));
  must(!bad.length, `nothing broke on the way${bad.length ? `: ${bad.join('\n')}` : ''}`);
} finally {
  at.close();
  await chrome.close();
}
if (wrong.length) {
  console.error(`\n${wrong.length} not as they should be.`);
  process.exit(1);
}
