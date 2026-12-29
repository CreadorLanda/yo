/**
 * Stands in for the app on a phone and opens each game as it is published, to
 * see that it keeps its side of the line (sdk/games):
 *
 *   - it says `painted` when its first picture can be seen, not before: the app
 *     takes the cover away on that word;
 *   - on a phone too slow for it, it draws with fewer points and never shows an empty frame;
 *   - a finger that the phone takes away has not let go of anything;
 *   - its sound begins with the first stroke of a finger, and stops with a pause;
 *   - it is still heard while it waits, paused, for somebody to touch it;
 *   - it draws again after the phone takes its graphics away and gives them back;
 *   - with no graphics at all it says so, and does not leave the app waiting.
 *
 * Each game is held to it twice: by an app from before there were rooms, and by one that says what it knows (`caps`).
 *
 *   node tests/line.mjs [game]
 */
import { createServer } from 'node:http';
import { GAMES, pack } from '../build.mjs';
import { openChrome } from '../tools/chrome.mjs';
import { guarded, headers } from '../tools/closed.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { js: 'text/javascript', html: 'text/html; charset=utf-8', json: 'application/json', webp: 'image/webp' };
/** What a finger does first in each game: it pulls the line of the kite, it draws a shot, it goes ahead, and it touches the button that begins the race. */
const line = (from, to) => Array.from({ length: 9 }, (_, i) => ({ x: 180, y: from + ((to - from) * i) / 8 }));
const STROKE = { papagaio: line(400, 530), trumuno: line(500, 270), kalandula: line(560, 500).map((p) => ({ ...p, x: 90 })), tombo: line(560, 500).map((p) => ({ ...p, x: 90 })), leba: line(222, 216).map((p) => ({ ...p, x: 109 })) };
/** These wait for a touch after a pause. A world with friends in it does not wait: its river rises for them all. */
const WAITS = new Set(['papagaio', 'trumuno', 'leba']);
const HELLO = { theme: { dark: false, main: '#5B3DF5' }, insets: [48, 0, 0, 0], name: 'Nzinga', lang: 'pt', calm: false, store: {} };
const APPS = {
  'before rooms': { ...HELLO, share: true },
  'with rooms': { ...HELLO, letters: 1, caps: ['player', 'share', 'invite', 'score', 'scores', 'join', 'leave'] },
};

/** Runs in the page before the game does: the web view of a slow phone, and a count of what reaches the screen. */
const standIn = (hello, blind) => {
  let drawn = false,
    seen = false,
    emptied = false,
    clock = 0;
  const says = [];
  Object.assign(window, {
    says,
    smaller: 0,
    empty: 0,
    count: (type) => says.filter((m) => m.type === type).length,
    ReactNativeWebView: {
      postMessage(raw) {
        const m = JSON.parse(raw);
        says.push({ ...m, seen });
        if (m.zwo === 'here') window.zwoHear({ zwo: 'hello', hello });
        // The app says at once who is playing. With whom is a question to the person, and here they are still thinking.
        if (m.what === 'player') setTimeout(() => window.zwoHear({ id: m.id, value: { id: 'nzinga', name: hello.name } }));
      },
    },
  });
  // A browser lets a page sound from when the finger goes up, so that is when it has to be asked.
  window.askedOn = [];
  window.AudioContext = class extends AudioContext {
    constructor(...given) {
      super(...given);
      window.audio = this;
      window.askedOn.push(window.event?.type);
    }
    resume() {
      window.askedOn.push(window.event?.type);
      return super.resume();
    }
  };
  // However fast this computer is, the game believes that a frame takes 25 ms. On one that takes longer it hears the truth:
  // a machine with no graphics card draws one a second, and a game told otherwise would wait minutes to find out.
  const next = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => next(() => f((clock = Math.max(clock + 25, performance.now()))));
  // A canvas is emptied when its size is set. If nothing is drawn before the turn ends, that is what is seen.
  const { get, set } = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
  Object.defineProperty(HTMLCanvasElement.prototype, 'width', {
    get,
    set(w) {
      if (seen && this.isConnected) {
        if (w < this.width) window.smaller++;
        emptied = true;
        queueMicrotask(() => {
          if (emptied) window.empty++;
          emptied = false;
        });
      }
      set.call(this, w);
    },
  });
  if (blind) HTMLCanvasElement.prototype.getContext = () => null;
  for (const { prototype: gl } of [WebGLRenderingContext, WebGL2RenderingContext]) {
    {
      // A good phone that has become slow. One that is weak begins with the least there is, and has nothing to give up.
      const says = gl.getParameter;
      gl.getParameter = function (what) {
        return what === 0x9246 ? 'Adreno (TM) 640' : says.call(this, what);
      };
    }
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const draw = gl[name];
      if (!draw) continue;
      gl[name] = function (...given) {
        draw.apply(this, given);
        if (this.getParameter(this.FRAMEBUFFER_BINDING)) return;
        emptied = false;
        if (drawn) return;
        drawn = true;
        requestAnimationFrame(() => (seen = true));
      };
    }
  }
};
/** How many colours there are in a picture of the page. A place with nothing drawn has a handful. */
const colours = async (page) =>
  page.run(
    async (picture) => {
      const it = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), (c) => c.charCodeAt(0))]));
      const c = new OffscreenCanvas(40, 72).getContext('2d');
      c.drawImage(it, 0, 0, 40, 72);
      const { data } = c.getImageData(0, 0, 40, 72);
      const all = new Set();
      for (let i = 0; i < data.length; i += 4) all.add(((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4));
      return all.size;
    },
    (await page.shot()).toString('base64'),
  );

