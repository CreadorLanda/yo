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
