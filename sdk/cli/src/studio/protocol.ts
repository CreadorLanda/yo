import type { Kind } from '../args.ts';
import type { Problem } from '../build.ts';
import type { Lang } from '../lang.ts';
import type { Manifest } from '../project.ts';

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

export type Finding = {
  rule: string;
  level: 'error' | 'warning' | 'hint';
  path?: string;
  line?: number;
  message: { pt: string; en: string };
  fix?: { pt: string; en: string };
};

export type StudioState = {
  lang: Lang;
  version: string;
  project: { name: string; root: string; how: 'folder' | 'build' | 'run'; kind: Kind };
  manifest: Manifest | null;
  round: Round | null;
  /** Something changed and is being put together. */
  busy: boolean;
  problems: Problem[];
  /** Null until the first look is done. */
  findings: Finding[] | null;
  /** Where the pages of the phones come from, with `{phone}` for the host of each. */
  pages: string;
  /** This window was opened by the command line, which can then touch, slow down and photograph each phone. */
  hands: boolean;
};

export type Patch = Partial<StudioState>;
