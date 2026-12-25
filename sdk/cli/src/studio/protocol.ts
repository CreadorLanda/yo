import type { Finding, Formats, Kind, Lang, Manifest, Problem } from '../types.ts';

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
};

/** What the page keeps between one day and the next. Only the page knows what is in it. */
export type Saved = Record<string, unknown>;

export type StudioState = {
  lang: Lang;
  version: string;
  project: { name: string; root: string; how: 'folder' | 'build' | 'run'; kind: Kind; manifest: string };
  manifest: Manifest | null;
  round: Round | null;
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
};
export type Patch = Partial<StudioState>;

/** Something that happens once, and is not a state. */
export type Word =
  | { type: 'bye' }
  | { type: 'ran'; text: string; wrong: boolean }
  /** A phone, by its host, asked for a file that is not there. */
  | { type: 'missed'; phone: string; file: string; near?: string };

/** What a finger does on the page of the Studio, for the command line to do again as a real one. */
export type Finger = { type: 'touchStart' | 'touchMove' | 'touchEnd'; points: { x: number; y: number }[] };
