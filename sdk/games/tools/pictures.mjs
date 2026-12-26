/**
 * The icon and the cover of each template, and of the example, made by the game itself: it is played to a moment that is
 * always the same, and that moment is the picture. After one changes how it looks:
 *
 *   node tools/pictures.mjs            all of them
 *   node tools/pictures.mjs canvas     one
 *
 * The ones of engines take a game that was exported already: BUILD=/where/it/is node tools/pictures.mjs godot
 *
 * Packages that a template needs (phaser, three) are looked for in MODULES, or beside this file.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openChrome } from '../../../games/tools/chrome.mjs';
import { bench, folder } from '../tests/bench/bench.mjs';
import { make, put, TEMPLATES } from '../tests/bench/template.mjs';

const HIDE = 'p,main,button,[data-words]{display:none!important}';
/**
 * How to get to each picture. A play has `tick(frames)`, `finger(type, x, y)` in parts of the screen, and `page`. The
 * icon is a square cut out of one: `on` a screen of this size, with its middle `at` a point and so long a `side`.
 */
const PLAYS = {
  canvas: {
    seed: 209,
    async cover({ tick, finger }) {
      await tick(14);
      await finger('touchStart', 0.5, 0.8);
      await finger('touchEnd');
      await tick(12);
      await finger('touchStart', 0.5, 0.8);
      await tick(18);
    },
    async icon({ tick, finger }) {
      await tick(14);
      await finger('touchStart', 0.5, 0.8);
      await finger('touchEnd');
      await tick(12);
      await finger('touchStart', 0.5, 0.8);
      await tick(90);
    },
    square: { on: [400, 760], at: [184, 292], side: 246 },
  },
  phaser: {
    seed: 5,
    async cover({ page, tick }) {
      await tick(30);
      // Somebody who always gets to the ball, until many beads fall at once.
      await page.run((T) => {
        const s = game.scene.getScene('beads');
        s.go();
        for (let i = 0, aim = 0; i < 6000; i++) {
          window.tick(1);
          if (i % 45 === 0) aim = (Math.random() - 0.5) * 60;
          const ball = s.balls.getChildren().sort((a, b) => b.body.velocity.y - a.body.velocity.y)[0];
          s.bat.x = Math.max(46, Math.min(314, (ball?.x ?? 180) + aim));
          if (s.falling.countActive() >= T) return window.tick(9);
        }
      }, 7);
    },
    square: { on: [400, 760], at: [236, 178], side: 190 },
  },
  three: {
    seed: 12,
    async cover({ page, tick, finger }) {
      await tick(4);
      await finger('touchStart', 0.5, 0.8);
      await page.run((T) => {
        // Straight for the next gate, and there it stops.
        for (let i = 0; i < 4000; i++) {
          const gate = river.things.find((t) => t.kind === 'gate' && !t.met);
          if (gate) {
            river.wish = Math.max(-1, Math.min(1, (gate.x - river.x) * 0.5));
            if (river.down > 60 && gate.down - river.down < T) return;
          }
          river.things = river.things.filter(
            (t) => t.kind === 'gate' || t.down - river.down > 14 || Math.abs(t.x - river.x) > 2.4,
          );
          tick(1);
        }
      }, 5);
    },
    square: { on: [760, 760], at: [421, 476], side: 470 },
  },
  together: {
    // As whoever watches sees it. The others are told where to be by the app, which is this page.
    watch: true,
    async cover({ page, sleep }) {
      const at = [
        ['Kiluanji', 160, 206],
        ['Yara', 226, 176],
        ['Bento', 104, 112],
        ['Lweji', 250, 262],
        ['Zola', 104, 268],
        ['Nzinga', 178, 352],
      ];
      await page.run((at) => {
        const [phone] = app.phones;
        const now = phone.here().clock;
        const people = at.map(([name], i) => ({ id: `q${i}`, name, seat: i }));
        const tell = (moved) =>
          phone.say({
            room: [
              ...people.map((p) => ['in', p]),
              ['host', 'q0'],
              ['set', 'round', { n: 4, lit: now - 5200, out: [] }, 'q0'],
              ['set', 'hot', { id: 'q0', since: 0 }, 'q0'],
              ...people.map((p, i) => ['mine', p.id, 'at', [at[i][1] - moved, at[i][2]]]),
            ],
          });
        tell(1);
        setTimeout(tell, 120, 0);
      }, at);
      await sleep(900);
    },
    square: { on: [1600, 3040], at: [812, 1408], side: 306 },
  },
  turns: {
    watch: true,
    async cover({ page, sleep }) {
      await page.run(() => {
        const [phone] = app.phones;
        const before = {
          pits: [5, 0, 6, 1, 7, 2, 1, 2, 5, 1, 4, 3],
          taken: [6, 5],
          side: 0,
          from: 9,
          turn: 18,
          quiet: 0,
          over: false,
        };
        // Seven seeds sown from the fifth pit: some have landed, and some are on their way.
        const after = {
          pits: [5, 0, 6, 1, 0, 3, 2, 3, 6, 2, 5, 4],
          taken: [6, 5],
          side: 1,
          from: 4,
          turn: 19,
          quiet: 1,
          over: false,
        };
        const people = ['Nzinga', 'Kiluanji'].map((name, seat) => ({ id: `q${seat}`, name, seat }));
        phone.say({
          room: [
            ...people.map((p) => ['in', p]),
            ['host', 'q0'],
            ['set', 'board', before, 'q0'],
            ['set', 'turn', { id: 'q0', seat: 0, count: 18 }, 'q0'],
          ],
        });
        setTimeout(() => phone.say({ room: [['set', 'board', after, 'q0']] }), 400);
      });
      await sleep(1000);
    },
    square: { on: [900, 1710], at: [398, 750], side: 392 },
  },
  godot: {
    built: true,
    async cover({ press, release, sleep }) {
      await press();
      await sleep(900);
      await release();
      await sleep(450);
      await press();
      await sleep(620);
    },
    // What is above it are the words of the game, which are not taken along.
    above: 130,
    square: { on: [390, 700], at: [118, 398], side: 176 },
  },
  pirilampos: {
    in: path.join(import.meta.dirname, '../examples/pirilampos'),
    watch: true,
    async cover({ page, sleep }) {
      const at = [
        [0.3, 0.34],
        [0.62, 0.46],
        [0.36, 0.63],
        [0.72, 0.72],
        [0.24, 0.8],
      ];
      await page.run((at) => {
        const [phone] = app.phones;
        phone.say({
          room: [
            ...at.map((_, i) => ['in', { id: `q${i}`, name: '', seat: i }]),
            ['set', 'light', 3, 'q0'],
            ...at.map((where, i) => ['mine', `q${i}`, 'at', where]),
          ],
        });
      }, at);
      await sleep(900);
    },
    square: { on: [390, 845], at: [150, 262], side: 180 },
  },
};

