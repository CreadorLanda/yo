import { dress, mix } from './colors';
import { hearing } from './ears';
import { carried, hint, json, missing, now } from './hint';
import { lineTo, type StandIn, type ToGame } from './line';
import type { Op } from './ops';
import type { Here } from './room';
import type { Can, Card, Get, Insets, Me, Room, Score, Theme, Zwo } from './types';

/** How long, in ms. */
const enum Ms {
  /** A game that never says that it has painted is taken to have, this long after it began. */
  PaintsIn = 1000,
  AliveEvery = 1000,
  /** What a game keeps is told this much later, together, or as soon as nobody looks at the game any more. */
  KeepsEvery = 250,
  TouchesEvery = 40,
  /** A room is there within this of the person saying yes, on a slow network too. */
  RoomWithin = 30000,
}
/** How much. */
const enum Most {
  /** Of one opening. More of them say nothing new. */
  Errors = 20,
  /** Of what is kept, as JSON. */
  Store = 65536,
  Names = 64,
}

/** What the app calls each thing a game asks about, and the permission it takes. */
const NEEDS: { [it in Can]: [ask: string, permission: string] } = {
  player: ['player', 'profile.basic'],
  rooms: ['join', 'rooms'],
  invite: ['invite', 'rooms'],
  leaderboard: ['score', 'leaderboard'],
  share: ['share', 'share'],
};
const KEY = /^[a-z][\w.-]{0,39}$/i;

/** Makes the room out of what the app says of it. An engine keeps it on its own side, in its own language (engine.ts). */
export type RoomOf = (
  here: Here,
  post: (ops: Op[]) => void,
  go: () => void,
) => { room: Room; over: () => boolean; hear: (events: unknown[][]) => void };

