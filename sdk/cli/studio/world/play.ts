import { Vector3 } from 'three';
import { mix, dress } from '../../../games/src/colors.ts';
import { Game } from '../../../world/src/game.ts';
import { Phone, type Around } from '../../../world/src/phone.ts';
import { Physics } from '../../../world/src/physics/index.ts';
import { isCalm } from '../look.ts';
import { phones } from '../phones/all.ts';
import { NAMES } from '../phones/people.ts';
import { lookOf } from '../phones/themes.ts';
import { shown } from './hand.ts';
import { lang, now, work } from './work.ts';

/**
 * Falling into the world that is being made: the game of the kit itself, with its physics, its people and its hands, in the
 * same picture that was there a moment before. Nothing of what happens in it is written anywhere.
 */
let going: { phone: Phone; game: Game } | null = null;
/** What the physics runs in is made before it is asked for, so that nobody waits for it. */
let next: Promise<Physics> | null = null;
export const prepare = (): void => void (next ??= Physics.open());
/** As high as one falls from without a thought. */
const FALLS = 2.4;

export async function play(canvas: HTMLCanvasElement): Promise<void> {
  if (going || !work.get().file) return;
  prepare();
  const physics = await next!;
  next = null;
  if (going) return;
  const { doc, view, space, shapes } = now();
  work.set({ playing: true, armed: null });
  view.carry(null);
  view.line('over', []);

  // Where one looks. Into the sea or into nothing, one begins where everybody does.
  const { from, way } = view.ray(canvas.clientWidth / 2, canvas.clientHeight / 2);
  const hit = space.along(from.toArray(), way.toArray(), 260);
  const water = doc.land?.water ?? -Infinity;
  const start = doc.starts[0] ?? { at: [0, (space.under(0, 0)?.at[1] ?? 0), 0] as [number, number, number], turn: 180 };
  let at = hit && hit.at[1] > water - 0.6 ? hit.at : start.at;
  const wall = hit && Math.abs(hit.way[1]) < 0.5;
  if (hit && at === hit.at && wall) at = [at[0] + hit.way[0], at[1], at[2] + hit.way[2]];
  if (space.room([at[0], at[1] + 0.1, at[2]]).length) at = space.under(at[0], at[2])?.at ?? at;
  const turn = at === start.at ? start.turn : view.eye.ahead;

  const first = phones.get().list[0]?.set.get();
  const theme = dress(lookOf(first?.theme ?? 'official-default', first?.dark ?? false).colors.primary, first?.dark ?? false);
  const around: Around = { pt: lang() === 'pt', calm: isCalm(), theme, mix, paused: false, haptic() {}, on: () => () => {} };
  const phone = new Phone(around, canvas, false, { gl: view.gl, lent: view.lend() });
  // In an app the page of the game has these. Here the page is the Studio's, which has colours of its own.
  for (const [k, v] of Object.entries(theme)) if (typeof v === 'string') phone.root.style.setProperty(`--zwo-${k.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`)}`, v);
  shown.set({ chip: null, box: null, ring: null });
  const began = performance.now();
  const game = new Game({ ...doc.world, starts: [{ at: [at[0], at[1] + (isCalm() ? 0 : FALLS), at[2]], turn }] }, physics, {
    pt: around.pt,
    face: phone,
    pieces: shapes.pieces,
    clock: () => (performance.now() - began) / 1000,
    me: { id: 'studio', name: NAMES[0] },
  });
  phone.begin(game);
  going = { phone, game };
}
export function stop(): void {
  if (!going) return;
  const { phone, game } = going;
  going = null;
  game.close();
  phone.close();
  const { view } = now();
  view.back();
  work.set({ playing: false });
  prepare();
  const canvas = view.canvas;
  view.size(canvas.clientWidth, canvas.clientHeight);
}
/** Where whoever plays is now. For whoever tries it from outside. */
export const player = (): Vector3 | null => (going ? new Vector3(...going.game.me.at) : null);
Object.defineProperty(window, 'zwoPlays', { get: () => going?.game ?? null, configurable: true });
