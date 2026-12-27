import { Browser, type Tab } from '../chrome/browser.ts';
import type { Lang, Words } from '../lang.ts';
import type { Project } from '../project.ts';
import { Hands } from '../studio/hands.ts';
import { Studio } from '../studio/studio.ts';
import type { Problem } from '../types.ts';
import type { Driver, LineSaid, PhoneSays, PhoneSet, RoomSeen, ScoreSeen } from './driver.ts';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Between one point of a finger and the next, as a screen gives them. */
const STEP = 16;
/** How long something is waited for, unless it is said. */
const PATIENCE = 5000;
/** A game has this long to show its first picture. An engine that carries megabytes needs it. */
const OPENS_IN = 30_000;

const KEPT_WITHIN = 300;

/** The project does not build, so there is nothing to play. */
export class NotBuilt extends Error {
  constructor(readonly problems: readonly Problem[]) {
    super(problems.map((p) => (p.file ? `${p.file}:${p.line}: ${p.text}` : p.text)).join('\n'));
  }
}
/** Something was waited for, and did not come. */
export class Waited extends Error {}

const FRAMES = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))';

type AsJson<T> = T extends (...given: infer A) => infer R ? (...given: A) => Promise<Awaited<R>> : never;
type Remote = { [K in keyof Driver]: AsJson<Driver[K]> };

/**
 * The Studio with nobody in front of it. The phones are the same, and so is all
 * that they are held to; what a person does with a mouse and the buttons is done
 * from here.
 */
export class Play {
  readonly page: Remote;
  /** The phone that has the real finger. A browser follows one at a time, and another phone gets one that is made. */
  finger: number | null = null;
  private constructor(
    readonly studio: Studio,
    readonly browser: Browser,
    readonly tab: Tab,
    readonly hands: Hands,
    /** Somebody is watching, so the page is as large as their window. */
    readonly shown: boolean,
  ) {
    this.page = new Proxy({} as Remote, {
      get:
        (_, name: string) =>
        (...given: unknown[]) =>
          tab.value(`zwoDriver.${name}(...${JSON.stringify(given, (_k, v: unknown) => (v === undefined ? null : v))})`),
    });
  }

  static async open({
    project,
    lang,
    w,
    show = false,
    still = false,
  }: {
    project: Project;
    lang: Lang;
    w: Words;
    show?: boolean;
    still?: boolean;
  }): Promise<Play> {
    const studio = await Studio.open({ project, lang, w, clean: true, still });
    let browser: Browser | null = null;
    try {
      const wrong = studio.host.state.problems.filter((p) => p.level === 'error');
      if (wrong.length && still) throw new NotBuilt(wrong);
      const url = `${studio.host.url}?driver`;
      browser = await Browser.open(show ? { window: url, size: { width: 1280, height: 860 } } : { size: { width: 1280, height: 860 } });
      const tab = show ? await browser.first(studio.host.url) : await browser.page({ width: 1280, height: 860 });
      const hands = await Hands.on(tab);
      if (!show) await tab.go(url);
      for (let i = 0; i < 400 && !(await tab.value('!!window.zwoDriver').catch(() => false)); i++) await wait(25);
      return new Play(studio, browser, tab, hands, show);
    } catch (e) {
      await Promise.all([browser?.close(), studio.close()]);
      throw e;
    }
  }

  /** So many phones on the table, each with its first picture. */
  async players(count: number, { room = true, ...set }: Partial<PhoneSet> & { room?: boolean } = {}): Promise<Player[]> {
    const { problems } = await this.page.studio();
    const wrong = problems.filter((p) => p.level === 'error');
    if (wrong.length) throw new NotBuilt(wrong);
    const all = await this.page.phones(count, set, !room);
    await this.fit();
    const players = all.map((p) => new Player(this, p.id, p.name));
    await Promise.all(players.map((p) => p.opened()));
    return players;
  }
  /** Makes the page as large as the phones on it, so that a picture of one has all of its points. */
  async fit(): Promise<void> {
    if (this.shown) return;
    const { width, height } = await this.page.size();
    await this.tab.cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await this.tab.value(FRAMES);
  }

  /** The whole table. */
  async shot(): Promise<Buffer> {
    await this.fit();
    return this.tab.shot();
  }

  async close(): Promise<void> {
    await Promise.all([this.browser.close(), this.studio.close()]);
  }
}

/** A place on a phone: in its points, or in parts of the screen, as in `'50%'`. */
export type At = number | `${number}%`;
/** Something on the page: a selector of CSS, or words that are written there, as in `'text=Play'`. */
export type What = string;
type Point = readonly [x: At, y: At];

