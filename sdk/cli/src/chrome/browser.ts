import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import type { Readable, Writable } from 'node:stream';
import { configFolder } from '../places.ts';
import { findChrome, isSnap } from './find.ts';

type Params = Record<string, unknown>;
export type Heard = { method: string; params: Params; sessionId?: string };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Waits for something, but not for longer than this. Its clock is stopped with it, or the command would stay for it. */
async function atMost<T>(ms: number, it: Promise<T>): Promise<T | undefined> {
  let clock: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<undefined>((done) => (clock = setTimeout(() => done(undefined), ms)));
  try {
    return await Promise.race([it, late]);
  } finally {
    clearTimeout(clock);
  }
}

export class NoChrome extends Error {}

/**
 * Where there is no graphics card that serves, the processor draws. Chrome
 * stopped doing that by itself, because a page from anywhere could abuse it:
 * here the only page is the one of whoever is making it.
 */
const DRAWS = ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
const HEADLESS = [
  '--headless=new',
  '--hide-scrollbars',
  '--mute-audio',
  '--use-gl=angle',
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
];
const QUIET = [
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-sync',
  '--disable-component-update',
  // This window is for one page of this computer, and has nothing to ask of anybody else.
  '--disable-background-networking',
  '--disable-domain-reliability',
  '--no-pings',
  '--disable-default-apps',
  '--disable-extensions',
  '--disable-features=Translate,MediaRouter,OptimizationHints',
  '--password-store=basic',
  '--use-mock-keychain',
];

export type Opening = {
  /** A window that somebody looks at, showing only this address. Without it nothing is seen. */
  window?: string;
  size?: { width: number; height: number };
  flags?: string[];
};

/**
 * A folder for the browser to live in. The one of a window is kept, so that it
 * comes back where it was, and each window open at the same time has another: a
 * second Chrome in the same folder hands its address to the first and leaves.
 */
