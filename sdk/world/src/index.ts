import './old-phones.ts';
import { zwo } from '@zwosocial/games';
import type { ModelHow, OpenHow, World } from './api.ts';
import { readWorld } from './format.ts';
import type { Game } from './game.ts';
import type { Piece } from './piece.ts';
import { ready } from './ready.ts';

/**
 * Opens a world: the ground, the light, the things of the file and the person of this phone in it, who walks, runs and jumps
 * from the first picture. With `together`, friends are in the same one.
 *
 * @example
 * import { open } from '@zwosocial/world';
 * import ilha from './ilha.world.json';
 *
 * const world = await open(ilha, { together: true });
 * world.on('take', 'moeda', (who) => who.say('+1'));
 */
export async function open(file: unknown, how: OpenHow = {}): Promise<World> {
  await zwo.ready();
  zwo.progress(0.1);
  const [{ Phone }, me] = await Promise.all([import('./phone.ts'), zwo.player()]);
  const phone = new Phone(zwo, how.canvas, !!how.bare);
  const from = performance.now();
  const game = await ready(file, how, {
    clock: () => (performance.now() - from) / 1000,
    me: { id: me.id, name: me.name, look: (me as { look?: string }).look },
    pt: zwo.pt,
    face: phone,
    modelOf,
  });
  zwo.progress(0.8);
  const close = game.close.bind(game);
  game.close = () => {
    close();
    phone.close();
  };
  if (how.together && zwo.can('rooms')) {
    // Friends who are waiting are met before the first picture. Otherwise the app asks, and the world does not wait for the answer.
    const room = zwo.rooms.join().then((it) => {
      if (it) game.joins(it);
    });
    if (zwo.start?.room) await room;
    else await Promise.race([room, new Promise((done) => setTimeout(done, 400))]);
  }
  phone.begin(game);
  follow(file, game);
  zwo.progress(1);
  requestAnimationFrame(() => requestAnimationFrame(() => zwo.painted(phone.gl.getContext())));
  return game;
}

/** On the table of the Studio, somebody may still be making this world: what they change in its file comes here (sdk/cli/studio/within.ts). */
function follow(file: unknown, game: Game) {
  const from = typeof file === 'object' && file !== null ? (file as Record<symbol, unknown>)[Symbol.for('zwo.file')] : undefined;
  const hear = (globalThis as { zwoWorld?: (file: unknown, ear: (next: unknown) => void) => void }).zwoWorld;
  if (from && hear) hear(from, (next) => void game.become(readWorld(next, game.pieces).world));
}

async function modelOf(file: string, how?: ModelHow): Promise<Piece> {
  const [{ pieceOf }, r] = await Promise.all([import('./model.ts'), fetch(file)]);
  if (!r.ok) throw new Error(`${file} is not in the folder of the game (${r.status}).`);
  return pieceOf(file, await r.arrayBuffer(), how);
}

export { closest, COLORS, GROUNDS, MOST, readWorld, SKIES, writeWorld } from './format.ts';
export { anyLook, lookFor, readLook, writeLook } from './look.ts';
export { PIECES } from './pieces/index.ts';
/** What the pieces of the kit are made with, for a game that makes one of its own: `clay.piece('things', 'my.sino', …)`. */
export * as clay from './pieces/tools.ts';
export type {
  Bot,
  Button,
  Camera,
  KitSound,
  ModelHow,
  NewThing,
  OpenHow,
  Laid,
  Person,
  Playing,
  Rounds,
  RoundsHow,
  SoundHow,
  Stop,
  Thing,
  Value,
  Where,
  Which,
  Words,
  World,
  WorldEvents,
} from './api.ts';
export type { Does, Doings, Finding, Ground, Land, Sky, SkyLook, Thing as ThingInFile, WorldFile } from './format.ts';
export type { PersonLook } from './look.ts';
export type { Both, Chosen, Made, Option, Part, Piece, Solid, Surface, V3 } from './piece.ts';
export type { Doing, Mood, Move, Puff } from './seen.ts';
