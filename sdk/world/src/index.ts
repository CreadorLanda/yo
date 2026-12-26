import './old-phones.ts';
import { zwo } from '@zwosocial/games';
import type { ModelHow, OpenHow, World } from './api.ts';
import { readWorld } from './format.ts';
import type { Game } from './game.ts';
import { lookFor, readLook, writeLook } from './look.ts';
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
  const [{ Phone }, me] = await Promise.all([import('./phone.ts'), zwo.player({ look: true })]);
  let phone: InstanceType<typeof Phone>;
  try {
    phone = new Phone(zwo, how.canvas, !!how.bare);
  } catch {
    return cannot();
  }
  const from = performance.now();
  const game = await ready(file, how, {
    clock: () => (performance.now() - from) / 1000,
    me: { id: me.id, name: me.name, look: me.look },
    pt: zwo.pt,
    face: phone,
    modelOf,
  });
  zwo.progress(0.8);
  // The person made themselves anew while the world was open. What a game dressed them in stays on them.
  let mine = me.look;
  const stop = zwo.on('look', async () => {
    const { look } = await zwo.player({ look: true });
    if (!look || look === mine) return;
    if (writeLook(game.me.look) === writeLook(readLook(mine, lookFor(me.id)))) game.me.look = readLook(look);
    mine = look;
  });
  const close = game.close.bind(game);
  game.close = () => {
    close();
    stop();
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
  // The first picture is the long one, and until it is there the world is still opening.
  phone.seen = () => {
    zwo.progress(1);
    zwo.painted(phone.gl.getContext());
  };
  phone.begin(game);
  follow(file, game);
  return game;
}

/** A phone that draws no 3D at all is told so, the app takes its cover away, and the script goes no further. */
function cannot(): Promise<never> {
  const p = document.createElement('p');
  p.textContent = zwo.pt ? 'Este telemóvel não consegue abrir este mundo.' : 'This phone cannot open this world.';
  p.style.cssText = 'position:fixed;inset:0;margin:0;display:grid;place-items:center;padding:32px;text-align:center;font:600 calc(17px*var(--zwo-letters,1))/1.4 system-ui,sans-serif;color:var(--zwo-ink);background:var(--zwo-ground)';
  p.setAttribute('role', 'alert');
  document.body.append(p);
  zwo.painted();
  return new Promise(() => {});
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
export { anyLook, isLook, lookFor, readLook, writeLook } from './look.ts';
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