/** Runs in the game. Finds something by its selector or its words, and says where its middle is. */
const FIND = `(what) => {
  const seen = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0' ? r : null; };
  let el = null;
  if (what.startsWith('text=')) {
    const words = what.slice(5).trim().toLowerCase();
    const all = [...document.querySelectorAll('body *')].filter((e) => !/^(SCRIPT|STYLE)$/.test(e.tagName) && (e.innerText ?? e.textContent ?? '').trim().toLowerCase().includes(words) && seen(e));
    // The smallest thing that says it.
    el = all.find((e) => !all.some((o) => o !== e && e.contains(o))) ?? null;
  } else el = [...document.querySelectorAll(what)].find(seen) ?? null;
  const r = el && seen(el);
  return r && { x: r.x + r.width / 2, y: r.y + r.height / 2, text: (el.innerText ?? el.value ?? '').trim() };
}`;

/** One phone, and whoever holds it. */
export class Player {
  constructor(
    private readonly play: Play,
    readonly id: number,
    readonly name: string,
  ) {}

  says(): Promise<PhoneSays> {
    return this.play.page.says(this.id);
  }
  /** Waits for the first picture of the game. */
  async opened(within = OPENS_IN): Promise<void> {
    for (const end = Date.now() + within; Date.now() < end; await wait(25)) {
      const now = await this.says();
      if (now.painted) {
        // A finger finds what is on the screen, and a picture gets there a couple of frames after it was drawn.
        for (const frame of [now.host, undefined]) await this.play.tab.value(FRAMES, { frame }).catch(() => {});
        return;
      }
      if (now.trouble) break;
    }
    const broke = (await this.console()).filter((l) => l.level === 'error').at(-1);
    throw new Waited(`${this.name}: the game never showed its first picture${broke ? `. The last error: ${broke.text}` : ''}`);
  }

  // ---- fingers

  private async place([x, y]: Point): Promise<{ x: number; y: number }> {
    const at = await this.play.page.where(this.id);
    const on = (v: At, long: number) => (typeof v === 'string' ? (parseFloat(v) / 100) * long : v * at.scale);
    return { x: at.x + on(x, at.width), y: at.y + on(y, at.height) };
  }
  private last = { x: 0, y: 0 };
  private async touch(type: 'start' | 'move' | 'end', at?: { x: number; y: number }): Promise<void> {
    const { play, id } = this;
    if (type === 'start') play.finger ??= id;
    this.last = at ?? this.last;
    if (play.finger === id) {
      await play.tab.cmd('Input.dispatchTouchEvent', {
        type: ({ start: 'touchStart', move: 'touchMove', end: 'touchEnd' } as const)[type],
        touchPoints: at ? [at] : [],
      });
      if (type === 'end') play.finger = null;
      return;
    }
    const box = await play.page.where(id);
    await play.page.touch(id, type, (this.last.x - box.x) / box.scale, (this.last.y - box.y) / box.scale);
  }

  /** Touches something, or a place. */
  async tap(what: What): Promise<void>;
  async tap(x: At, y: At): Promise<void>;
  async tap(x: At | What, y?: At): Promise<void> {
    if (y === undefined) {
      const at = await this.find(String(x));
      return this.hold([at.x, at.y], 40);
    }
    return this.hold([x as At, y], 40);
  }
  /** Keeps a finger down for a while. */
  async hold(at: Point, ms: number): Promise<void> {
    const p = await this.place(at);
    await this.touch('start', p);
    await wait(ms);
    await this.touch('end');
    await wait(STEP);
  }
  /** Goes through some points with a finger, in so many ms. */
  async drag(points: readonly Point[], ms = 250): Promise<void> {
    const at = await Promise.all(points.map((p) => this.place(p)));
    const steps = Math.max(2, Math.round(ms / STEP));
    // As far along the whole way at each step, however uneven the points are.
    const far = [0];
    for (let i = 1; i < at.length; i++) far.push(far[i - 1] + Math.hypot(at[i].x - at[i - 1].x, at[i].y - at[i - 1].y));
    const along = (t: number) => {
      const to = t * far.at(-1)!;
      const i = Math.max(
        1,
        far.findIndex((d) => d >= to),
      );
      const part = (to - far[i - 1]) / (far[i] - far[i - 1] || 1);
      return { x: at[i - 1].x + (at[i].x - at[i - 1].x) * part, y: at[i - 1].y + (at[i].y - at[i - 1].y) * part };
    };
    await this.touch('start', at[0]);
    for (let i = 1; i <= steps; i++) {
      await wait(STEP);
      await this.touch('move', along(i / steps));
    }
    await this.touch('end');
    await wait(STEP);
  }
  /** Presses a key, as somebody does who plays in a browser: `'ArrowLeft'`, `'a'`, `' '`. */
  async key(key: string, ms = 40): Promise<void> {
    await this.eval('() => { window.focus(); }');
    const code = /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : /^\d$/.test(key) ? `Digit${key}` : key === ' ' ? 'Space' : key;
    const m = { key, code, ...(key.length === 1 ? { text: key } : {}) };
    await this.inGame('Input.dispatchKeyEvent', { type: 'keyDown', ...m });
    await wait(ms);
    await this.inGame('Input.dispatchKeyEvent', { type: 'keyUp', ...m });
  }
  private async inGame(method: string, params: Record<string, unknown>): Promise<unknown> {
    const { host } = await this.says();
    const session = this.play.tab.frame(host);
    return session ? this.play.browser.send(method, params, session) : undefined;
  }

