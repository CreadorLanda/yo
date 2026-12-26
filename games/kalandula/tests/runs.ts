import type { World } from '@zwosocial/world';
import type { Phone, Test } from '@zwosocial/world/testing';
import { ledge, STRETCHES } from '../src/ledges';
import { ledgeAt } from '../src/way';
import { climbs } from './climber';

export type Run = { seconds: number; falls: number; up: boolean; where: string[] };

/** Somebody goes all the way up, by the kind way or by the bold one, as the river lets them, and rings the bell. */
export async function runs(phone: Phone, wait: Test['wait'], way: 'via' | 'atalho', most = 150): Promise<Run> {
  const world = phone.game as unknown as World;
  const { me } = world;
  let [seconds, falls] = [0, 0];
  const where: string[] = [];
  const tick = async (s: number) => {
    await wait(s);
    seconds += s;
  };
  while (seconds < most && !me.get('ms')) {
    const k = ledgeAt(me.at);
    if (k < 0 || !['stand', 'walk', 'run'].includes(me.state)) {
      // In the air or in the water: the river sees to it.
      phone.stop();
      await tick(0.1);
      continue;
    }
    if (k === STRETCHES) {
      phone.go('sino');
      await tick(0.2);
      continue;
    }
    const mine = world.things.filter((t) => t.id.startsWith(String(k)) && t.id.includes('~'));
    const steps = mine.filter((t) => t.tags.includes(way));
    try {
      const it = await climbs({ phone, wait, start: ledge(k), steps, end: ledge(k + 1), hammers: mine.filter((t) => t.piece === 'hammer'), time: () => world.time, river: true }, 45);
      seconds += it.seconds;
      falls += it.falls;
      if (it.swept) where.push(`${k}:${steps[0]?.id.split('~')[0]}`);
    } catch (e) {
      return { seconds, falls, up: false, where: [...where, `${k}: ${(e as Error).message}`] };
    }
  }
  phone.stop();
  return { seconds: me.get('ms') / 1000 || seconds, falls, up: me.get('ms') > 0, where };
}
