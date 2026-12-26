import { emitKeypressEvents } from 'node:readline';
import type { Inks } from './out.ts';
import { widthOf } from './out.ts';

/** The person pressed Ctrl+C instead of answering. */
export class Left extends Error {}

type Key = { name?: string; ctrl?: boolean; sequence?: string };
type In = NodeJS.ReadStream;
type Terminal = { in: In; out: NodeJS.WriteStream; ink: Inks };

export const canAsk = (from: In = process.stdin, to: NodeJS.WriteStream = process.stdout): boolean => !!from.isTTY && !!to.isTTY && !process.env.CI;

/** Hears keys one by one until `f` says that it is over. */
function keys<T>({ in: from, out }: Terminal, f: (key: Key, text: string, done: (v: T) => void) => void): Promise<T> {
  return new Promise<T>((yes, no) => {
    emitKeypressEvents(from);
    from.setRawMode(true);
    from.resume();
    out.write('\x1b[?25l');
    const end = () => {
      from.off('keypress', hear);
      from.setRawMode(false);
      from.pause();
      out.write('\x1b[?25h');
    };
    const hear = (text: string | undefined, key: Key) => {
      if (key.ctrl && key.name === 'c') {
        end();
        return no(new Left());
      }
      f(key, text ?? '', (v) => {
        end();
        yes(v);
      });
    };
    from.on('keypress', hear);
  });
}

export type Choice = { name: string; more?: string };

/** One of a few, with the arrows, by its number or by the letter it begins with. What was chosen stays written. */
export async function choose(terminal: Terminal, question: string, choices: readonly Choice[], first = 0): Promise<number> {
  const { out, ink } = terminal;
  const wide = Math.max(...choices.map((c) => widthOf(c.name)));
  const room = Math.max(20, (out.columns ?? 80) - wide - 10);
  const cut = (s: string) => (widthOf(s) > room ? `${s.slice(0, room - 1)}…` : s);
  let at = first;
  const line = (c: Choice, i: number) =>
    `  ${i === at ? ink.violet('❯') : ' '} ${i === at ? ink.bold(c.name) : c.name}${c.more ? `${' '.repeat(wide - widthOf(c.name) + 3)}${ink.soft(cut(c.more))}` : ''}`;
  const draw = (again: boolean) => out.write(`${again ? `\x1b[${choices.length}A` : ''}${choices.map((c, i) => `\x1b[2K${line(c, i)}\n`).join('')}`);
  out.write(`\n  ${ink.bold(question)}\n\n`);
  draw(false);
  const chosen = await keys<number>(terminal, (key, text, done) => {
    if (key.name === 'return') return done(at);
    const number = Number(text);
    if (key.name === 'down' || text === 'j') at = (at + 1) % choices.length;
    else if (key.name === 'up' || text === 'k') at = (at + choices.length - 1) % choices.length;
    else if (text && number >= 1 && number <= choices.length) at = number - 1;
    else if (/^\p{L}$/u.test(text)) {
      const next = [...choices.keys()]
        .map((i) => (at + 1 + i) % choices.length)
        .find((i) => choices[i].name.toLowerCase().startsWith(text.toLowerCase()));
      if (next !== undefined) at = next;
    }
    draw(true);
  });
  // The list goes, and one line says what was answered.
  out.write(`\x1b[${choices.length + 2}A\x1b[0J  ${ink.soft(question)}  ${choices[chosen].name}\n`);
  return chosen;
}

/** A line of words. Enter alone takes what is suggested. */
export async function write(
  terminal: Terminal,
  question: string,
  { suggested = '', wrong }: { suggested?: string; wrong?: (text: string) => string | null } = {},
): Promise<string> {
  const { out, ink } = terminal;
  let text = '';
  let said = '';
  const draw = () => {
    out.write(`\r\x1b[0J  ${ink.bold(question)}  ${text || ink.soft(suggested)}${said ? `\n  ${ink.red(said)}\x1b[1A` : ''}`);
    out.write(`\r\x1b[${widthOf(question) + 4 + widthOf(text)}C\x1b[?25h`);
  };
  out.write('\n');
  draw();
  const got = await keys<string>(terminal, (key, typed, done) => {
    if (key.name === 'return') {
      const it = text.trim() || suggested;
      const no = wrong?.(it) ?? null;
      if (!no) return done(it);
      said = no;
    } else if (key.name === 'backspace') text = [...text].slice(0, -1).join('');
    else if (key.ctrl && key.name === 'u') text = '';
    else if (typed && !key.ctrl && !/^[\x00-\x1f\x7f]/.test(typed)) {
      text += typed;
      said = '';
    }
    draw();
  });
  out.write(`\r\x1b[0J  ${ink.soft(question)}  ${got}\n`);
  return got;
}

/** Yes or no. Enter is no, for what cannot be taken back. */
export async function agree(terminal: Terminal, question: string, yes: string): Promise<boolean> {
  const { out, ink } = terminal;
  out.write(`\n  ${ink.bold(question)} ${ink.soft(`(${yes[0]}/N)`)} `);
  const said = await keys<boolean>(terminal, (key, text, done) => {
    if (key.name === 'return' || key.name === 'escape' || /^n$/i.test(text)) done(false);
    else if (text.toLowerCase() === yes[0].toLowerCase()) done(true);
  });
  out.write(`${said ? yes : 'N'}\n`);
  return said;
}
