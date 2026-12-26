import type { Round } from '../studio/protocol.ts';
import type { Finding, Manifest, Problem } from '../types.ts';

/** What the page of the Studio does for the command line (studio/driver.ts). Types only: both sides read them. */

export type PhoneSet = {
  theme: string;
  dark: boolean;
  device: 'small' | 'common' | 'iphone' | 'tablet';
  turned: boolean;
  lang: 'pt' | 'en';
  letters: number;
  calm: boolean;
  net: 'good' | 'mobile' | 'bad' | 'none';
  slow: number;
  /** What their character looks like in 3D games, as the person made it: the short text of `player.look`. */
  character: string;
};
export type RoomSeen = {
  me: string;
  host: string | null;
  people: { id: string; name: string; seat: number | null }[];
  state: Record<string, unknown>;
  mine: Record<string, Record<string, unknown>>;
};
export type ScoreSeen = { rank: number; name: string; score: number; me: boolean };
export type PhoneSays = {
  id: number;
  name: string;
  /** Of the page of its game, which is how a frame is found from here. */
  host: string;
  colour: string;
  set: PhoneSet;
  open: boolean;
  /** Which version is on the screen, and which one should be. */
  folder: string;
  wants: string;
  painted: boolean;
  openedIn: number | null;
  trouble: 'late' | 'stuck' | null;
  call: boolean;
  fallen: boolean;
  watches: boolean;
  /** What the game asked to send, waiting for the person. */
  asks: { what: 'share' | 'join' | 'invite'; card?: { title?: string; text?: string; data?: unknown } } | null;
  frames: { fps: number; worst: number; long: number; memory: number | null } | null;
  kept: Record<string, unknown>;
  room: RoomSeen | null;
};
export type LineSaid = {
  n: number;
  level: string;
  text: string;
  times: number;
  phones: number[];
  at?: { file: string; line: number; around?: { line: number; text: string }[] };
};
/** How a world is looked at, for a picture of it. */
export type Seeing = { at: [number, number, number] | null; side: string; far: number | null; high: number | null; dark: boolean };
export type Where = { x: number; y: number; width: number; height: number; scale: number };

export type Driver = {
  /** `alone`: each one opens the game by itself, also one that is played together. */
  phones(count?: number, set?: Partial<PhoneSet>, alone?: boolean): Promise<PhoneSays[]>;
  reset(): Promise<void>;
  scores(id: number, board?: string): ScoreSeen[];
  /** Whether the app says yes by itself when a game asks for a room. */
  together(yes: boolean): void;
  says(id: number): PhoneSays;
  set(id: number, more: Partial<PhoneSet>): void;
  fall(id: number, ms: number): void;
  ring(id: number): void;
  hangUp(id: number): void;
  leave(id: number): void;
  enter(id: number, start?: { from?: string; data?: unknown; room?: boolean } | null): void;
  reload(id: number): void;
  watch(id: number, yes: boolean): void;
  keep(id: number, key: string, value: unknown): void;
  answer(id: number, yes: boolean): unknown;
  touch(id: number, type: 'start' | 'move' | 'end', x: number, y: number): void;
  where(id: number): Where;
  /** How large this page has to be for the phones to be as large as they are. */
  size(): { width: number; height: number };
  lines(since?: number): Promise<LineSaid[]>;
  /** How much of two PNG, in base64, is different, and a picture of where. */
  differs(one: string, other: string): Promise<{ part: number; picture: string | null }>;
  /** A picture of a world of the project, as an address with all of it inside. */
  world(file: string, how: Seeing): Promise<string>;
  studio(): Promise<{ round: Round | null; problems: Problem[]; findings: Finding[] | null; manifest: Manifest | null; busy: boolean }>;
};
