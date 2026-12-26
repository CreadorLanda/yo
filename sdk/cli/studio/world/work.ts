import type { Ground, Thing } from '../../../world/src/format.ts';
import type { Both, Piece, V3 } from '../../../world/src/piece.ts';
import { PIECES } from '../../../world/src/pieces/index.ts';
import { dress } from '../../../games/src/colors.ts';
import { Doc } from '../../src/world/doc.ts';
import { BRUSH, type Tool } from '../../src/world/ground.ts';
import type { Mix } from '../../src/world/nature.ts';
import { hangs, Reach } from '../../src/world/reach.ts';
import { Shapes, Space } from '../../src/world/space.ts';
import { atOnce, inFile, outOfReach, weigh, type Wrong } from '../../src/world/wrong.ts';
import { ask, host, keep } from '../host.ts';
import { isCalm } from '../look.ts';
import { phones } from '../phones/all.ts';
import { lookOf } from '../phones/themes.ts';
import { store } from '../store.ts';
import { say as told, ui } from '../ui.ts';
import { tellWorld } from '../worlds.ts';
import { World3 } from './scene.ts';
import { wordsNow } from './words.ts';

/** The table with the clay on it: the world that is open, what is in the hand, and what is known of it. */

export type Mode = 'things' | 'ground' | 'air' | 'rules';
export type Brush = { tool: Tool | 'paint' | 'sow'; r: number; much: number; kind: Ground; mix: Mix };
export type Work = {
  file: string | null;
  /** Another number each time that something in the world is another thing. */
  version: number;
  mode: Mode;
  /** The piece that was taken from the shelf, and goes down where the ground is touched. */
  armed: string | null;
  brush: Brush;
  snaps: boolean;
  /** What moves by itself does, here in the editor. */
  runs: boolean;
  playing: boolean;
  /** On the way down: the game is opening, and the eye goes there. */
  falls: boolean;
  /** Why the script is not running, while the world is played without it. */
  alone: 'broken' | 'other' | 'late' | null;
  wrongs: readonly Wrong[];
  /** How much of what a phone can draw is used, where the most is seen at once. */
  weight: { much: number; at: V3 };
  /** Things that are on their way to somewhere: nobody shows a card over them. */
  held: boolean;
  /** What the disk said when it would not take the file. */
  refused: string | null;
  /** One group is open, and its things are chosen one by one. */
  inside: string | null;
};
export const work = store<Work>({
  file: null,
  version: 0,
  mode: 'things',
  armed: null,
  brush: { tool: 'up', r: BRUSH.usual, much: 0.55, kind: 'path', mix: 'wood' },
  snaps: true,
  runs: false,
  playing: false,
  falls: false,
  alone: null,
  wrongs: [],
  weight: { much: 0, at: [0, 0, 0] },
  held: false,
  refused: null,
  inside: null,
});

/** What is open now. There is always one while the editor is shown. */
export type Open = { file: string; doc: Doc; shapes: Shapes; space: Space; view: World3 };
let open: Open | null = null;
export const now = (): Open => open!;
export const isOpen = (): boolean => !!open;
/** The world that is seen. For whoever tries the editor from outside. */
Object.defineProperty(window, 'zwoEditor', { get: () => open && { ...open, work }, configurable: true });

export const lang = () => ui.get().lang;
export const say = (it: Both): string => it[lang()];

// ---- the pieces, and those that the creator made

const pieces: Record<string, Piece> = { ...PIECES };
export const allPieces = (): Readonly<Record<string, Piece>> => pieces;
const known = new Map<string, string>();
/** A model that lies in the project is a piece like any other. */
export async function models(): Promise<boolean> {
  const { round, pages, models } = host.get();
  let more = false;
  for (const id of models) {
    if (!round || known.get(id) === round.hash) continue;
    const had = known.has(id);
    known.set(id, round.hash);
    if (had) continue;
    try {
      const file = `${id.slice(3)}.glb`;
      const [{ pieceOf }, r] = await Promise.all([import('../../../world/src/model.ts'), fetch(`http://127.0.0.1:${pages}${round.folder}${file}`)]);
      if (!r.ok) throw new Error(String(r.status));
      const name = id.slice(3).replace(/[-_]+/g, ' ');
      pieces[id] = { ...(await pieceOf(file, await r.arrayBuffer())), id, name: { pt: name, en: name } };
      more = true;
    } catch {
      known.delete(id);
    }
  }
  return more;
}
export const ownModels = store<{ n: number }>({ n: 0 });

