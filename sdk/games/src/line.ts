// The line between a game and the app around it: JSON, both ways. Section 5.2 of docs/tech/creators.md says what goes
// over it, and it only ever grows: what a side does not know it leaves alone.
import { hint, json } from './hint';
import type { Start } from './types';
import { VERSION } from './version';

/** The version of the line that this package speaks. */
const WIRE = 1;

export type Hello = {
  theme: { dark: boolean; main: string };
  /** Top, right, bottom, left. */
  insets: number[];
  name: string;
  lang: string;
  calm: boolean;
  letters?: number;
  /** What this app knows and this game was allowed. An app from before there were rooms does not say. */
  caps?: string[];
  /** Only such an app says it here: there is a chat to send a card to. */
  share?: boolean;
  start?: Start;
  store?: Record<string, unknown>;
};
export type ToGame = {
  zwo?: string;
  say?: string;
  hello?: Partial<Hello>;
  room?: unknown[][];
  id?: number;
  value?: unknown;
  /** In place of a value: one word, like `offline`. */
  error?: string;
};
export type FromGame = { type: string; [field: string]: unknown };
/** What answers when there is no app (alone.ts). */
export type StandIn = (hear: (m: ToGame) => void) => { hello: Hello; say: (m: FromGame) => unknown };

/** The app answers within this, also on a slow phone. After it the game goes on by itself. */
const PATIENCE = 6000;

type Phone = Window & { ReactNativeWebView?: { postMessage(text: string): void }; zwoHear?: (m: ToGame) => void };

export function lineTo(heard: (m: ToGame) => void, alone: () => Promise<{ standIn: StandIn }>) {
  /** Until somebody says who is here. */
  let hello: Hello = { theme: { dark: false, main: '#5B3DF5' }, insets: [0, 0, 0, 0], name: 'Player', lang: 'en', calm: false };
  let inApp = false;
  let out: ((m: FromGame) => unknown) | undefined;
  let opened: Promise<void> | undefined;
  let last = 0;
  const queue: FromGame[] = [];
  const asked = new Map<number, (m: ToGame) => void>();

  const start = (to: (m: FromGame) => unknown) => {
    out = to;
    queue.splice(0).forEach(to);
  };
  const tell = (type: string, body?: object) => {
    const m = { type, ...body };
    if (out) return out(m);
    // It waits for somebody to be there, also in a game that forgot to call `ready`, or broke before it could.
    queue.push(m);
    void open();
  };
  const hear = (m: ToGame) => {
    if (m.id !== undefined) {
      asked.get(m.id)?.(m);
      asked.delete(m.id);
      return;
    }
    if (m.hello) hello = { ...hello, ...m.hello };
    heard(m);
  };
  /** On a page by itself. What it takes to stand in for the app is only fetched here. */
  const goAlone = async () => {
    // Without it, whatever is asked is answered with nothing.
    let app: ReturnType<StandIn> = { hello, say: ({ type, id }) => type === 'ask' && hear({ id: id as number }) };
    try {
      app = (await alone()).standIn((m) => inApp || hear(m));
    } catch {
      hint('To have rooms and storage on this page, put zwo-alone.js beside zwo.js.');
    }
    if (inApp) return;
    hello = app.hello;
    start(app.say);
  };
  const meet = async () => {
    const phone = window as Phone;
    const native = phone.ReactNativeWebView;
    if (!native && parent === window) return goAlone();
    await new Promise<void>((done) => {
      const patience = setTimeout(() => void goAlone().then(done), PATIENCE);
      const met = (m: ToGame, send: (text: string) => void) => {
        if (m?.zwo !== 'hello' || inApp) return;
        clearTimeout(patience);
        inApp = true;
        // As text, on a computer too: the app measures what it is told before it reads it.
        start((said) => send(json(said)));
        // It may have come so late that the game had gone on by itself: then it changes to what the app says.
        hear({ say: 'theme', hello: m.hello });
        done();
      };
      const here = { zwo: 'here', v: WIRE, sdk: VERSION };
      if (native) {
        phone.zwoHear = (m) => (inApp ? hear(m) : met(m, (text) => native.postMessage(text)));
        native.postMessage(json(here));
        return;
      }
      addEventListener('message', ({ source, ports: [port], data }) => {
        if (source !== parent || !port || inApp) return;
        port.onmessage = (m) => hear(m.data as ToGame);
        met(data as ToGame, (text) => port.postMessage(text));
      });
      parent.postMessage(here, '*');
    });
  };
  const open = () => (opened ??= meet());

  return {
    who: () => hello,
    inApp: () => inApp,
    open,
    tell,
    /** Asks the app, which may ask the person: an answer takes as long as they do. Undefined when it could not be done. */
    async ask(what: string, body?: object): Promise<unknown> {
      await open();
      const id = ++last;
      const { value, error } = await new Promise<ToGame>((done) => {
        asked.set(id, done);
        // The first apps knew this one question, by another name.
        tell(what === 'share' && !hello.caps ? what : 'ask', { id, what, ...body });
      });
      if (error) hint(`"${what}" did not work: ${error}.`);
      return value;
    },
  };
}
export type Line = ReturnType<typeof lineTo>;
