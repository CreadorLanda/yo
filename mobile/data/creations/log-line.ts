/** What is said to the computer of whoever makes something, as the probe says it, each with when it was said, in ms (docs/tech/creators.md, section 4.6). Pure. */
export type LogLine =
  | { type: 'log'; at: number; level: string; text: string; stack?: string }
  | { type: 'frames'; at: number; fps: number; worst: number; long: number; memory?: number };

const LINES_MOST = 200;
/** Well under the 64 KB that the server takes, since letters with accents weigh more. */
const LETTERS_MOST = 30_000;

const weigh = (l: LogLine) => (l.type === 'log' ? l.text.length + (l.stack?.length ?? 0) : 0) + 90;

/** As many lines as fit in one go, and always at least one. */
export function handful(lines: readonly LogLine[]): readonly LogLine[] {
  let letters = 0;
  let n = 0;
  while (n < lines.length && n < LINES_MOST && (letters += weigh(lines[n])) <= LETTERS_MOST) n++;
  return lines.slice(0, Math.max(1, n));
}
