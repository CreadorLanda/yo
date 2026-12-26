/** A Chrome without a window, spoken to over its own protocol. For the covers and for the test of the closed frame. */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PLACES = [
  process.env.CHROME,
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** The graphics card where there is one; a runner without it draws with the processor. */
const drawnBy = () => {
  if (process.env.CI) return ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'];
  return [`--use-angle=${process.env.ANGLE ?? (process.platform === 'linux' ? 'vulkan' : 'default')}`];
};

/** A busy machine takes its time, and now and then it does not open at all the first time. */
export const openChrome = (flags = []) => open(flags).catch(() => open(flags));

async function open(flags) {
  const bin = PLACES.find((p) => p && existsSync(p));
  if (!bin) throw new Error('No Chrome here. Say where it is with CHROME=/path/to/chrome');
  const dir = mkdtempSync(path.join(tmpdir(), 'zwo-games-'));
  const own = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${dir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--mute-audio',
    '--hide-scrollbars',
    '--ignore-gpu-blocklist',
    '--use-gl=angle',
    ...drawnBy(),
  ];
  const child = spawn(bin, [...own, ...flags, 'about:blank'], { stdio: 'ignore' });
  const close = async () => {
    child.kill();
    await new Promise((r) => (child.exitCode === null ? child.once('exit', r) : r()));
    // What it started writes for a moment after it is gone, and a folder left behind is no reason to fail.
    for (let i = 0; i < 30 && existsSync(dir); i++) {
      try {
        rmSync(dir, { recursive: true, force: true });
      } catch {
        await wait(100);
      }
    }
  };

  let at;
  for (let i = 0; i < 600 && !at && child.exitCode === null; i++) {
    await wait(50);
    if (existsSync(path.join(dir, 'DevToolsActivePort'))) at = readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n');
  }
  if (!at) {
    await close();
    throw new Error('Chrome did not open');
  }
  const ws = new WebSocket(`ws://127.0.0.1:${at[0]}${at[1]}`);
  await new Promise((yes, no) => {
    ws.onopen = yes;
    ws.onerror = () => no(new Error('Chrome does not answer'));
  });
  let n = 0;
  const waiting = new Map();
  const ears = new Set();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (!m.id) return ears.forEach((f) => f(m));
    const { yes, no } = waiting.get(m.id);
    waiting.delete(m.id);
    if (m.error) no(new Error(m.error.message));
    else yes(m.result);
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((yes, no) => {
      waiting.set(++n, { yes, no });
      ws.send(JSON.stringify({ id: n, method, params, sessionId }));
    });

  /** A tab of its own, with what went wrong in it. */
  const page = async ({ width = 390, height = 844, scale = 2, touch = true } = {}) => {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const cmd = (method, params) => send(method, params, sessionId);
    const errors = [];
    const heard = new Map();
    let inner = null;
    /** Every closed frame that is on the page, and the name of each one that was looked for. */
    const frames = new Map();
    ears.add((m) => {
      if (m.method === 'Target.detachedFromTarget') {
        if (m.params.sessionId === inner) inner = null;
        frames.delete(m.params.sessionId);
      }
      if (frames.has(m.sessionId) && m.method === 'Runtime.exceptionThrown')
        errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      if (m.sessionId !== sessionId) return;
      if (m.method === 'Target.attachedToTarget' && m.params.targetInfo.type === 'iframe') {
        inner = m.params.sessionId;
        frames.set(inner, null);
        // It may be gone before it answers.
        send('Runtime.enable', {}, inner).catch(() => {});
      }
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text);
      heard.get(m.method)?.forEach((f) => f(m.params));
    });
    await Promise.all(['Page.enable', 'Runtime.enable', 'Log.enable', 'Network.enable'].map((m) => cmd(m)));
    await cmd('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
    await cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: touch });
    await cmd('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: touch ? 5 : 1 });
    /** Runs a function in a page, with what is given to it, and brings back what it answers. */
    const runIn = async (session, f, given) => {
      const { result, exceptionDetails } = await send(
        'Runtime.evaluate',
        { expression: `(${f})(...${JSON.stringify(given)})`, awaitPromise: true, returnByValue: true },
        session,
      );
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    };
    return {
      cmd,
      errors,
      /** The same as `run`, in the closed frame whose address ends in `#name`. */
      async within(name, f, ...given) {
        for (const [session, known] of frames) {
          if (known === null) frames.set(session, await runIn(session, () => location.hash.slice(1), []).catch(() => null));
          if (frames.get(session) === String(name)) return runIn(session, f, given);
        }
        throw new Error(`there is no frame #${name} on the page`);
      },
      /** The same as `cmd`, in the closed frame that is on the page. */
      inside: (method, params) => (inner ? send(method, params, inner) : Promise.reject(new Error('there is no frame on the page'))),
      on: (method, f) => heard.set(method, [...(heard.get(method) ?? []), f]),
      async go(url) {
        const loaded = new Promise((r) => heard.set('Page.loadEventFired', [r]));
        await cmd('Page.navigate', { url });
        await loaded;
      },
      /** Runs a function in the page, with what is given to it, and brings back what it answers. */
      run: (f, ...given) => runIn(sessionId, f, given),
      async shot(format = 'png') {
        const { data } = await cmd('Page.captureScreenshot', { format });
        return Buffer.from(data, 'base64');
      },
      close: () => send('Target.closeTarget', { targetId }),
    };
  };
  return { page, close };
}