async function look(id, app) {
  const { files } = await pack(id);
  const dir = `/g/${id}/0123456789abcdef/`;
  const server = createServer((req, res) => {
    const name = req.url.startsWith(dir) ? req.url.slice(dir.length) : '';
    if (!files[name]) return res.writeHead(404).end();
    const type = TYPES[name.split('.').pop()] ?? 'application/octet-stream';
    res
      .writeHead(200, { 'content-type': type, ...headers(req.headers.host + dir) })
      .end(name === 'index.html' ? guarded(files[name].toString()) : files[name]);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const chrome = await openChrome();
  const wrong = [];
  const must = (yes, what) => yes || wrong.push(`${id}, in an app ${app}: ${what}`);
  const open = async (blind) => {
    const page = await chrome.page({ width: 360, height: 640, scale: 1.5 });
    await page.cmd('Page.bringToFront');
    await page.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `(${standIn})(${JSON.stringify(APPS[app])}, ${blind})` });
    await page.go(`http://127.0.0.1:${server.address().port}${dir}index.html`);
    page.until = async (what, ms) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) if (await page.run(what)) return true;
      return false;
    };
    page.heard = async (type, ms) => {
      const was = await page.run((t) => window.count(t), type);
      await sleep(ms);
      return (await page.run((t) => window.count(t), type)) - was;
    };
    page.say = (m) => page.run((it) => void window.zwoHear(it), m);
    return page;
  };
  try {
    const page = await open(false);
    must(await page.until(() => window.count('painted') > 0, 25000), 'never said that it was painted');
    must(await page.run(() => window.says.find((m) => m.type === 'painted')?.seen), 'said that it was painted before anybody could see it');
    await sleep(600);
    const whole = await colours(page);
    must(whole > 60, `there are ${whole} colours in its first picture`);

    must(await page.until(() => window.smaller > 0, 60000), 'does not draw with fewer points on a slow phone');
    const empty = await page.run(() => window.empty);
    must(!empty, `showed an empty frame ${empty} times as it changed size`);

    // Into the game with a finger, which is where a pause waits for a touch.
    const finger = (type, at) => page.cmd('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
    const stroke = async (...points) => {
      await finger('touchStart', points[0]);
      for (const at of points.slice(1)) {
        await sleep(40);
        await finger('touchMove', at);
      }
      await finger('touchEnd');
    };
    // The phone may take the finger away, as when it rings: nothing was let go.
    const at = () => page.run(() => document.documentElement.dataset.at);
    const before = await at();
    await finger('touchStart', STROKE[id][0]);
    for (const to of STROKE[id].slice(1)) await finger('touchMove', to);
    await sleep(120);
    await finger('touchCancel');
    await sleep(500);
    must((await at()) === before, `took a stroke that was cancelled for one that was let go: ${await at()}`);
    await stroke(...STROKE[id]);
    must(await page.until(() => window.askedOn.includes('pointerup'), 1000), 'does not ask for sound when the finger goes up');
    must(await page.until(() => window.audio?.state === 'running', 6000), 'is silent after the first stroke of a finger');
    await page.say({ say: 'pause' });
    must(await page.until(() => window.audio?.state === 'suspended', 4000), 'goes on sounding in a pause');
    await page.say({ say: 'resume' });
    if (WAITS.has(id)) must(await page.until(() => 'paused' in document.documentElement.dataset, 1000), 'did not wait for a touch after a pause');
    must((await page.heard('alive', 3200)) >= 2, 'is not heard after a pause, and the app would say that it stopped');

    // The phone takes the graphics away while nobody looks, which is when it does.
    const paused = await colours(page);
    await page.run(async () => {
      const canvas = document.querySelector('canvas');
      const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
      const phone = gl.getExtension('WEBGL_lose_context');
      phone.loseContext();
      await new Promise((r) => setTimeout(r, 400));
      phone.restoreContext();
    });
    await sleep(2500);
    const back = await colours(page);
    must(back > paused * 0.6, `there were ${paused} colours before the graphics went, and ${back} once they were back`);
    await stroke({ x: 180, y: 400 });
    must(await page.until(() => !('paused' in document.documentElement.dataset), 1000), 'a touch did not end the pause');
    must((await page.heard('alive', 3200)) >= 1, 'did not go on after the graphics came back');
    must((await colours(page)) > 60, 'has no picture after the graphics came back');
    must(!page.errors.length, `errors: ${page.errors.join(' / ')}`);
    await page.close();

    const blind = await open(true);
    must(await blind.until(() => window.count('painted') > 0, 5000), 'with no graphics it leaves the app waiting');
    must((await blind.heard('alive', 2400)) >= 1, 'with no graphics it is not heard');
    must(/não consegue abrir/.test(await blind.run(() => document.body.innerText)), 'with no graphics it does not say so');
  } finally {
    await chrome.close();
    server.closeAllConnections();
    server.close();
  }
  if (!wrong.length) console.log(`${id} keeps its side of the line, in an app ${app}.`);
  return wrong;
}

const only = process.argv[2];
const wrong = [];
// One at a time: beside another one that draws with the processor, each would be slower than any phone.
for (const app in APPS) for (const id of GAMES) if (!only || id === only) wrong.push(...(await look(id, app)));
if (wrong.length) {
  console.error(wrong.join('\n'));
  process.exit(1);
}