export function createZwo(alone: () => Promise<{ standIn: StandIn }>, roomOf: RoomOf): Zwo {
  const ears = hearing();
  let paused = false;
  let colours: { from: string; theme: Theme } | undefined;
  let sides = '';
  let begun = false;
  let painted = false;
  let done = 1;
  let touched = 0;

  const line = lineTo(({ say, room }: ToGame) => {
    if (say === 'theme') wear();
    else if (say) {
      // `look` is another character, and no news of a pause: the game asks who plays again.
      if (say !== 'look' && (paused = say === 'pause')) tellKept();
      ears.tell(say);
    }
    if (room) inRoom(room);
  }, alone);
  const { open, tell, ask, who } = line;

  // ---- how it looks

  const theme = () => {
    const { dark, main } = who().theme;
    // Letters of another size are another look too, for a game that draws them itself.
    const from = main + dark + letters();
    if (colours?.from !== from) colours = { from, theme: dress(main, dark) };
    return colours.theme;
  };
  const insets = (): Insets => {
    const [top, right, bottom, left] = who().insets;
    return { top, right, bottom, left };
  };
  const letters = () => who().letters ?? 1;
  /** The same for a page made with CSS: `var(--zwo-ground)`, `var(--zwo-on-main)`, `var(--zwo-top)`. */
  const wear = () => {
    const [was, were] = [colours, sides];
    const all = { ...theme(), ...insets(), letters: letters() };
    sides = who().insets.join();
    for (const [name, value] of Object.entries(all))
      document.documentElement.style.setProperty(
        `--zwo-${name.replace('M', '-m')}`,
        name in insets() ? `${value}px` : `${value}`,
      );
    if (!begun) return;
    if (colours !== was) ears.tell('theme');
    if (sides !== were) ears.tell('insets');
  };

  // ---- the room

  let table: ReturnType<RoomOf> | undefined;
  let joining: Promise<Room | null> | null = null;
  let arriving: ((room: Room | null) => void) | null = null;
  const inRoom = (events: unknown[][]) => {
    const at = events.findIndex(([kind]) => kind === 'here');
    if (arriving && at >= 0) {
      table = roomOf(
        events[at][1] as Here,
        (ops) => tell('room', { do: ops }),
        () => void ask('leave'),
      );
      arriving(table.room);
      arriving = null;
      events = events.slice(at + 1);
    }
    table?.hear(events);
  };
  const join = async () => {
    if (table && !table.over()) return table.room;
    const came = new Promise<Room | null>((r) => (arriving = r));
    if (!(await can('rooms')) || !(await ask('join'))) return null;
    setTimeout(() => arriving?.(null), Ms.RoomWithin);
    return came;
  };

  // ---- what the app is told by itself

  const paint = () => {
    if (!painted) requestAnimationFrame(() => tell('painted'));
    painted = true;
  };
  const paintsSoon = () => begun && setTimeout(() => done === 1 && paint(), Ms.PaintsIn);

  const errors = new Set<string>();
  const broke = (message: string, error?: { stack?: string }) => {
    if (errors.size >= Most.Errors || errors.has(message)) return;
    errors.add(message);
    tell('error', { message, stack: error?.stack?.slice(0, 2000) });
  };
  // On a server, where some tools read a game before a browser does, there is no window.
  if (typeof window !== 'undefined') {
    const { addEventListener: on } = window;
    on('error', ({ message, error }) => broke(message, error as Error));
    on('unhandledrejection', ({ reason }) => broke(String((reason as Error)?.message ?? reason), reason as Error));
    on('pagehide', () => tellKept());
  }

  // ---- what is kept

  const changed = new Set<string>();
  const box = () => (who().store ??= {});
  const tellKept = () => {
    changed.forEach((key) => tell('store', { key, value: box()[key] }));
    changed.clear();
  };
  const put = (key: string, value?: unknown) => {
    box()[key] = value;
    if (value === undefined) delete box()[key];
    // A game that keeps something in every frame would use up what the app hears.
    if (!changed.size) setTimeout(tellKept, Ms.KeepsEvery);
    changed.add(key);
  };
  const keep = (key: string, value: unknown) => {
    const where = `zwo.storage.set("${key}", …)`;
    const text = carried(value, Most.Store, where);
    if (!text) return false;
    // A copy: what the game goes on changing is not what was kept.
    const all = { ...box(), [key]: JSON.parse(text) as unknown };
    const fits = KEY.test(key) && Object.keys(all).length <= Most.Names && json(all).length <= Most.Store;
    if (fits) put(key, all[key] ?? undefined);
    else hint(`${where} did nothing: at most 64 names of 40 letters, and 64 KB.`);
    return fits;
  };

  const has = (it: Can) => {
    const { caps, share } = who();
    return caps ? caps.includes(NEEDS[it][0]) : it === 'share' && share !== false;
  };
  const tried = new Set<Can>();
  /** Whether something works here. If not, or if in the app it would not, there is a word in the console, once. */
  const can = async (it: Can) => {
    await open();
    if (!tried.has(it) && (!has(it) || !line.inApp())) void missing(`zwo.${it}`, NEEDS[it][1], has(it));
    tried.add(it);
    return has(it);
  };

  return {
    async ready() {
      await open();
      if (begun) return;
      wear();
      begun = true;
      tell('alive');
      setInterval(tell, Ms.AliveEvery, 'alive');
      paintsSoon();
    },
    get inApp() {
      return line.inApp();
    },
    get theme() {
      return theme();
    },
    get insets() {
      return insets();
    },
    get lang() {
      return who().lang;
    },
    get pt() {
      return /^pt/i.test(who().lang);
    },
    get calm() {
      return who().calm;
    },
    get letters() {
      return letters();
    },
    get paused() {
      return paused;
    },
    get start() {
      return who().start;
    },
    can: has,

    async player(how) {
      const it = (await can('player')) && ((await ask('player', how)) as (Me & { avatar?: string }) | undefined);
      const { id, name = who().name, avatar, look } = it || ({} as Partial<Me & { avatar?: string }>);
      return { id: id ?? 'me', name: name || 'Player', avatarUrl: avatar, look };
    },
    rooms: {
      join: () => (joining ??= join().finally(() => (joining = arriving = null))),
    },
    leaderboard: {
      submit: async (result) =>
        ((await can('leaderboard')) && ((await ask('score', result)) as { best: number; rank?: number })) || null,
      top: async (which) => ((await can('leaderboard')) && ((await ask('scores', which)) as Score[])) || [],
    },
    storage: {
      get: ((key: string, other?: unknown) => (key in {} ? null : box()[key]) ?? other) as Get,
      set: keep,
      remove: (key) => put(key),
      keys: () => Object.keys(box()),
    },
    invite: async () => (await can('invite')) && (await ask('invite')) === true,
    share: async (card: Card) => (await can('share')) && (await ask('share', { card })) === true,
    exit() {
      tellKept();
      tell('exit');
    },

    haptic(kind) {
      // A game that asks in every frame would use up what the app hears in a second.
      if (now() < touched) return;
      touched = now() + Ms.TouchesEvery;
      tell('haptic', { kind });
    },
    progress(much) {
      const next = Math.min(1, Math.max(0, much || 0));
      if (next === done || (next < 1 && Math.abs(next - done) < 0.01)) return;
      done = next;
      tell('progress', { done });
      paintsSoon();
    },
    painted(gl) {
      // Reading one point back makes this wait for the graphics card, which is still at work when a call returns.
      if (!painted) gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      paint();
    },
    on: ears.on,
    mix,
  };
}
