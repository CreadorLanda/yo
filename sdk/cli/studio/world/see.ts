import { Vector3 } from 'three';
import type { Seeing } from '../../src/play/driver.ts';
import { dress } from '../../../games/src/colors.ts';
import { Doc } from '../../src/world/doc.ts';
import { Shapes } from '../../src/world/space.ts';
import { ask } from '../host.ts';
import { lookOf } from '../phones/themes.ts';
import { World3 } from './scene.ts';
import { allPieces, models } from './work.ts';

const SIDES = ['south', 'southeast', 'east', 'northeast', 'north', 'northwest', 'west', 'southwest'];
const [WIDE, HIGH] = [1120, 700];

/** A picture of a world for whoever has no window: an agent that is making it. Nothing is open when it is over. */
export async function see(file: string, { at, side, far, high, dark }: Seeing): Promise<string> {
  const got = await ask<{ text?: string }>('world', { file });
  if (typeof got.text !== 'string') throw new Error(`There is no world "${file}".`);
  await models();
  const doc = new Doc(got.text);
  const view = new World3(document.createElement('canvas'), doc, new Shapes(allPieces()), dress(lookOf('official-default', dark).colors.primary, dark), () => true);
  try {
    view.size(WIDE, HIGH);
    const all = view.whole();
    const pitch = side === 'above' ? 88 : (high ?? 28);
    const yaw = Math.max(0, SIDES.indexOf(side)) * 45;
    view.eye.look(at ? new Vector3(...at) : all.middle, at ? 9 : all.r, { yaw, pitch, now: true });
    if (far !== null) view.eye.stand(far);
    // Some pictures, for the shadows and the shapes of what is near to be there.
    for (let i = 0; i < 10; i++) view.draw(30);
    return view.shot();
  } finally {
    view.close();
    view.gl.forceContextLoss();
  }
}