function profile(kept: boolean, bin: string): { dir: string; leave: () => void } {
  if (!kept) {
    const dir = mkdtempSync(path.join(tmpdir(), 'zwo-'));
    const leave = () => {
      try {
        rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
      } catch {
        // Something of it still writes there. The system empties this folder, and the command did what it was asked.
      }
    };
    return { dir, leave };
  }
  const home = isSnap(bin) ? path.join(homedir(), 'snap/chromium/common/zwo') : path.join(configFolder(), 'window');
  for (let i = 1; ; i++) {
    const dir = `${home}-${i}`;
    const lock = path.join(dir, 'zwo.lock');
    if (existsSync(lock) && isAlive(Number(readFileSync(lock, 'utf8')))) continue;
    mkdirSync(dir, { recursive: true });
    writeFileSync(lock, String(process.pid));
    return { dir, leave: () => rmSync(lock, { force: true }) };
  }
}
function isAlive(pid: number): boolean {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Those still open. A command that ends in the middle of something takes its browser with it. */
const open = new Set<() => void>();
process.on('exit', () => open.forEach((end) => end()));

/** A browser spoken to over its own protocol, through a pipe: no port is open for anybody else on this computer. */
export class Browser {
  private n = 0;
  private rest = '';
  private readonly waiting = new Map<number, { yes(v: Params): void; no(e: Error): void; what: string }>();
  private readonly ears = new Set<(m: Heard) => void>();
  private over: Error | null = null;
  readonly closed: Promise<void>;

  private constructor(
    private readonly child: ChildProcess,
    private readonly leave: () => void,
  ) {
    const from = child.stdio[4] as Readable;
    from.setEncoding('utf8');
    from.on('data', (part: string) => this.take(part));
    from.on('error', () => {});
    (child.stdio[3] as Writable).on('error', () => {});
    const end = () => {
      child.kill('SIGKILL');
      leave();
    };
    open.add(end);
    this.closed = new Promise((done) =>
      child.once('exit', () => {
        open.delete(end);
        this.over = new Error('The browser was closed');
        for (const it of this.waiting.values()) it.no(this.over);
        this.waiting.clear();
        // Something it started may outlive it and hold the other end, and then this command would never end.
        for (const pipe of child.stdio) pipe?.destroy();
        this.leave();
        done();
      }),
    );
  }

  static async open({ window, size = { width: 1440, height: 900 }, flags = [] }: Opening = {}): Promise<Browser> {
    const bin = findChrome();
    if (!bin) throw new NoChrome('There is no Chrome, Edge or Chromium on this computer');
    const { dir, leave } = profile(!!window, bin);
    // Nobody has a graphics card in a container, and there Chrome does not take the user "root" with its own fence on.
    const bare = process.platform === 'linux' && process.getuid?.() === 0 ? ['--no-sandbox'] : [];
    const drawn = process.env.ZWO_GPU || (process.platform !== 'linux' && !process.env.CI) ? [] : ['--use-angle=swiftshader'];
    const own = window ? [`--app=${window}`] : [...HEADLESS, ...drawn];
    const child = spawn(
      bin,
      [
        '--remote-debugging-pipe',
        `--user-data-dir=${dir}`,
        `--window-size=${size.width},${size.height}`,
        ...QUIET,
        ...DRAWS,
        ...bare,
        ...own,
        ...flags,
        ...(window ? [] : ['about:blank']),
      ],
      { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] },
    );
    child.on('error', () => {});
    const browser = new Browser(child, leave);
    const up = await atMost(20_000, browser.send('Browser.getVersion')).catch(() => undefined);
    if (!up) {
      await browser.close();
      throw new NoChrome(`${bin} did not open`);
    }
    await browser.send('Target.setDiscoverTargets', { discover: true });
    return browser;
  }

  private take(part: string): void {
    this.rest += part;
    for (let at = this.rest.indexOf('\0'); at >= 0; at = this.rest.indexOf('\0')) {
      const m = JSON.parse(this.rest.slice(0, at)) as Heard & { id?: number; result?: Params; error?: { message: string } };
      this.rest = this.rest.slice(at + 1);
      if (m.id === undefined) {
        for (const ear of this.ears) ear(m);
        continue;
      }
      const it = this.waiting.get(m.id);
      this.waiting.delete(m.id);
      if (m.error) it?.no(new Error(`${it.what}: ${m.error.message}`));
      else it?.yes(m.result ?? {});
    }
  }

  send<T = Params>(method: string, params: Params = {}, sessionId?: string): Promise<T> {
    if (this.over) return Promise.reject(this.over);
    return new Promise<T>((yes, no) => {
      this.waiting.set(++this.n, { yes: yes as (v: Params) => void, no, what: method });
      (this.child.stdio[3] as Writable).write(`${JSON.stringify({ id: this.n, method, params, sessionId })}\0`);
    });
  }

  /** Hears everything the browser says, until what this answers is called. */
  hear(ear: (m: Heard) => void): () => void {
    this.ears.add(ear);
    return () => this.ears.delete(ear);
  }

  /** The page that a window was opened with. */
  async first(url: string): Promise<Tab> {
    for (let i = 0; i < 200; i++) {
      const { targetInfos } = await this.send<{ targetInfos: { targetId: string; type: string; url: string }[] }>('Target.getTargets');
      const it = targetInfos.find((t) => t.type === 'page' && t.url.startsWith(url));
      if (it) return Tab.of(this, it.targetId);
      await wait(50);
    }
    throw new Error(`No page at ${url}`);
  }
  async page({ width = 1440, height = 900 } = {}): Promise<Tab> {
    const { targetId } = await this.send<{ targetId: string }>('Target.createTarget', { url: 'about:blank', newWindow: true, width, height });
    return Tab.of(this, targetId);
  }

  async close(): Promise<void> {
    if (!this.over) {
      await atMost(
        1500,
        this.send('Browser.close').catch(() => {}),
      );
      await atMost(1500, this.closed);
      this.child.kill();
      await atMost(2000, this.closed);
      if (!this.over) this.child.kill('SIGKILL');
    }
    await atMost(2000, this.closed);
  }
}

const hostOf = (url: string): string => (URL.canParse(url) ? new URL(url).hostname : '');

type Evaluated = {
  result: { value?: unknown; description?: string };
  exceptionDetails?: { text: string; exception?: { description?: string; value?: unknown } };
};

