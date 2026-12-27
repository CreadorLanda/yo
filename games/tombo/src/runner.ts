import type { Bot } from '@zwosocial/world';
import { arms, WAY } from './bairro';

/**
 * Somebody who runs the course by themselves. Each has a skill of their own, 0 to 1: how fast, how well they wait, how near the
 * edge they jump. They are not told where anybody is, and they fall as people do.
 */
export function drives(bot: Bot, skill: number, luck: () => number, time: () => number, on: () => boolean) {
  let k = 0,
    off = (luck() - 0.5) * 2,
    held = 0,
    still = 0,
    brave = luck() < 0.35 - skill * 0.25,
    best = Infinity,
    stuck = 0;
  const fresh = () => {
    off = (luck() - 0.5) * 2;
    brave = luck() < 0.4 - skill * 0.3;
    best = Infinity;
    stuck = 0;
  };
  bot.steer((dt) => {
    const [x, y, z] = bot.at;
    if (!on()) return ((k = 0), { x: 0, z: 0 });
    // Back at the last place, or thrown on ahead: the way goes on from there.
    while (k > 0 && WAY[k - 1].at[2] > z + 1.5) k--;
    while (k < WAY.length - 1 && WAY[k].at[2] < z - 0.6 && !WAY[k].jump) (k++, fresh());
    const step = WAY[k];
    if (!step) return { x: 0, z: 0 };
    const to = [step.at[0] + off * (step.wide ?? 0.4), step.at[2]];
    const [dx, dz] = [to[0] - x, to[1] - z],
      far = Math.hypot(dx, dz);
    held = Math.max(0, held - dt);
    if (far < best - 0.05) [best, stuck] = [far, 0];
    else stuck += dt;
    if (far < (step.jump ? 0.45 : 0.6) || (step.jump && z > step.at[2])) {
      const t = time();
      if (step.clear && !brave && !step.clear(t, x) && still < 4) {
        still += dt;
        return { x: 0, z: 0 };
      }
      still = 0;
      if (step.jump) held = 0.42;
      if (k < WAY.length - 1) k++;
      fresh();
    }
    const fast = 0.82 + skill * 0.18;
    // Over an arm that comes round, if they see it in time.
    if (bot.state !== 'jump' && bot.state !== 'fall' && arms(time() + 0.2, bot.at) && !brave) held = Math.max(held, 0.3);
    if (stuck > 1.6) (held = 0.35), (stuck = 0), (off = (luck() - 0.5) * 2);
    const next = WAY[k],
      nx = next.at[0] + off * (next.wide ?? 0.4) - x,
      nz = next.at[2] - z,
      long = Math.hypot(nx, nz) || 1;
    void y;
    return { x: (nx / long) * fast, z: (nz / long) * fast, jump: held > 0 };
  });
}