// ---- opening and saving

let hash = '';
let saving = false;
let later: ReturnType<typeof setTimeout> | undefined;
/** The disk hears of a gesture a moment after it ends. The phones hear of it at once. */
const WRITES_AFTER = 140;
let again = WRITES_AFTER;
/** What is not on the disk yet would be lost with the page, so the browser asks first. */
addEventListener('beforeunload', (e) => {
  if (open && !open.doc.broken && open.doc.text !== open.doc.disk) e.preventDefault();
});

export async function openWorld(file: string, canvas: HTMLCanvasElement): Promise<void> {
  const got = await ask<{ text?: string; hash?: string }>('world', { file });
  if (typeof got.text !== 'string') throw new Error(file);
  hash = got.hash!;
  hangs(host.get().hangs);
  await models();
  const doc = new Doc(got.text);
  const shapes = new Shapes(pieces);
  const space = await Space.open(doc, shapes);
  const theme = themeNow();
  close();
  const view = new World3(canvas, doc, shapes, theme, isCalm);
  open = { file, doc, shapes, space, view };
  doc.full = () => told(wordsNow().full);
  doc.hear(() => {
    work.set({ version: doc.version });
    written();
    look();
  });
  const cameras = (host.get().saved?.cameras ?? {}) as Record<string, unknown>;
  if (!view.eye.back(cameras[file])) {
    const { middle, r } = view.whole();
    const start = doc.starts[0];
    view.eye.look(middle.clone().setY(space.height(middle.x, middle.z) ?? middle.y), r, { yaw: start ? start.turn + 180 + 24 : 30, pitch: 32, now: true });
  }
  work.set({ file, version: doc.version, wrongs: [], inside: null, armed: null, playing: false, refused: null });
  look(0);
}
export function close(): void {
  if (!open) return;
  void save();
  open.view.close();
  open.space.close();
  open = null;
}
/** Where one looks from is kept for the next day. */
export function keepEye(): void {
  if (!open) return;
  const cameras = (host.get().saved?.cameras ?? {}) as Record<string, unknown>;
  keep('cameras', { ...cameras, [open.file]: open.view.eye.keep() });
}

function written(): void {
  if (!open) return;
  clearTimeout(later);
  if (!open.doc.waits) return;
  tellWorld(open.file, open.doc.text);
  later = setTimeout(() => void save(), WRITES_AFTER);
}
export async function save(): Promise<void> {
  const it = open;
  if (!it || saving || !it.doc.waits) return;
  saving = true;
  try {
    const { text } = it.doc;
    const got = await ask<{ hash?: string; text?: string }>('keepWorld', { file: it.file, text, was: hash });
    if (got.hash) hash = got.hash;
    // Somebody else wrote in it meanwhile: what they did comes in, and then all of it is written.
    if (typeof got.text === 'string') outside(it, got.text);
    else it.doc.saved(text);
    again = WRITES_AFTER;
    if (work.get().refused) work.set({ refused: null });
  } catch (e) {
    // It is tried again, less and less often. When the whole command line is gone the Studio says that, over everything.
    again = Math.min(5000, again * 2);
    if (host.get().here && open === it) work.set({ refused: (e as Error).message });
  } finally {
    saving = false;
  }
  if (open === it && it.doc.waits) later = setTimeout(() => void save(), again);
}
export const cameIn = store<{ at: number }>({ at: 0 });
function outside(it: Open, text: string): void {
  if (it.doc.outside(text)) cameIn.set({ at: Date.now() });
}
/** The file is another one on the disk. */
async function heard(): Promise<void> {
  const it = open;
  const seen = host.get().worlds.find((w) => w.file === it?.file);
  if (!it || !seen || seen.hash === hash || saving) return;
  const got = await ask<{ text?: string; hash?: string }>('world', { file: it.file }).catch(() => null);
  if (open !== it || typeof got?.text !== 'string' || got.hash === hash) return;
  hash = got.hash!;
  outside(it, got.text);
  if (!it.doc.broken) tellWorld(it.file, it.doc.text);
}
/** Whoever builds knows that not all of the file is understood, and goes on. */
export function allow(): void {
  open?.doc.allow();
  written();
}
/** Writes what is here over a file that cannot be read. */
export async function writeOver(): Promise<void> {
  if (!open) return;
  const { file, doc } = open;
  const on = await ask<{ hash?: string }>('world', { file });
  const got = await ask<{ hash?: string; text?: string }>('keepWorld', { file, text: doc.text, was: on.hash });
  if (got.hash) hash = got.hash;
  doc.saved(doc.text);
  work.set({ version: doc.version + 0.5 });
}

