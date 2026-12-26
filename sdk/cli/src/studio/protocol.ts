import type { Finding, Formats, Kind, Lang, Manifest, Problem, Sending } from '../types.ts';

/** What the command line and the page of the Studio say to each other. Types only: both sides read them. */

/** One package that can be opened. Another one each time something in it changed. */
export type Round = {
  n: number;
  /** The folder of its files, on the port of the pages: `/g/<id>/<hash>-<rules>/`. */
  folder: string;
  entry: string;
  hash: string;
  size: number;
  files: number;
  /** From the change being heard to the package being ready. */
  ms: number;
  /** For a mod: its script, and what is in its folder of pictures and sounds, with the size of each. */
  mod?: { entry: string; resources: string; files: Record<string, [width: number, height: number]> };
  /**
   * For a game with worlds: which ones went into it, and a hash of everything else that did. While `rest` is the same, only
   * the worlds changed, and a phone that is open can take what is new in them and go on.
   */
  worlds?: { files: string[]; rest: string };
  /** For a theme: the pictures of the package, which it can put behind a chat or in the place of an icon. */
  pictures?: string[];
};

/** A world file of the project, and which text it has now. */
export type WorldSeen = { file: string; hash: string };

/** The real phone of whoever makes it, on this same project (contract, 4.6). */
export type Device = {
  /** `opens`: a session is being asked for. `sends`: what was saved is on its way. */
  step: 'opens' | 'sends' | 'ready' | 'broke';
  /** What the phone opens. */
  link: string;
  /** It was opened there. */
  seen: boolean;
  /** How many versions it got. */
  turn: number;
  why?: string;
};
/** What that phone tells of the game: the same that the phones on this screen do. */
export type DeviceSaid =
  | { kind: 'line'; level: 'debug' | 'log' | 'info' | 'warn' | 'error'; text: string; stack?: string; folder?: string }
  | { kind: 'frames'; fps: number; worst: number; long: number; memory?: number };

/** What the page keeps between one day and the next. Only the page knows what is in it. */
export type Saved = Record<string, unknown>;

export type StudioState = {
  lang: Lang;
  version: string;
  project: { name: string; root: string; how: 'folder' | 'build' | 'run'; kind: Kind; manifest: string };
  manifest: Manifest | null;
  round: Round | null;
  /** The worlds of the project, also when it does not build. */
  worlds: WorldSeen[];
  /** People hang from edges in this game, and so get higher than a jump. */
  hangs: boolean;
  /** Models of its author that a world can have in it, as `my.casa`. */
  models: string[];
  /** Something changed and is being put together, and it is taking long enough to say so. */
  busy: boolean;
  problems: Problem[];
  /** Null until the first look is done. */
  findings: Finding[] | null;
  formats: Formats | null;
  /** The port that the pages of the phones come from. */
  pages: number;
  saved: Saved | null;
  /** How many phones were asked for, if it was said. */
  phones: number | null;
  /** Who this computer is signed in as, once that was needed. */
  account: { handle: string; name: string } | null;
  /** This computer asks to be let in, and this is what the phone has to see. */
  login: { code: string; link: string; until: number } | null;
  device: Device | null;
  /** Something is on its way to the server. */
  sending: Sending | null;
};
export type Patch = Partial<StudioState>;

/** Something that happens once, and is not a state. */
export type Word =
  | { type: 'bye' }
  | { type: 'ran'; text: string; wrong: boolean }
  /** A phone, by its host, asked for a file that is not there. */
  | { type: 'missed'; phone: string; file: string; near?: string }
  | { type: 'device'; said: DeviceSaid };

/** What a finger does on the page of the Studio, for the command line to do again as a real one. */
export type Finger = { type: 'touchStart' | 'touchMove' | 'touchEnd'; points: { x: number; y: number }[] };
