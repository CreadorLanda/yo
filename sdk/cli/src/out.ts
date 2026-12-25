import { stripVTControlCharacters } from 'node:util';

type Stream = { write(text: string): unknown; isTTY?: boolean; columns?: number };

/** Whether a stream takes colour. What the person says with NO_COLOR or FORCE_COLOR wins over what it is. */
export function takesColour(stream: Pick<Stream, 'isTTY'>, env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NO_COLOR) return false;
  if (env.FORCE_COLOR !== undefined) return env.FORCE_COLOR !== '0';
  return !!stream.isTTY && env.TERM !== 'dumb';
}

const wide = (env: NodeJS.ProcessEnv) => /truecolor|24bit/i.test(env.COLORTERM ?? '') || !!env.WT_SESSION;

/**
 * The ink of the command line: one violet that reads on a light terminal and on
 * a dark one, and the gold of the thread, which is only ever the thread.
 */
export function inks(on: boolean, env: NodeJS.ProcessEnv = process.env) {
  const paint = (open: string, close: string) => (text: string) => (on ? `\x1b[${open}m${text}\x1b[${close}m` : text);
  const colour = (rgb: string, near: number) => paint(wide(env) ? `38;2;${rgb}` : `38;5;${near}`, '39');
  return {
    bold: paint('1', '22'),
    soft: paint('2', '22'),
    violet: colour('122;92;255', 99),
    gold: colour('224;160;8', 178),
    red: colour('214;48;60', 167),
    amber: colour('196;120;10', 172),
    green: colour('16;150;104', 35),
  };
}
export type Inks = ReturnType<typeof inks>;

/** As wide as it is seen: no colours counted, and wide letters count twice. */
export function widthOf(text: string): number {
  let n = 0;
  for (const c of stripVTControlCharacters(text)) {
    const at = c.codePointAt(0)!;
    if ((at >= 0x300 && at <= 0x36f) || at === 0x200d || (at >= 0xfe00 && at <= 0xfe0f)) continue;
    n += at >= 0x1100 && /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|\p{Extended_Pictographic}/u.test(c) ? 2 : 1;
  }
  return n;
}

/** Words that wrap at `width`, each line after the first moved in by `indent`. */
export function wrap(text: string, width: number, indent = ''): string {
  const lines: string[] = [];
  for (const line of text.split('\n')) {
    let now = '';
    for (const word of line.split(' ')) {
      if (now && widthOf(now) + 1 + widthOf(word) > width) {
        lines.push(now);
        now = word;
      } else now = now ? `${now} ${word}` : word;
    }
    lines.push(now);
  }
  return lines.join(`\n${indent}`);
}

/** Columns as wide as the longest of each. The last one is left as it is. */
export function columns(rows: readonly (readonly string[])[], gap = 3): string[] {
  const widths: number[] = [];
  for (const row of rows) row.forEach((cell, i) => (widths[i] = Math.max(widths[i] ?? 0, widthOf(cell))));
  return rows.map((row) =>
    row
      .map((cell, i) => (i === row.length - 1 ? cell : cell + ' '.repeat(widths[i] - widthOf(cell) + gap)))
      .join('')
      .trimEnd(),
  );
}

/** How long something took or how much it weighs, in the way a person says it. */
export const bytes = (n: number, lang: string): string => {
  const say = (v: number, unit: string) => `${v.toLocaleString(lang, { maximumFractionDigits: v < 10 ? 1 : 0 })} ${unit}`;
  if (n < 1000) return say(n, 'B');
  if (n < 1000 * 1024) return say(n / 1024, 'KB');
  return say(n / 1024 / 1024, 'MB');
};
export const seconds = (ms: number, lang: string): string =>
  ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toLocaleString(lang, { maximumFractionDigits: 1 })} s`;

/** The thread, as far as it has been drawn: a knot, and what is still to come. */
export function threadBar(done: number, width: number, ink: Inks): string {
  const at = Math.round(Math.min(1, Math.max(0, done)) * (width - 1));
  return ink.gold('━'.repeat(at) + '◆') + ink.soft('┄'.repeat(width - 1 - at));
}

export type Step = { name: string; state: 'done' | 'now' | 'broken' | 'next' };
/** A way with its knots, such as that of a version to the gallery. The thread breaks where it stopped. */
export function threadSteps(steps: readonly Step[], ink: Inks): string[] {
  const knot = { done: ink.gold('◆'), now: ink.gold('◈'), broken: ink.red('✕'), next: ink.soft('◇') };
  return steps.map((s, i) => {
    const line = i ? (steps[i - 1].state === 'done' && s.state !== 'next' ? ink.gold('│') : ink.soft('┊')) : null;
    const name = s.state === 'next' ? ink.soft(s.name) : s.state === 'now' ? ink.bold(s.name) : s.name;
    return `${line ? `  ${line}\n` : ''}  ${knot[s.state]}  ${name}`;
  });
}

/** Everything a command says. In JSON it says one thing, at the end, and the rest is kept quiet. */
export class Out {
  readonly ink: Inks;
  readonly live: boolean;
  private drawn = false;
  constructor(
    readonly json: boolean,
    private readonly to: Stream = process.stdout,
    private readonly err: Stream = process.stderr,
    env: NodeJS.ProcessEnv = process.env,
  ) {
    this.ink = inks(!json && takesColour(to, env), env);
    this.live = !json && !!to.isTTY && env.TERM !== 'dumb' && !env.CI;
  }
  get width(): number {
    return Math.min(100, this.to.columns ?? 80);
  }
  say(text = ''): void {
    if (this.json) return;
    this.wipe();
    this.to.write(`${text}\n`);
  }
  /** A line that is written over by the next one. Where nobody watches, nothing is said. */
  now(text: string): void {
    if (!this.live) return;
    this.wipe();
    this.to.write(text);
    this.drawn = true;
  }
  wipe(): void {
    if (!this.drawn) return;
    this.to.write('\r\x1b[2K');
    this.drawn = false;
  }
  /** To the side, also in JSON: what is wrong is never lost. */
  warn(text: string): void {
    this.wipe();
    this.err.write(`${text}\n`);
  }
  /** The one answer of `--json`. */
  answer(value: object): void {
    if (this.json) this.to.write(`${JSON.stringify(value, null, 2)}\n`);
  }
}
