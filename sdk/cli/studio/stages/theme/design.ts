import { over, toRgba, tune, worst } from '@/data/color-math';
import { drawnFrom, readDesign } from '@/data/creations/design';
import { parseThemeCss } from '@/data/theme-css';
import { DEFAULT_LAYOUT, isLiquidLayout, layoutMetrics, type ChatChrome, type ThemeLayout, type ThemeMode, type ThemePack, type ThemeTokens } from '@/data/theme-model';
import { packChat, packTokens } from '@/data/theme-packs';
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
const show = (more: Partial<Design> = {}) => design.set(({ pack }) => ({ raw: isRaw(file.theme) ? file.theme : {}, pack: packOf(file) ?? pack, ...more }));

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
    void ask('theme', { file: fileOf(), edits: all.map(({ path, value }) => ({ path: ['theme', ...path], value })) }).catch(() => {});
  }, 160);
}

// ---- how it is worn

export type Worn = {
  colors: ThemeTokens;
  chat: ChatChrome;
  layout: ThemeLayout;
  metrics: ReturnType<typeof layoutMetrics>;
  icons: Partial<Record<string, string>>;
  dark: boolean;
  liquid: boolean;
};
/** One side of it, worked out as the app does (mobile/data/theme-store.ts), its style sheet over the rest. */
export function wornBy(pack: ThemePack, dark: boolean): Worn {
  const scheme: ThemeMode = dark ? 'dark' : 'light';
  const css = pack.customCss ? parseThemeCss(pack.customCss) : null;
  const all: ThemePack = css
    ? { ...pack, tokens: { [scheme]: { ...pack.tokens[scheme], ...css.tokens } }, chat: { [scheme]: { ...pack.chat?.[scheme], ...css.chat } }, layout: { ...pack.layout, ...css.layout } }
    : pack;
  const layout = { ...DEFAULT_LAYOUT, ...all.layout };
  return { colors: packTokens(all, scheme), chat: packChat(all, scheme), layout, metrics: layoutMetrics(layout), icons: pack.icons ?? {}, dark, liquid: isLiquidLayout(layout) };
}

// ---- whether it can be read

export type Part = 'tokens' | 'chat';
/** Words are read without effort from here on. */
const READS = 4.5;
/** The time of a message is only glanced at. */
const GLANCED = 3;
/** What is written, and on what, wherever the app does it. */
const PAIRS: readonly { part: Part; ink: string; on: (w: Worn) => string[]; least?: number }[] = [
  { part: 'tokens', ink: 'text', on: ({ colors }) => [colors.background, colors.surface] },
  { part: 'tokens', ink: 'textSecondary', on: ({ colors }) => [colors.background, colors.surface] },
  { part: 'tokens', ink: 'textMuted', on: ({ colors }) => [colors.background, colors.surface], least: GLANCED },
  { part: 'tokens', ink: 'onPrimary', on: ({ colors }) => [colors.primary] },
  { part: 'tokens', ink: 'danger', on: ({ colors }) => [colors.background, colors.surface], least: GLANCED },
  { part: 'chat', ink: 'textMine', on: ({ chat }) => [chat.bubbleMine] },
  { part: 'chat', ink: 'metaMine', on: ({ chat }) => [chat.bubbleMine], least: GLANCED },
  { part: 'chat', ink: 'textTheirs', on: ({ chat }) => [chat.bubbleTheirs] },
  { part: 'chat', ink: 'metaTheirs', on: ({ chat }) => [chat.bubbleTheirs], least: GLANCED },
  { part: 'chat', ink: 'datePillText', on: ({ chat, layout }) => (layout.datePillStyle === 'pill' ? [chat.datePillBg] : layout.datePillStyle === 'text' ? [chat.wallpaper] : []) },
  { part: 'chat', ink: 'systemText', on: ({ chat, layout }) => [layout.systemMsgStyle === 'plain' ? chat.wallpaper : chat.systemBg] },
];

export type Hard = { part: Part; ink: string; color: string; on: string; ratio: number; better: string };
/** The colours that can hardly be read where they are used, and for each the nearest one that can. */
export function hardToRead(w: Worn): Hard[] {
  const wall = over(w.chat.wallpaper || w.colors.background, w.colors.background);
  return PAIRS.flatMap(({ part, ink, on, least = READS }): Hard[] => {
    const color = (w[part === 'tokens' ? 'colors' : 'chat'] as Record<string, string>)[ink];
    // What lets something through is read on what is behind it too.
    const under = on(w).map((c) => over(c || w.colors.surface, wall));
    if (!color || !under.length) return [];
    const ratio = worst(color, under);
    if (ratio >= least) return [];
    const hardest = under.reduce((a, b) => (worst(color, [a]) <= worst(color, [b]) ? a : b));
    return [{ part, ink, color, on: hardest, ratio, better: hexOf(tune(over(color, hardest), under, least)) }];
  });
}

const two = (n: number) => Math.round(n).toString(16).padStart(2, '0').toUpperCase();
/** As it is written in the file: `#5B3DF5`, with two more letters when something is seen through it. */
export function hexOf(color: string): string {
  const [r, g, b, a] = toRgba(color);
  return `#${two(r)}${two(g)}${two(b)}${a < 1 ? two(a * 255) : ''}`;
}
/** The same colour, let through as much as the one that it takes the place of. */
export function withThrough(hex: string, was: string): string {
  const a = toRgba(was)[3];
  return `${hexOf(hex)}${a < 1 ? two(a * 255) : ''}`;
}
