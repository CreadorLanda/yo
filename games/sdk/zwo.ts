/**
 * What a game knows of Zwo, and all it can ask of it.
 *
 * Inside the app the answers come from the app, over a line of its own: the
 * game never sees an account, a key or a message. On a page by itself a game
 * still works, with stand-ins read from the address.
 */
export type Theme = { dark: boolean; main: string };
/**
 * A card for the conversation: a few words, and what was done drawn as one line
 * over the cover of the game, from start to end, in thousandths across and down.
 * `data` comes back in `zwo.start` when somebody opens the card.
 */
export type Card = { title: string; text: string; line?: [x: number, y: number][]; data: unknown };
export type Start = { from?: string; data?: unknown };
type Event = 'pause' | 'resume' | 'theme';
type Hello = {
  theme: Theme;
  insets: number[];
  name: string;
  lang: string;
  calm: boolean;
  share?: boolean;
  start?: Start;
  store?: Record<string, unknown>;
};
type Heard = { zwo?: string; say?: Event; hello?: Partial<Hello>; id?: number; value?: unknown };

/** The version of the line between a game and the app. */
export const WIRE = 1;

const inApp = () => (window as { ReactNativeWebView?: { postMessage(m: string): void } }).ReactNativeWebView;
const alone = (): Hello => {
  const q = new URLSearchParams(location.search),
    dark = q.has('theme') ? q.get('theme') === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  let store = {};
  try {
    store = JSON.parse(localStorage.getItem('zwo') ?? '{}');
  } catch {
    /* a closed frame has no storage */
  }
  return {
    theme: { dark, main: `#${q.get('color') ?? (dark ? '9680FF' : '5B3DF5')}` },
    insets: [Number(q.get('top') ?? 0), 0, Number(q.get('bottom') ?? 0), 0],
    name: '',
    lang: q.get('lang') ?? navigator.language,
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
    store,
  };
};

class Zwo {
  private line: ((m: object) => void) | null = null;
  private hello: Hello = alone();
  private ears: Partial<Record<Event, (() => void)[]>> = {};
  private asked = new Map<number, (v: unknown) => void>();
  private n = 0;
  private spoke = -Infinity;
  private pulse: ReturnType<typeof setInterval> | undefined;

  /** Waits for the app to say who is here. Without an app around it, the game goes on alone. */
  async ready(): Promise<void> {
    const native = inApp();
    if (parent === window && !native) return;
    await new Promise<void>((done) => {
      const late = setTimeout(done, 6000);
      const met = (d: Heard, line: (m: object) => void) => {
        if (this.line || d?.zwo !== 'hello') return;
        this.line = line;
        this.hello = { ...this.hello, ...d.hello };
        clearTimeout(late);
        done();
      };
      if (native) {
        const say = (m: object) => native.postMessage(JSON.stringify(m));
        (window as { zwoHear?: (d: Heard) => void }).zwoHear = (d) => (this.line ? this.heard(d) : met(d, say));
        say({ zwo: 'here', v: WIRE });
        return;
      }
      addEventListener('message', (e) => {
        const port = e.ports[0];
        if (e.source !== parent || !port || this.line) return;
        port.onmessage = (m) => this.heard(m.data);
        // As text, as on a phone: the app measures what it is told before it reads it.
        met(e.data, (m) => port.postMessage(JSON.stringify(m)));
      });
      parent.postMessage({ zwo: 'here', v: WIRE }, '*');
    });
  }
  private heard(d: Heard) {
    if (d.id !== undefined) {
      this.asked.get(d.id)?.(d.value);
      this.asked.delete(d.id);
      return;
    }
    if (d.hello) this.hello = { ...this.hello, ...d.hello };
    if (d.say) this.ears[d.say]?.forEach((f) => f());
  }
  private tell(type: string, body: object = {}) {
    this.line?.({ type, ...body });
  }
  private ask(type: string, body: object) {
    if (!this.line) return Promise.resolve(undefined);
    const id = ++this.n;
    return new Promise<unknown>((r) => {
      this.asked.set(id, r);
      this.tell(type, { id, ...body });
    });
  }

  get theme() {
    return this.hello.theme;
  }
  /** What the phone, and the app's own strip, take from each side. */
  get insets() {
    const [top = 0, right = 0, bottom = 0, left = 0] = this.hello.insets;
    return { top, right, bottom, left };
  }
  /** The person asked for less movement. */
  get calm() {
    return this.hello.calm;
  }
  /** There is a conversation to send a card to. If not, a game has nothing to ask with `share`. */
  get canShare() {
    return !!this.line && this.hello.share !== false;
  }
  get pt() {
    return !/^en/i.test(this.hello.lang);
  }
  /** What the message that opened the game brought with it. */
  get start() {
    return this.hello.start;
  }
  /** The name this person chose to show. Nothing else about them is known here. */
  player() {
    return { name: this.hello.name };
  }

  on(what: Event, f: () => void) {
    (this.ears[what] ??= []).push(f);
  }
  /**
   * The first picture is drawn: the app can take its own away. It is told in the
   * next frame, when that picture is on the screen. With the `gl` that drew it, it
   * also waits for the graphics card, which is still at work when a call returns.
   */
  painted(gl?: WebGLRenderingContext | WebGL2RenderingContext) {
    gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    requestAnimationFrame(() => this.tell('painted'));
  }
  /** Still here: said in every frame, told once a second. An app that stops hearing it offers to close the game. */
  alive() {
    const now = performance.now();
    if (now - this.spoke < 900) return;
    this.spoke = now;
    this.tell('alive');
  }
  /** No frames are drawn until somebody touches the game, and it is here all the same. */
  waits(yes: boolean) {
    clearInterval(this.pulse);
    if (yes) this.pulse = setInterval(() => this.alive(), 1000);
  }
  haptic(kind: 'light' | 'firm' | 'win') {
    this.tell('haptic', { kind });
  }
  /** A small space of its own, on this phone. */
  readonly storage = {
    get: <T>(key: string, other: T): T => (this.hello.store?.[key] as T) ?? other,
    set: (key: string, value: unknown) => {
      (this.hello.store ??= {})[key] = value;
      if (this.line) this.tell('store', { key, value });
      else
        try {
          localStorage.setItem('zwo', JSON.stringify(this.hello.store));
        } catch {
          /* nowhere to keep it */
        }
    },
  };
  /** Asks the app to put a card in the conversation. The app shows it first, and the person decides. */
  share(card: Card) {
    return this.ask('share', { card }) as Promise<boolean | undefined>;
  }
}
export const zwo = new Zwo();