/** One page, and the frames in it that have a process of their own. */
export class Tab {
  /** Every frame, in the order they came. */
  private readonly targets = new Map<string, { session: string; host: string }>();
  private readonly ears = new Map<string, Set<(params: Params, sessionId: string) => void>>();
  private readonly stop: () => void;

  private constructor(
    readonly browser: Browser,
    readonly targetId: string,
    readonly sessionId: string,
  ) {
    this.stop = browser.hear((m) => this.take(m));
  }

  static async of(browser: Browser, targetId: string): Promise<Tab> {
    const { sessionId } = await browser.send<{ sessionId: string }>('Target.attachToTarget', { targetId, flatten: true });
    const tab = new Tab(browser, targetId, sessionId);
    await Promise.all(['Page.enable', 'Runtime.enable'].map((m) => tab.cmd(m)));
    await tab.cmd('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
    return tab;
  }

  private take({ method, params, sessionId }: Heard): void {
    if (method === 'Target.attachedToTarget' && sessionId === this.sessionId) {
      const info = params.targetInfo as { targetId: string; type: string; url: string };
      if (info.type !== 'iframe') return;
      this.targets.set(info.targetId, { session: params.sessionId as string, host: hostOf(info.url) });
    } else if (method === 'Target.targetInfoChanged') {
      const info = params.targetInfo as { targetId: string; url: string };
      const it = this.targets.get(info.targetId);
      // Told without its address for a moment, as one page takes the place of another.
      if (it) it.host = hostOf(info.url) || it.host;
    } else if (method === 'Target.detachedFromTarget') {
      for (const [t, { session }] of this.targets) if (session === params.sessionId) this.targets.delete(t);
    }
    if (sessionId && (sessionId === this.sessionId || [...this.targets.values()].some((t) => t.session === sessionId)))
      for (const ear of this.ears.get(method) ?? []) ear(params, sessionId);
  }
  /** The session of the frame whose page came from a host. A page that is being opened anew is there twice for a moment, and the last one counts. */
  frame(host: string): string | undefined {
    return [...this.targets.values()].findLast((t) => t.host === host)?.session;
  }

  cmd<T = Params>(method: string, params?: Params): Promise<T> {
    return this.browser.send<T>(method, params, this.sessionId);
  }
  on(method: string, ear: (params: Params, sessionId: string) => void): void {
    this.ears.set(method, (this.ears.get(method) ?? new Set()).add(ear));
  }

  async go(url: string): Promise<void> {
    const loaded = new Promise<void>((done) => this.on('Page.loadEventFired', () => done()));
    await this.cmd('Page.navigate', { url });
    await loaded;
  }

  /** What an expression is worth in the page, or in one of its frames. */
  async value(expression: string, { frame, gesture = false }: { frame?: string; gesture?: boolean } = {}): Promise<unknown> {
    const session = frame === undefined ? this.sessionId : this.frame(frame);
    if (!session) throw new Error(`There is no frame from ${frame}`);
    const { result, exceptionDetails: wrong } = await this.browser.send<Evaluated>(
      'Runtime.evaluate',
      { expression, awaitPromise: true, returnByValue: true, userGesture: gesture },
      session,
    );
    if (wrong) throw new Error(wrong.exception?.description ?? String(wrong.exception?.value ?? wrong.text));
    return result.value;
  }
  /** Runs a function in the page, with what is given to it, and brings back what it answers. */
  async run<A extends unknown[], R>(f: (...given: A) => R | Promise<R>, ...given: A): Promise<R> {
    return (await this.value(`(${f})(...${JSON.stringify(given)})`)) as R;
  }

  async shot({
    clip,
    format = 'png',
    quality,
  }: {
    clip?: { x: number; y: number; width: number; height: number; scale: number };
    format?: 'png' | 'jpeg' | 'webp';
    quality?: number;
  } = {}): Promise<Buffer> {
    const { data } = await this.cmd<{ data: string }>('Page.captureScreenshot', {
      format,
      ...(quality ? { quality } : {}),
      ...(clip ? { clip } : {}),
    });
    return Buffer.from(data, 'base64');
  }

  async close(): Promise<void> {
    this.stop();
    await this.browser.send('Target.closeTarget', { targetId: this.targetId }).catch(() => {});
  }
}
