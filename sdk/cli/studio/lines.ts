import type { Problem, Step } from '../src/types.ts';
import type { About } from './explain.ts';
import { ask, hearWords, host } from './host.ts';
import { each, phones } from './phones/all.ts';
import type { Level, Said } from './said.ts';
import { store } from './store.ts';

/** A line of the console. The same thing said again, by one phone or by several, is one line with a count. */
export type Row = {
  n: number;
  level: Level | 'note';
  text: string;
  /** Who said it, without repeating. */
  from: readonly number[];
  times: number;
  stack?: string;
  folder?: string;
  /** What the Studio has to say of it (explain.ts). */
  about?: About;
  what?: string;
  near?: string;
};

const MOST = 1500;
export const lines = store<{ rows: readonly Row[]; errors: number; warnings: number }>({ rows: [], errors: 0, warnings: 0 });

let n = 0;
const waiting: Omit<Row, 'n' | 'times'>[] = [];
let drawn = false;
/** A game may write a hundred lines between two frames. They go in together. */
function put(row: Omit<Row, 'n' | 'times'>): void {
  waiting.push(row);
  if (drawn) return;
  drawn = true;
  setTimeout(() => {
    drawn = false;
    const { rows: was, errors, warnings } = lines.get();
    const rows = [...was];
    let [e, w] = [errors, warnings];
    for (const it of waiting.splice(0)) {
      const last = rows.at(-1);
      if (it.level === 'error') e++;
      if (it.level === 'warn') w++;
      if (last && last.level === it.level && last.text === it.text && last.about === it.about && last.what === it.what && last.level !== 'note')
        rows[rows.length - 1] = { ...last, times: last.times + 1, from: last.from.includes(it.from[0]) ? last.from : [...last.from, ...it.from].sort() };
      else rows.push({ ...it, n: ++n, times: 1 });
    }
    lines.set({ rows: rows.slice(-MOST), errors: e, warnings: w });
  }, 30);
}

export const clearLines = (): void => lines.set({ rows: [], errors: 0, warnings: 0 });

const steps = new Map<string, Promise<Step[]>>();
/** Where a line was written. The same place is asked about once. */
export function stepsOf(row: Pick<Row, 'stack' | 'folder'>): Promise<Step[]> {
  if (!row.stack || !row.folder) return Promise.resolve([]);
  const key = `${row.folder}\n${row.stack}`;
  let it = steps.get(key);
  if (!it) {
    if (steps.size > 600) steps.clear();
    it = ask<{ steps: Step[] }>('stack', { folder: row.folder, stack: row.stack }).then(
      (r) => r.steps,
      () => [],
    );
    steps.set(key, it);
  }
  return it;
}

/** Which version somebody was looking at when it was said: a thin line between one and the next. */
let folder = '';
export function begin(): void {
  each((phone) => {
    phone.tellsConsole = (said: Said) => {
      if (said.kind === 'line') put({ level: said.level, text: said.text, from: [phone.id], stack: said.stack, folder: said.folder, about: said.about, what: said.what, near: said.near });
    };
    return () => (phone.tellsConsole = null);
  });
  host.hear(() => {
    const { round } = host.get();
    if (!round || round.folder === folder) return;
    if (folder && lines.get().rows.length) put({ level: 'note', text: 'reloaded', from: [] });
    folder = round.folder;
  });
  hearWords((word) => {
    if (word.type === 'missed') {
      const phone = phones.get().list.find((p) => p.host === word.phone);
      put({ level: 'error', text: word.file, from: phone ? [phone.id] : [], about: 'missing', what: word.file, near: word.near });
    }
    if (word.type === 'ran') for (const text of word.text.split('\n')) put({ level: word.wrong ? 'warn' : 'log', text, from: [] });
  });
}

/** What does not compile also has a place among the lines, for whoever looks there. */
export const wordsOfProblem = (p: Problem): string => (p.file ? `${p.file}:${p.line}:${p.column}  ${p.text}` : p.text);