/** Runs before the game does: a clock that only goes when it is told to, and chance that is always the same. */
const still = (seed) => {
  let clock = 1000;
  let waiting = [];
  window.performance.now = () => clock;
  window.requestAnimationFrame = (f) => waiting.push(f);
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  window.tick = (n) => {
    for (; n > 0; n--) {
      clock += 1000 / 60;
      const now = waiting;
      waiting = [];
      now.forEach((f) => f(clock));
    }
  };
};
/** A picture of a page as another one, smaller and of another kind. */
const as = (page, png, { x = 0, y = 0, w, h, to, type }) =>
  page.run(
    async (data, x, y, w, h, [W, H], type) => {
      const it = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))]));
      const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
      const pen = c.getContext('2d');
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(it, x * it.width, y * it.height, w * it.width, h * it.height, 0, 0, W, H);
      return c.toDataURL(type, 0.86).split(',')[1];
    },
    png.toString('base64'),
    x,
    y,
    w,
    h,
    to,
    type,
  );

const only = process.argv.slice(2);
const chrome = await openChrome(['--site-per-process', '--force-device-scale-factor=2']);
const dir = mkdtempSync(path.join(tmpdir(), 'zwo-pictures-'));
try {
  for (const [name, { in: whole, built, seed, watch, cover, icon = cover, square, above = 0 }] of Object.entries(PLAYS)) {
    if (only.length ? !only.includes(name) : built) continue;
    const modules = process.env.MODULES ? [process.env.MODULES] : [];
    const files = built
      ? folder(process.env.BUILD)
      : whole
        ? folder(whole)
        : await put(make(name, path.join(dir, name)), { minify: false, modules });
    // What the game keeps to itself is needed here, to play it well.
    if (files['main.js'])
      files['main.js'] = files['main.js']
        .toString()
        .replace(/\b(var game|river) = new (?!Map)/g, (all, name) => `${name} = window.${name.replace('var ', '')} = new `);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const shot = async (play, width, height) => {
      const at = await bench({ files, phones: [{ width, height, watch }], hello: { insets: [0, 0, 0, 0] } });
      const page = await chrome.page({ width, height, scale: 0 });
      page.at = at;
      if (watch) {
        await page.go(at.app);
        while (!(await page.run(() => app.phones[0].in))) await sleep(50);
        await play({ page, sleep });
        await page.within(
          0,
          (css) => void document.head.append(Object.assign(document.createElement('style'), { textContent: css })),
          HIDE,
        );
        await sleep(200);
        return { page, png: await page.shot() };
      }
      if (built) {
        await page.go(at.app);
        while (!(await page.run(() => app.phones[0].said.some((m) => m.type === 'painted')))) await sleep(50);
        await sleep(400);
        const mouse = (type) => () =>
          page.cmd('Input.dispatchMouseEvent', { type, x: width / 2, y: height * 0.7, button: 'left', clickCount: 1 });
        await play({ press: mouse('mousePressed'), release: mouse('mouseReleased'), page, sleep });
        return { page, png: await page.shot() };
      }
      await page.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `(${still})(${seed})` });
      await page.go(`${at.plain}?theme=light&color=5B3DF5&lang=pt`);
      await sleep(400);
      const tick = (n) => page.run((n) => void window.tick(n), n);
      const finger = async (type, x = 0, y = 0) =>
        page.cmd('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x * width, y: y * height }] });
      await play({ page, tick, finger, sleep });
      await page.run(
        (css) => void document.head.append(Object.assign(document.createElement('style'), { textContent: css })),
        HIDE,
      );
      await tick(1);
      await sleep(300);
      if (page.errors.length) console.error(name, page.errors);
      return { page, png: await page.shot() };
    };
    const to = whole ?? path.join(TEMPLATES, name, name === 'godot' || name === 'unity' ? 'zwo' : 'public');
    const tall = await shot(cover, 390, 845 + above);
    const from = above / (845 + above);
    writeFileSync(
      path.join(to, 'cover.webp'),
      Buffer.from(await as(tall.page, tall.png, { y: from, w: 1, h: 1 - from, to: [720, 1560], type: 'image/webp' }), 'base64'),
    );
    tall.page.at.close();
    await tall.page.close();
    const [w, h] = square.on;
    const small = await shot(icon, w, h);
    const part = {
      x: (square.at[0] - square.side / 2) / w,
      y: (square.at[1] - square.side / 2) / h,
      w: square.side / w,
      h: square.side / h,
    };
    writeFileSync(
      path.join(to, 'icon.webp'),
      Buffer.from(await as(small.page, small.png, { ...part, to: [512, 512], type: 'image/webp' }), 'base64'),
    );
    // To see where to cut it.
    if (process.env.WHOLE) writeFileSync(path.join(process.env.WHOLE, `${name}-whole.png`), small.png);
    small.page.at.close();
    await small.page.close();
    console.log(name);
  }
} finally {
  await chrome.close();
  rmSync(dir, { recursive: true, force: true });
}
