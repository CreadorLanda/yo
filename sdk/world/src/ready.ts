import type { ModelHow, OpenHow } from './api.ts';
import type { Face } from './face.ts';
import { readWorld } from './format.ts';
import { Game } from './game.ts';
import { Physics } from './physics/index.ts';
import type { Piece } from './piece.ts';
import { PIECES } from './pieces/index.ts';

/** What is around a world: a phone with a screen, or a test. */
export type Place = {
  /** Seconds, and never backwards. */
  clock: () => number;
  me: { id: string; name: string; look?: string };
  pt: boolean;
  face?: Face;
  /** A model of the game, by its file. */
  modelOf: (file: string, how?: ModelHow) => Promise<Piece>;
};

type Studio = { zwoWorld?: (file: unknown, ear?: (next: unknown) => void) => unknown };
/** Which file of the project a world came from, when the Studio put the game together. */
export const fileOf = (file: unknown): unknown => (typeof file === 'object' && file !== null ? (file as Record<symbol, unknown>)[Symbol.for('zwo.file')] : undefined);
/** On the table of the Studio the file may be another one by now, and a world begins as it is there. */
function latest(file: unknown): unknown {
  const { zwoWorld } = globalThis as Studio;
  const from = fileOf(file);
  if (!from || !zwoWorld) return file;
  try {
    return zwoWorld(from) ?? file;
  } catch {
    // An older Studio only knows how to tell of what changes.
    return file;
  }
}

/** A world out of its file, with everything in its place and nothing moving yet. */
export async function ready(file: unknown, how: OpenHow, place: Place): Promise<Game> {
  const own = Object.fromEntries((how.pieces ?? []).map((p) => [p.id, p]));
  const pieces: Record<string, Piece> = { ...PIECES, ...own };
  const { world, findings } = readWorld(latest(file), pieces, { plays: true });
  for (const f of findings) console[f.level === 'hint' ? 'info' : 'warn'](`[world] ${f.path}: ${place.pt ? f.message.pt : f.message.en} ${place.pt ? f.fix.pt : f.fix.en}`);
  // What is of the game and was not made with code is a model that is beside its page.
  const models = [...new Set(world.things.map((t) => t.piece))].filter((id) => id.startsWith('my.') && !pieces[id]);
  const [physics] = await Promise.all([
    Physics.open(),
    ...models.map(async (id) => {
      try {
        const piece = await place.modelOf(`${id.slice(3)}.glb`);
        pieces[id] = { ...piece, id };
      } catch (e) {
        console.warn(`[world] ${id}: ${(e as Error).message}`);
      }
    }),
  ]);
  const game = new Game({ ...world, things: world.things.filter((t) => pieces[t.piece]) }, physics, { pt: place.pt, face: place.face, pieces, clock: place.clock, below: how.below, me: place.me, findings, bare: how.bare, hands: how.hands, tumbles: how.tumbles, cast: how.cast });
  game.modelOf = place.modelOf;
  return game;
}
