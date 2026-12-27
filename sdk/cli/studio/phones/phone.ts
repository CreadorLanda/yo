import { putInBox } from '@/data/web-games/bridge';
import type { WebPlay } from '@/data/web-games/model';
import type { Round } from '../../src/studio/protocol.ts';
import { host } from '../host.ts';
import type { Said } from '../said.ts';
import { store, type Store } from '../store.ts';
import { screenOf, type DeviceId, type Screen } from './devices.ts';
import type { NetId } from './net.ts';
import { NAMES } from './people.ts';
import type { ThemeId } from './themes.ts';

/** How a phone is set, by the person it belongs to or by whoever is trying the game. */
export type Set = {
  theme: ThemeId;
  dark: boolean;
  device: DeviceId;
  turned: boolean;
  lang: 'pt' | 'en';
  letters: number;
  calm: boolean;
  net: NetId;
  /** How many times slower than this computer its processor is. */
  slow: number;
  /** What their character looks like in 3D games, as the person made it: the short text of `player.look`. */
  character: string;
};

/**
 * What the app would say of it. `late`: its first picture never came. `stuck`: it
 * was playing, and has gone quiet.
 */
export type Trouble = 'late' | 'stuck';

/** What a game was opened with: somebody's play, or a table where people already are. */
export type Start = { from?: string; data?: unknown; room?: boolean };
/** What the game asks for and only the person can give. */
export type Asked = { id: number; what: 'share'; play: WebPlay } | { id: number; what: 'join' | 'invite' };
/** What came to the chat while this person was in the game. */
export type Got = { from: string; play?: WebPlay };

export type Now = {
  /** The app is on the game, and not back in the chat. */
  open: boolean;
  /** Its first picture is there. */
  painted: boolean;
  /** From the address being given to that picture, in ms. */
  openedIn: number | null;
  trouble: Trouble | null;
  /** How much of itself it says that it has loaded, while that is not all. */
  loads: number | null;
  /** A call: it rings, or it was answered and lies over the game. */
  call: 'rings' | 'on' | null;
  /** Until when it has no network, if it fell. */
  fallen: number | null;
  watches: boolean;
  /** The game draws people as they made themselves. */
  draws: boolean;
  asked: Asked | null;
  start: Start | null;
  got: Got | null;
};

/** Whether this browser finds a host for each phone. Safari asks the system, which may not know them. */
let ownHosts = true;
export async function findHosts(): Promise<void> {
  ownHosts = await fetch(`http://p1.localhost:${host.get().pages}/here`)
    .then((r) => r.ok)
    .catch(() => false);
}
/** Where a page comes from, for a phone. Each has a host, and with it a process: one that hangs leaves the others alone. */
export const addressOf = (at: string, path: string): string => `http://${ownHosts ? at : '127.0.0.1'}:${host.get().pages}${path}`;

/**
 * One phone on the table: whose it is, how it is set, and what it runs. What that
 * is, and what goes around it, is said by its kind (studio/stages). It knows
 * nothing of how it is drawn.
 */
export abstract class Phone {
  readonly set: Store<Set>;
  readonly now: Store<Now>;
  /** What is kept on this phone. */
  readonly box: Store<{ all: Record<string, unknown> }>;
  readonly name: string;
  protected place: HTMLElement | null = null;
  protected round: Round | null = null;
  /** Set by whoever keeps the console, and the line of frames. */
  tellsConsole: ((said: Said) => void) | null = null;
  tellsFrames: ((said: Extract<Said, { kind: 'frames' }>) => void) | null = null;
  private back: ReturnType<typeof setTimeout> | undefined;

  constructor(
    readonly id: number,
    first: Set,
    box: Record<string, unknown>,
    start: Start | null,
  ) {
    this.name = NAMES[id - 1];
    this.set = store(first);
    this.box = store({ all: box });
    this.now = store<Now>({
      open: true,
      painted: false,
      openedIn: null,
      trouble: null,
      loads: null,
      call: null,
      fallen: null,
      watches: false,
      draws: false,
      asked: null,
      start,
      got: null,
    });
    let was = first;
    this.set.hear(() => {
      const before = was;
      was = this.set.get();
      this.changed(was, before);
      if (was.net !== before.net) this.linked(this.reached);
    });
  }

  /** A world that it may be in was changed by whoever makes it. Only a game has worlds. */
  world(_file: string, _text: string): void {}
  /** Another package, where only the worlds are others: what is open goes on, and the next page is of this one. */
  renew(round: Round): void {
    this.round = round;
  }

  get screen(): Screen {
    const { device, turned } = this.set.get();
    return screenOf(device, turned);
  }
  /** Where its page comes from, which is how the command line knows it. */
  abstract get host(): string;
  /** Where the version that it is showing comes from. Nothing, while it shows none. */
  abstract get folder(): string;
  protected abstract load(): void;
  /** Another theme, size, language or speed. */
  protected abstract changed(next: Set, before: Set): void;
  /** The network came back, went away, or is another one. */
  protected abstract linked(reached: boolean): void;

  /** The element that its pages are put in. */
  mount(place: HTMLElement | null): void {
    this.place = place;
    if (place && this.round && !this.folder && this.now.get().open) this.load();
  }
  /** There is a package to run: the first, or a newer one. */
  run(round: Round | null): void {
    if (!round || round.folder === this.round?.folder) return;
    this.round = round;
    if (this.now.get().open) this.load();
  }
  again(): void {
    if (this.now.get().open) this.load();
  }
  /** Changes by hand what is kept. It is read the next time that the thing opens. */
  keeps(key: string, value: unknown): void {
    const all = putInBox(this.box.get().all, key, value);
    if (all) this.box.set({ all });
  }

  /** Loses the network for a while, as in a lift. */
  fall(ms: number): void {
    clearTimeout(this.back);
    this.now.set({ fallen: Date.now() + ms });
    this.linked(false);
    this.back = setTimeout(() => {
      this.now.set({ fallen: null });
      this.linked(this.reached);
    }, ms);
  }
  /** Whether anything gets to it now. */
  get reached(): boolean {
    return this.now.get().fallen === null && this.set.get().net !== 'none';
  }

  // What only some kinds have.
  sounds(_yes: boolean): void {}
  ring(): void {}
  hangUp(): void {}
  watch(_yes: boolean): void {}
  leave(): void {}
  enter(_start: Start | null = null): void {}
  answer(_yes: boolean): WebPlay | null {
    return null;
  }
  gets(_got: Got): void {}
  touched(_type: 'start' | 'move' | 'end', _x: number, _y: number): void {}

  close(): void {
    clearTimeout(this.back);
  }
}