let theme = '';
/** The world is seen in the theme of the first phone, as whoever holds it sees it. */
function themeNow() {
  const first = phones.get().list[0]?.set.get();
  const { theme: id, dark } = first ?? { theme: 'official-default', dark: false };
  theme = `${id} ${dark}`;
  const { main, pop } = dress(lookOf(id, dark).colors.primary, dark);
  return { dark, main, pop };
}
/** How the first phone is dressed changed. */
function dressed(): void {
  const first = phones.get().list[0]?.set.get();
  if (!open || !first || theme === `${first.theme} ${first.dark}` || work.get().playing) return;
  open.view.again(themeNow());
  work.set({ version: work.get().version + 0.5 });
}
let ends: (() => void)[] = [];
export function listen(): () => void {
  const hearPhones = () => {
    ends.forEach((e) => e());
    ends = phones.get().list.slice(0, 1).map((p) => p.set.hear(dressed));
    dressed();
  };
  hearPhones();
  const stops = [
    host.hear(() => void heard()),
    host.hear(() => hangs(host.get().hangs) && work.set({ version: work.get().version + 0.5 })),
    host.hear(() => void models().then((more) => more && ownModels.set({ n: ownModels.get().n + 1 }))),
    phones.hear(hearPhones),
  ];
  const leaves = () => {
    keepEye();
    void save();
  };
  addEventListener('pagehide', leaves);
  return () => {
    stops.forEach((s) => s());
    ends.forEach((e) => e());
    removeEventListener('pagehide', leaves);
  };
}

// ---- what is wrong, and how heavy it is: worked out while nobody needs the computer for something else

const LOOKS_AFTER = 420;
/** So much of each picture goes to it at the most, in ms. */
const SLICE = 5;
let asked: ReturnType<typeof setTimeout> | undefined;
let turn = 0;
export let reach: Reach | null = null;
function look(after = LOOKS_AFTER): void {
  clearTimeout(asked);
  turn++;
  reach = null;
  asked = setTimeout(() => void looks(++turn), after);
}
async function looks(mine: number): Promise<void> {
  const it = open;
  if (!it) return;
  if (work.get().held || work.get().playing) return look();
  const { doc, space, shapes } = it;
  const goesOn = async (run: Generator<void, unknown>): Promise<{ value: unknown } | null> => {
    for (let from = performance.now(); ; ) {
      const step = run.next();
      if (step.done) return { value: step.value };
      if (performance.now() - from < SLICE) continue;
      await new Promise<void>((r) => setTimeout(r, 12));
      if (turn !== mine || open !== it) return null;
      from = performance.now();
    }
  };
  const quick = [...inFile(doc, shapes.pieces), ...atOnce(space, lang())];
  const all = new Reach(space);
  if (!(await goesOn(all.run()))) return;
  reach = all;
  work.set({ wrongs: [...quick, ...outOfReach(space, all)] });
  const much = await goesOn(weigh(space));
  if (much) work.set({ weight: much.value as Work['weight'] });
}
/** One touch, and it is right. */
export function putRight(it: Wrong): void {
  const { doc } = now();
  if (it.fix) doc.step('fix', () => it.fix!.does(doc));
}

// ---- words that more than one place needs

export const pieceOf = (t: Pick<Thing, 'piece'>): Piece | undefined => pieces[t.piece];

