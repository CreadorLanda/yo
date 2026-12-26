/** People with an account on the server of the bench, and each one's browser. */
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { openChrome } from '../tools/chrome.mjs';

const API = `http://localhost:${process.env.BENCH_API ?? 8098}`;
const WEB = `http://localhost:${process.env.BENCH_WEB ?? 8097}`;
const SHOTS = path.join(process.env.ZWO_BENCH ?? path.join(homedir(), '.cache/zwo-bench'), 'shots');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Somebody new, signed in. `call` asks the server for something in their name. */
export async function account(name) {
  let token;
  const call = async (method, where, body) => {
    const res = await fetch(API + where, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    if (res.status >= 300) console.log(name, method, where, res.status, text.slice(0, 200));
    return text ? JSON.parse(text) : null;
  };
  const phone = `+2449${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
  const { dev_code: code } = await call('POST', '/api/auth/start', { phone });
  const { tokens } = await call('POST', '/api/auth/verify', { phone, code, device: 'web', platform: 'web' });
  token = tokens.access_token;
  // The keys of somebody are asked for by this name, and only small letters are found.
  await call('PATCH', '/api/users/me', { display_name: name, username: `${name.toLowerCase()}_${phone.slice(-6)}` });
  const got = await call('GET', '/api/users/me');
  return { name, id: (got.user ?? got).id, user: got.user ?? got, tokens, call };
}

/** Two people who may already write to each other. */
export async function chatOf(one, other) {
  const made = await one.call('POST', '/api/chats', { peer_user_id: other.id });
  const id = made.chat_id ?? made.chat?.id;
  await other.call('POST', `/api/chats/${id}/accept`, {});
  return id;
}

/**
 * The browser of an account, already signed in, and what can be done in it.
 * `theme` is the id of one of the themes of the app (mobile/data/theme-packs.ts)
 * and `letters` how much larger than usual the letters are.
 */
export async function person(
  who,
  { dark = false, calm = false, width = 390, height = 844, scale = 2, lang = 'pt-PT', theme, letters, flags = [], keep = {} } = {},
) {
  // The scale is the browser's own too: when it is only emulated, a frame of another process (the
  // game) is given the size of the screen divided by it once more.
  const chrome = await openChrome([
    `--accept-lang=${lang}`,
    `--force-device-scale-factor=${scale}`,
    // A LiveKit on this very machine, and a call with a made-up voice and picture.
    '--allow-loopback-in-peer-connection',
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    ...flags,
  ]);
  const page = await chrome.page({ width, height, scale });
  const { cmd } = page;
  // The words and the hours of the app follow the browser, whatever machine this is.
  await cmd('Emulation.setLocaleOverride', { locale: lang });
  await cmd('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' },
      { name: 'prefers-reduced-motion', value: calm ? 'reduce' : 'no-preference' },
    ],
  });
  const stored = {
    'securestore:auth.access': who.tokens.access_token,
    'securestore:auth.refresh': who.tokens.refresh_token,
    'securestore:auth.user': JSON.stringify(who.user),
    ...(theme ? { 'bench:theme': JSON.stringify({ active_theme_id: JSON.stringify(theme), installed_ids: JSON.stringify([theme]) }) } : {}),
    ...(letters ? { 'bench:letters': String(letters) } : {}),
    ...keep,
  };
  await cmd('Page.addScriptToEvaluateOnNewDocument', {
    source: `if (location.origin === '${WEB}' && !localStorage.getItem('bench')) {
      localStorage.setItem('bench', '1');
      for (const [k, v] of Object.entries(${JSON.stringify(stored)})) localStorage.setItem(k, v);
    }`,
  });
  // The app asks Apple and Google whether there is a network, and a browser may not read what they answer.
  page.on('Fetch.requestPaused', ({ requestId }) => {
    void cmd('Fetch.fulfillRequest', { requestId, responseCode: 204, responseHeaders: [{ name: 'access-control-allow-origin', value: '*' }] });
  });
  await cmd('Fetch.enable', { patterns: [{ urlPattern: '*captive.apple.com*' }, { urlPattern: '*generate_204*' }] });

  const consoleErrors = [];
  page.on('Runtime.consoleAPICalled', ({ type, args }) => {
    if (type !== 'error' && type !== 'warning') return;
    const words = args.map((a) => a.value ?? a.description ?? '').join(' ');
    consoleErrors.push(`${type}: ${words.slice(0, 260)}`);
  });
  /** The value of an expression in the page. */
  const run = async (expression) => {
    const { result, exceptionDetails } = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    return exceptionDetails ? `ERR ${(exceptionDetails.exception?.description ?? '').slice(0, 300)}` : result.value;
  };
  const mouse = (type, x, y) => cmd('Input.dispatchMouseEvent', { type, x, y, ...(type === 'mouseMoved' ? {} : { button: 'left', clickCount: 1 }) });
  const finger = (type, at) => cmd('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
  const waitFor = async (expression, ms) => {
    for (let i = 0; i < ms / 100; i++) {
      if ((await run(`!!(${expression})`)) === true) return true;
      await sleep(100);
    }
    console.log(who.name, 'never got to', expression.slice(0, 120));
    return false;
  };

  const me = {
    who,
    cmd,
    run,
    errors: page.errors,
    consoleErrors,
    /** Loading a page always ends at the list of chats: a chat is opened by its row. */
    go: (where) => cmd('Page.navigate', { url: WEB + where }),
    /** An expression in the game that is open: `while (true);` is a game that hangs. */
    game: async (expression) => {
      const said = page.inside('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      const { result, exceptionDetails } = await Promise.race([said, sleep(8000).then(() => ({ result: { value: 'the game does not answer' } }))]);
      return exceptionDetails ? `ERR ${(exceptionDetails.exception?.description ?? '').slice(0, 300)}` : result.value;
    },
    /** The network goes, also for what a game sends to the others, or comes back. */
    network: (yes) => cmd('Network.emulateNetworkConditions', { offline: !yes, latency: 0, downloadThroughput: -1, uploadThroughput: -1, packetLoss: yes ? 0 : 100 }),
    /** From now on a game that is opened never starts, or does again. */
    hold: (yes) => cmd('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: yes, flatten: true }),
    text: async () => (await run('document.body.innerText'))?.replace(/\n+/g, ' | '),
    until: (words, ms = 20000) => waitFor(`new RegExp(${JSON.stringify(words)}).test(document.body?.innerText || '')`, ms),
    has: (expression, ms = 15000) => waitFor(expression, ms),
    tapAt: async (x, y, hold = 40) => {
      await mouse('mouseMoved', x, y);
      await mouse('mousePressed', x, y);
      await sleep(hold);
      await mouse('mouseReleased', x, y);
    },
    /** Where something with this name for a screen reader is. */
    spot: (label, which = 0) =>
      run(`(() => {
        const all = [...document.querySelectorAll('[aria-label],[placeholder],[role=button],[role=tab],button')].filter((e) => {
          const said = e.getAttribute('aria-label') || e.getAttribute('placeholder') || e.innerText || '';
          const b = e.getBoundingClientRect();
          const seen = b.width > 0 && b.x >= -1 && b.x < ${width} && b.y < ${height} && b.y + b.height > 0;
          return new RegExp(${JSON.stringify(label)}).test(said) && seen && getComputedStyle(e).visibility !== 'hidden';
        });
        const b = all.at(${which})?.getBoundingClientRect();
        return b ? [b.x + b.width / 2, b.y + b.height / 2] : null;
      })()`),
    tap: async (label, which = 0, hold = 40) => {
      const at = await me.spot(label, which);
      if (Array.isArray(at)) await me.tapAt(...at, hold);
      else console.log(who.name, 'has no', label);
      return Array.isArray(at);
    },
    /** The same by the words that are seen, for what has no name. */
    tapText: async (words, which = 0) => {
      const at = await run(`(() => {
        const all = [...document.querySelectorAll('div,span,a,button')]
          .filter((e) => !e.children.length && (e.textContent || '').trim() === ${JSON.stringify(words)})
          .map((e) => e.getBoundingClientRect())
          .filter((b) => b.width > 0 && b.x < ${width} && b.y < ${height} && b.y >= 0);
        const b = all.at(${which});
        return b ? [b.x + b.width / 2, b.y + b.height / 2] : null;
      })()`);
      if (Array.isArray(at)) await me.tapAt(...at);
      else console.log(who.name, 'sees no', words);
      return Array.isArray(at);
    },
    /** A finger along these points, one every `step` ms: how a game is played. */
    touch: async (points, step = 16) => {
      await finger('touchStart', points[0]);
      for (const at of points.slice(1)) {
        await sleep(step);
        await finger('touchMove', at);
      }
      await finger('touchEnd');
    },
    /** Writes in the chat that is open, and sends it. */
    say: async (text) => {
      if (!(await me.tap('^(Mensagem|Message)'))) return;
      await sleep(120);
      await cmd('Input.insertText', { text });
      await sleep(150);
      await me.tap('^(Enviar|Send)');
      await sleep(420);
    },
    shot: async (name) => {
      const { data } = await cmd('Page.captureScreenshot', { format: 'png' });
      writeFileSync(path.join(SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
    },
    /** Does something and keeps what was on the screen at these moments, in ms. */
    film: async (name, times, act) => {
      const frames = [];
      page.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
        frames.push({ at: metadata.timestamp * 1000, data });
        void cmd('Page.screencastFrameAck', { sessionId });
      });
      await cmd('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 });
      await sleep(120);
      const zero = Date.now();
      await act?.();
      await sleep(Math.max(...times) - (Date.now() - zero) + 200);
      await cmd('Page.stopScreencast');
      for (const t of times) {
        const frame = frames.filter((f) => f.at <= zero + t).at(-1) ?? frames[0];
        if (frame) writeFileSync(path.join(SHOTS, `${name}-${String(t).padStart(4, '0')}.jpg`), Buffer.from(frame.data, 'base64'));
      }
      return frames.length;
    },
    close: () => chrome.close(),
  };
  return me;
}
