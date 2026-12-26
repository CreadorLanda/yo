/** Shapes that the command line and the page of the Studio both use. Nothing is imported here, so either can read it. */

export const KINDS = ['game', 'mod', 'theme', 'filter'] as const;
export type Kind = (typeof KINDS)[number];
export type Lang = 'pt' | 'en';

/** What a manifest says, before anybody has checked it: every field may be anything. */
export type Manifest = Record<string, unknown> & { id?: unknown; name?: unknown; release?: unknown; kind?: unknown };

type Around = { line: number; text: string }[];

/** Something wrong in a file that its author wrote, with the lines around it. */
export type Problem = {
  level: 'error' | 'warning';
  text: string;
  file?: string;
  line?: number;
  column?: number;
  length?: number;
  around?: Around;
  notes?: string[];
};

/** A place in a file that its author wrote. */
export type Spot = { file: string; line: number; column: number; around?: Around };
/** One step of a stack: where it ran and, when that is known, where it was written. */
export type Step = { name?: string; at: string; line: number; column: number; spot?: Spot };

export type Both = { pt: string; en: string };

/** A knot on the way of a version to the gallery. */
export type WayStep = { name: string; state: 'done' | 'now' | 'broken' | 'next' };
/** How far a version is on its way to the server. */
export type Sending = {
  /** `asks`: what the server lacks. `sends`: on its way. `checks`: the server looks at it. */
  step: 'asks' | 'sends' | 'checks';
  /** Bytes of what the server did not have. */
  sent: number;
  total: number;
  /** The line fell, and it is being tried again. */
  waits: boolean;
};

/** One thing that the check of the server has to say (server/internal/platform/creations/findings.go). */
export type Finding = {
  rule: string;
  /** `error`: it is refused. `warning`: a reviewer looks at it. `hint`: it would be better. */
  level: 'error' | 'warning' | 'hint';
  path: string;
  line: number;
  message: Both;
  fix: Both;
  /** Where its author wrote what was found, when it was put together from something else. */
  spot?: Spot;
  /** The library it came with, when it was not written in this project. */
  library?: string;
};
export type Report = { kind: Kind | ''; manifest: Manifest | null; hash: string; size: number; findings: Finding[] };

type Limits = { files: number; all: number; one: number; script: number };
/** What a creation may be, as the server says it. No list of it is written again anywhere here. */
export type Formats = {
  kinds: Kind[];
  manifests: Record<Kind, string>;
  categories: Record<Kind, string[]>;
  permissions: { name: string; kinds: Kind[]; means: Both }[];
  limits: Record<Kind, Limits>;
  files: Record<Kind, string[]>;
  ages: string[];
  engines: string[];
  orientations: string[];
  hues: string[];
  schemes: string[];
  fields: Record<string, number>;
  theme: Record<string, string[]>;
};
