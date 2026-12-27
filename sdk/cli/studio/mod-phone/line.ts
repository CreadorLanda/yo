/**
 * What the Studio and the phone of a mod say to each other, over `postMessage`. The
 * page of a phone (main.tsx) is a whole screen: a chat with the mod in it, and one
 * engine. Between phones there is only the Studio, so a slow network is slow for
 * them too.
 */
import type { Answered, Asked, Entry, Level, Offers, Placed } from '@/data/mods/host';
import type { EngineEnd } from '@/data/mods/engine/engine';

export type Who = { id: string; name: string; /** A `data:` address. */ avatar?: string };
export type Script = {
  id: string;
  release: string;
  name: string;
  icon?: string;
  /** As it was put together: one module, with `@zwosocial/mod/*` outside. */
  source: string;
  /** What is in `resources/`, with the size of each picture ([0, 0] for a sound), and the address of that folder. */
  files: Record<string, [width: number, height: number]>;
  at: string;
  permissions: string[];
  kept: Record<string, unknown>;
};
export type Look = {
  theme: string;
  dark: boolean;
  lang: 'pt' | 'en';
  letters: number;
  calm: boolean;
  /** What the bar of the phone takes above, and the line of an iPhone below. */
  safe?: [top: number, bottom: number];
};
export type Place = { chat: { id: string; kind: 'direct' | 'group'; name: string }; me: string; people: Who[] };
export type Message = { id: string; from: string; text: string; at: number; type?: string; data?: unknown };
/** What this person said to each question. What is not here is asked. */
export type Allowed = Record<string, boolean>;

export type ToPhone =
  | { do: 'load'; script: Script; look: Look; place: Place; allowed: Allowed; messages: Message[]; shared: Placed[] }
  /** The same phone with a new script. It goes back to the page it was on. */
  | { do: 'reload'; script: Script }
  | { do: 'look'; look: Look }
  | { do: 'place'; place: Place }
  | { do: 'allow'; allowed: Allowed }
  /** Actions on what is shared, in their order. `from`: how things were before them, for whoever comes late. */
  | { do: 'shared'; list: Placed[]; from?: { upto: number; states: Record<string, unknown> } }
  /** This one did not leave the phone: it is taken back. */
  | { do: 'lost'; k: string }
  | { do: 'message'; message: Message }
  | { do: 'reply'; id: number; value: Answered }
  | { do: 'reply'; id: number; error: 'offline' | 'denied' | 'limit'; words: string }
  /** As a finger would: for a test, and for an agent. */
  | { do: 'press'; button: string }
  | { do: 'command'; name: string; words: string }
  | { do: 'screen'; id: string }
  | { do: 'clear' };

export type FromPhone =
  | { say: 'ready' }
  | { say: 'offers'; offers: Offers }
  /** The mod runs, this long after its script came. */
  | { say: 'up'; ms: number }
  | { say: 'over'; why: EngineEnd; detail: string }
  /** A stack names `main.js:line:column` of the script that was given. */
  | { say: 'log'; level: Level; text: string }
  | { say: 'send'; message: Message }
  | { say: 'shared'; entry: Entry }
  | { say: 'keep'; key: string; value: unknown }
  /** The picture of a canvas took this long, from being asked for to being there. */
  | { say: 'frame'; ms: number }
  /** Twice a second while it runs: bytes, and the share of a processor. */
  | { say: 'health'; memory: number; busy: number; nodes: number }
  | { say: 'net'; id: number; request: Asked }
  | { say: 'allowed'; permission: string; yes: boolean };
