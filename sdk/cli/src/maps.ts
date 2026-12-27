import path from 'node:path';
import { linesAround } from './build.ts';
import type { Spot, Step } from './types.ts';

type Mark = { column: number; source: number; line: number; from: number };
type Read = { sources: string[]; texts: (string | null)[]; lines: Mark[][] };

const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const VALUE = new Map([...DIGITS].map((c, i) => [c, i]));

/** The marks of a source map, line by line. The numbers in it are each told from the one before. */
export function readMap(text: string): Read | null {
  let raw: { sources?: string[]; sourcesContent?: (string | null)[]; mappings?: string };
  try {
    raw = JSON.parse(text) as typeof raw;
  } catch {
    return null;
  }
  if (typeof raw?.mappings !== 'string' || !Array.isArray(raw.sources)) return null;
  const now = [0, 0, 0, 0, 0];
  const lines = raw.mappings.split(';').map((line) => {
    now[0] = 0;
    const marks: Mark[] = [];
    for (const part of line.split(',')) {
      if (!part) continue;
      let field = 0;
      let value = 0;
      let shift = 0;
      for (const c of part) {
        const digit = VALUE.get(c) ?? 0;
        value += (digit & 31) << shift;
        shift += 5;
        if (digit & 32) continue;
        now[field++] += value & 1 ? -(value >> 1) : value >> 1;
        value = shift = 0;
      }
      if (field >= 4) marks.push({ column: now[0], source: now[1], line: now[2], from: now[3] });
    }
    return marks.sort((a, b) => a.column - b.column);
  });
  return { sources: raw.sources, texts: raw.sourcesContent ?? [], lines };
}

/** Where a place in a file that was put together was written. Lines and columns count from one. */
export function trace(map: Read, line: number, column: number): Spot | null {
  const marks = map.lines[line - 1];
  if (!marks?.length) return null;
  let [low, high] = [0, marks.length - 1];
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (marks[mid].column <= column - 1) low = mid;
    else high = mid - 1;
  }
  const mark = marks[low];
  const file = map.sources[mark.source];
  if (file === undefined) return null;
  const text = map.texts[mark.source];
  return { file, line: mark.line + 1, column: mark.from + 1, ...(typeof text === 'string' ? { around: linesAround(text, mark.line + 1) } : {}) };
}

/**
 * The steps of a stack, as each browser writes it:
 * `    at name (http://host/file.js:1:2)`, or `name@http://host/file.js:1:2`. The
 * engine of mods knows no addresses, and writes `main.js:1:2`.
 */
export function readStack(stack: string): Step[] {
  const steps: Step[] = [];
  for (const line of stack.split('\n').slice(0, 60)) {
    const m = /^\s*(?:at\s+(?:async\s+)?)?(?:(.*?)(?:\s+\(|@))?((?:https?|blob):[^\s()]+?|[\w./-]+\.m?js):(\d+):(\d+)\)?\s*$/.exec(line);
    if (m) steps.push({ ...(m[1] ? { name: m[1].replace(/^(?:async|new)\s+/, '') } : {}), at: m[2], line: Number(m[3]), column: Number(m[4]) });
  }
  return steps;
}

/** The source maps of one package, read when they are first needed. */
export class Maps {
  private readonly read = new Map<string, Read | null>();
  constructor(
    private readonly texts: ReadonlyMap<string, string>,
    /** Where what was put together would lie, from the root of the project: the names in a map start there. */
    private readonly from: string,
  ) {}

  spot(file: string, line: number, column: number): Spot | null {
    if (!this.read.has(file)) this.read.set(file, readMap(this.texts.get(file) ?? ''));
    const map = this.read.get(file);
    const spot = map ? trace(map, line, column) : null;
    return spot && { ...spot, file: path.posix.normalize(path.posix.join(this.from, path.posix.dirname(file), spot.file)) };
  }

  /** The same steps, with where each was written. */
  steps(stack: string): Step[] {
    return readStack(stack).map((step) => {
      const file = /\/g\/[^/]+\/[^/]+\/([^?#]+)/.exec(step.at)?.[1] ?? (/^[\w./-]+$/.test(step.at) ? step.at : undefined);
      const spot = file ? this.spot(decodeURIComponent(file), step.line, step.column) : null;
      return { ...step, at: file ?? step.at, ...(spot ? { spot } : {}) };
    });
  }
}

/** The library a file belongs to, or null when the person wrote it. The SDKs that the command line carries are libraries too. */
export function libraryOf(file: string): string | null {
  const name = /(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)\/(?!.*\/node_modules\/)/.exec(file)?.[1];
  if (name) return name;
  const carried = /(?:^|\/)packages\/(games|mod)\/dist\//.exec(file)?.[1];
  return carried && file.startsWith('..') ? `@zwosocial/${carried}` : null;
}
export const isOwn = (spot: Spot | undefined): boolean => !!spot && !libraryOf(spot.file);
