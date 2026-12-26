import { drawnFrom, readDesign } from '@/data/creations/design';
import type { ThemePack } from '@/data/theme-model';
import { ask, host } from '../../host.ts';
import { store } from '../../store.ts';

type Raw = Record<string, unknown>;
const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * The theme that is being made, as its file says it. `raw` is what is written
 * there, for the panel to show and to change; `pack` is what the app makes of it.
 */
type Design = { raw: Raw; pack: ThemePack | null; pictures: readonly string[] };
export const design = store<Design>({ raw: {}, pack: null, pictures: [] });

const fileOf = (): string => {
  const at = host.get().manifest?.theme;
  return typeof at === 'string' ? at : 'resources/theme.yo.json';
};
const parsed = (text: string): Raw | null => {
  try {
    const it = JSON.parse(text) as unknown;
    return isRaw(it) ? it : null;
  } catch {
    return null;
  }
};

/** The address of a file of the package, for this page. */
export const addressOf = (path: string): string => `http://127.0.0.1:${host.get().pages}${folder}${path}`;

/** What the app's own reader makes of the file, with its pictures at the addresses they have here. Null when the app would not open it. */
function packOf(all: Raw): ThemePack | null {
  const { manifest } = host.get();
  const read = readDesign(JSON.stringify(all), { id: String(manifest?.id ?? 'theme'), name: String(manifest?.name ?? ''), by: '', about: '' });
  return read && drawnFrom(read, addressOf);
}

let folder = '';
let file: Raw = {};
/** Reads the file again, each time that something was saved. */
export async function load(): Promise<void> {
  const { round, pages } = host.get();
  if (!round || round.folder === folder) return;
  folder = round.folder;
  const text = await fetch(`http://127.0.0.1:${pages}${round.folder}${fileOf()}`)
    .then((r) => (r.ok ? r.text() : null))
    .catch(() => null);
  const all = text === null ? null : parsed(text);
  if (folder !== round.folder) return;
  // What is wrong with it is said by the check, with its line. Until it is right, the phones wear what they had.
  if (!all) return;
  file = all;
  show({ pictures: round.pictures ?? [] });
}
const show = (more: Partial<Design> = {}) =>
  design.set(({ pack }) => ({ raw: isRaw(file.theme) ? file.theme : {}, pack: packOf(file) ?? pack, ...more }));

// ---- changing it

export type Edit = { path: readonly string[]; value: unknown };
const at = (path: readonly string[]): unknown => path.reduce<unknown>((it, key) => (isRaw(it) ? it[key] : undefined), file.theme);

type Step = { there: Edit[]; back: Edit[]; when: number };
const done: Step[] = [];
const undone: Step[] = [];
export const steps = store<{ back: number; there: number }>({ back: 0, there: 0 });
const count = () => steps.set({ back: done.length, there: undone.length });
/** Changes to the same thing that come this close together are one: a colour that is being looked for. */
const ONE = 900;

/**
 * Changes something of the theme. The phones wear it at once, and the file is
 * written a moment later. Without a value it goes out of the file, and the app
 * has its own again.
 */
export function put(...edits: Edit[]): void {
  const back = edits.map((e) => ({ path: e.path, value: at(e.path) }));
  const last = done.at(-1);
  const same = last && JSON.stringify(last.there.map((e) => e.path)) === JSON.stringify(edits.map((e) => e.path)) && Date.now() - last.when < ONE;
  if (same) Object.assign(last, { there: edits, when: Date.now() });
  else done.push({ there: edits, back, when: Date.now() });
  undone.length = 0;
  apply(edits);
}
export function undo(): void {
  const step = done.pop();
  if (!step) return;
  undone.push(step);
  apply(step.back);
}
export function redo(): void {
  const step = undone.pop();
  if (!step) return;
  done.push(step);
  apply(step.there);
}

const waiting = new Map<string, Edit>();
let writing: ReturnType<typeof setTimeout> | undefined;
function apply(edits: readonly Edit[]): void {
  const next = structuredClone(file);
  for (const { path, value } of edits) {
    let into: Raw = next;
    for (const key of ['theme', ...path.slice(0, -1)]) {
      if (!isRaw(into[key])) into[key] = {};
      into = into[key] as Raw;
    }
    if (value === undefined) delete into[path.at(-1)!];
    else into[path.at(-1)!] = value;
    waiting.set(path.join('.'), { path, value });
  }
  file = next;
  show();
  count();
  clearTimeout(writing);
  writing = setTimeout(() => {
    const all = [...waiting.values()];
    waiting.clear();
    void ask('theme', { edits: all.map(({ path, value }) => ({ path: ['theme', ...path], value })) }).catch(() => {});
  }, 160);
}