  // ---- looking

  /** What a function is worth in the page of the game. */
  async eval<A extends unknown[], R>(f: ((...given: A) => R | Promise<R>) | string, ...given: A): Promise<R> {
    const { host } = await this.says();
    return (await this.play.tab.value(`(${f})(...${JSON.stringify(given)})`, { frame: host })) as R;
  }
  private async find(what: What, within = PATIENCE): Promise<{ x: number; y: number; text: string }> {
    for (const end = Date.now() + within; ; await wait(30)) {
      const at = (await this.eval(`(what) => (${FIND})(what)`, what)) as { x: number; y: number; text: string } | null;
      if (at) return at;
      if (Date.now() > end) throw new Waited(`${this.name} never saw ${what.startsWith('text=') ? `"${what.slice(5)}"` : what}`);
    }
  }
  /** Waits until something can be seen, or until a function run in the game answers with something. */
  async see(what: What, how?: { within?: number }): Promise<string>;
  async see<R>(what: () => R, how?: { within?: number }): Promise<R>;
  async see(what: What | (() => unknown), { within = PATIENCE }: { within?: number } = {}): Promise<unknown> {
    if (typeof what === 'string') return (await this.find(what, within)).text;
    for (const end = Date.now() + within; ; await wait(30)) {
      const got = await this.eval(what);
      if (got) return got;
      if (Date.now() > end)
        throw new Waited(
          `${this.name} waited ${within} ms for ${String(what).replace(/\s+/g, ' ').slice(0, 160)}, and it is still ${JSON.stringify(got)}`,
        );
    }
  }
  /** Whether something can be seen now, without waiting. */
  async sees(what: What): Promise<boolean> {
    return !!(await this.eval(`(what) => (${FIND})(what)`, what));
  }

  /** A picture of the screen, a PNG with one point for each of the phone's. */
  async shot(): Promise<Buffer> {
    await this.play.fit();
    const { x, y, width, height, scale } = await this.play.page.where(this.id);
    return this.play.tab.shot({ clip: { x, y, width, height, scale: this.play.shown ? 1 / scale : 1 } });
  }
  /** What was written to the console on this phone, and what broke. */
  async console(): Promise<LineSaid[]> {
    return (await this.play.page.lines()).filter((l) => l.phones.includes(this.id));
  }
  async frames(): Promise<PhoneSays['frames'] & { openedIn: number | null }> {
    const { frames, openedIn } = await this.says();
    return { ...(frames ?? { fps: 0, worst: 0, long: 0, memory: null }), openedIn };
  }
  async kept(): Promise<Record<string, unknown>> {
    // The SDK tells the app a few times a second at most, so what was set just now is still on its way.
    await wait(KEPT_WITHIN);
    return (await this.says()).kept;
  }
  /** What this phone knows of the room it is in: who is there, who decides, and what everybody set. */
  async room(): Promise<RoomSeen | null> {
    return (await this.says()).room;
  }
  /** The best scores of a board, as this phone would see them. */
  scores(board?: string): Promise<ScoreSeen[]> {
    return this.play.page.scores(this.id, board);
  }

  // ---- what happens to it

  async set(more: Partial<PhoneSet>): Promise<void> {
    await this.play.page.set(this.id, more);
    if (more.device || more.turned !== undefined) await this.play.fit();
    if (more.lang || more.calm !== undefined || more.letters) await this.opened();
  }
  async network(net: PhoneSet['net']): Promise<void> {
    await this.set({ net });
  }
  /** Loses the network for so many ms. Answers at once: what follows happens meanwhile. */
  async fall(ms: number): Promise<void> {
    await this.play.page.fall(this.id, ms);
  }
  async ring(): Promise<void> {
    await this.play.page.ring(this.id);
  }
  async hangUp(): Promise<void> {
    await this.play.page.hangUp(this.id);
  }
  async leave(): Promise<void> {
    await this.play.page.leave(this.id);
  }
  /** Back in the game, by itself, from what somebody sent, or at the table where the others are. */
  async enter(start?: { from?: string; data?: unknown; room?: boolean }): Promise<void> {
    await this.play.page.enter(this.id, start ?? null);
    await this.opened();
  }
  async reload(): Promise<void> {
    await this.play.page.reload(this.id);
    await wait(60);
    await this.opened();
  }
  async watch(yes = true): Promise<void> {
    await this.play.page.watch(this.id, yes);
  }
  /** Says yes, or no, to what the game asks: to send a card, to open a table, to invite somebody. */
  async answer(yes: boolean): Promise<unknown> {
    for (const end = Date.now() + PATIENCE; !(await this.says()).asks; await wait(30))
      if (Date.now() > end) throw new Waited(`${this.name}: the game asked for nothing`);
    return this.play.page.answer(this.id, yes);
  }
}
