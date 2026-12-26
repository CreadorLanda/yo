import { Vector3 } from 'three';
import { mix, dress } from '../../../games/src/colors.ts';
import { Game } from '../../../world/src/game.ts';
import { Phone, type Around } from '../../../world/src/phone.ts';
import { Physics } from '../../../world/src/physics/index.ts';
import { writeWorld } from '../../../world/src/format.ts';
import { host } from '../host.ts';
import { isCalm } from '../look.ts';
import { balance, phones } from '../phones/all.ts';
import { CHARACTERS, NAMES } from '../phones/people.ts';
import { lookOf } from '../phones/themes.ts';
import { shown } from './hand.ts';
import { say, ui } from '../ui.ts';
import { Whole } from './whole.ts';
import { lang, now, work } from './work.ts';
import { wordsNow } from './words.ts';

/**
 * Falling into the world that is being made, where one is looking: the game as it is, with its script (whole.ts). When that
 * cannot be, it is the world alone, with the kit and nothing more, in the same picture that was there a moment before, and one
 * line says why. Nothing of what happens in it is written anywhere.
 */
let going: { phone: Phone; game: Game } | null = null;
let whole: Whole | null = null;
/** Another number for each time, so that what was on its way for the last one knows that it is over. */
let times = 0;
let back: readonly number[] | null = null;
/** The picture belongs to who is playing, and the editor draws nothing in it. */
export const isDrawing = (): boolean => !!going;
/** What the physics runs in is made before it is asked for, so that nobody waits for it. */
let next: Promise<Physics> | null = null;
export const prepare = (): void => void (next ??= Physics.open());
/** As high as one falls from without a thought. */
const FALLS = 2.4;

type Place = { at: [number, number, number]; turn: number };
/** Where one falls to, from what is looked at. */
function placeOf(canvas: HTMLCanvasElement): Place {
  const { doc, view, space } = now();
  // Where one looks. Into the sea or into nothing, one begins where everybody does.
  const { from, way } = view.ray(canvas.clientWidth / 2, canvas.clientHeight / 2);
  const hit = space.along(from.toArray(), way.toArray(), 260);
  const water = doc.land?.water ?? -Infinity;
  const start = doc.starts[0] ?? { at: [0, (space.under(0, 0)?.at[1] ?? 0), 0] as [number, number, number], turn: 180 };
  let at = hit && hit.at[1] > water - 0.6 ? hit.at : start.at;
  const wall = hit && Math.abs(hit.way[1]) < 0.5;
  if (hit && at === hit.at && wall) at = [at[0] + hit.way[0], at[1], at[2] + hit.way[2]];
  if (space.room([at[0], at[1] + 0.1, at[2]]).length) at = space.under(at[0], at[2])?.at ?? at;
  return { at: [at[0], at[1], at[2]], turn: at === start.at ? start.turn : view.eye.ahead };
}
/** Why the script of the game cannot run here now, when that is known before it is opened. */
function whyNot(file: string): 'broken' | 'other' | null {
  const { round, problems } = host.get();
  if (!round || problems.some((p) => p.level === 'error')) return 'broken';
  return round.worlds?.files.includes(file) ? null : 'other';
}
/** How the one who falls is dressed, with no phone on the table to say it. */
const USUAL = { theme: 'official-default', dark: false, device: 'tablet', turned: true, letters: 1, net: 'good', slow: 1, character: CHARACTERS[0] } as const;
const high = (y: number) => y + (isCalm() ? 0 : FALLS);

/** `room`: where the page of the game is put, over the picture of the editor. */
export async function play(canvas: HTMLCanvasElement, room: HTMLElement): Promise<void> {
  const { file, playing } = work.get();
  if (playing || !file) return;
  const mine = ++times;
  const gone = () => mine !== times;
  const { doc, view } = now();
  const place = placeOf(canvas);
  work.set({ playing: true, falls: true, armed: null });
  ui.set({ plays: true });
  view.carry(null);
  view.line('over', []);
  view.line('chosen', []);
  shown.set({ chip: null, box: null, ring: null });

  let why: 'broken' | 'other' | 'late' | null = whyNot(file);
  if (!why) {
    // The eye goes down there while the page opens, so that nobody waits in front of a cover.
    const [x, y, z] = place.at;
    back = view.eye.keep();
    view.eye.look(new Vector3(x, y + 1.2, z), 3, { yaw: place.turn + 180, pitch: 14 });
    const first = phones.get().list[0]?.set.get();
    const it = new Whole(
      { ...USUAL, ...(first ?? {}), lang: lang(), calm: isCalm() },
      room,
      file,
      writeWorld({ ...doc.world, starts: [{ at: [x, high(y), z], turn: place.turn }] }),
    );
    whole = it;
    it.tellsConsole = (said) => {
      if (it === whole && said.kind === 'line' && said.level === 'error') say(`${wordsNow().scriptSays} ${said.text}`.slice(0, 200));
    };
    for (const p of phones.get().list) p.sounds(false);
    const yes = await it.opens(gone);
    if (gone()) return;
    if (yes) {
      work.set({ falls: false });
      it.takesKeys();
      return;
    }
    why = it.now.get().trouble ? 'late' : 'other';
    shut();
  }
  await alone(canvas, place, gone);
  if (!gone()) work.set({ alone: why });
}
function shut(): void {
  if (!whole) return;
  whole.close();
  whole = null;
  balance();
}

/** The world with the kit and no script. */
async function alone(canvas: HTMLCanvasElement, { at, turn }: Place, gone: () => boolean): Promise<void> {
  prepare();
  const physics = await next!;
  if (gone()) return;
  next = null;
  const { doc, view, shapes } = now();
  work.set({ falls: false });
  const first = phones.get().list[0]?.set.get();
  const theme = dress(lookOf(first?.theme ?? 'official-default', first?.dark ?? false).colors.primary, first?.dark ?? false);
  const around: Around = { pt: lang() === 'pt', calm: isCalm(), theme, mix, paused: false, haptic() {}, on: () => () => {} };
  const phone = new Phone(around, canvas, false, { gl: view.gl, lent: view.lend() });
  // In an app the page of the game has these. Here the page is the Studio's, which has colours of its own.
  for (const [k, v] of Object.entries(theme)) if (typeof v === 'string') phone.root.style.setProperty(`--zwo-${k.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`)}`, v);
  const began = performance.now();
  const game = new Game({ ...doc.world, starts: [{ at: [at[0], high(at[1]), at[2]], turn }] }, physics, {
    pt: around.pt,
    face: phone,
    pieces: shapes.pieces,
    clock: () => (performance.now() - began) / 1000,
    me: { id: 'studio', name: NAMES[0], look: first?.character },
    hands: host.get().hangs,
  });
  phone.begin(game);
  going = { phone, game };
}
export function stop(): void {
  if (!work.get().playing) return;
  times++;
  const { view } = now();
  if (going) {
    const { phone, game } = going;
    going = null;
    game.close();
    phone.close();
    view.back();
  }
  shut();
  if (back) view.eye.back(back);
  back = null;
  work.set({ playing: false, falls: false, alone: null });
  ui.set({ plays: false });
  prepare();
  const canvas = view.canvas;
  view.size(canvas.clientWidth, canvas.clientHeight);
}
/** Where whoever plays is now. For whoever tries it from outside. */
export const player = (): Vector3 | null => (going ? new Vector3(...going.game.me.at) : null);
Object.defineProperty(window, 'zwoPlays', { get: () => going?.game ?? null, configurable: true });
