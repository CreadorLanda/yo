// One stretch by one way, for whoever is making it: bun tests/one.ts raizes via 3
import { readFileSync } from 'node:fs';
import type { World } from '@zwosocial/world';
import { play } from '@zwosocial/world/testing';
import { climbs } from './climber';

const [name, way = 'via', many = '1'] = process.argv.slice(2);
const file = JSON.parse(readFileSync(`${import.meta.dirname}/../stretches/${name}.world.json`, 'utf8'));
// Its ends are guides in the editor. Here they are to stand on.
for (const thing of file.things) delete thing.guide;
for (let k = 0; k < Number(many); k++) {
  let world!: World;
  const test = await play(async ({ open }: any) => void (world = await open(file, { hands: true })), ['Yara']);
  await test.wait(0.5 + k * 0.37);
  world.me.put([0, 0.1, -1], 0);
  await test.wait(0.4);
  const steps = file.things.filter((t: any) => t.tags?.includes(way)).map((t: any) => world.things.find((x) => x.id === t.id)!);
  try {
    const it = await climbs({ phone: test.phones[0], wait: test.wait, start: [0, 0, -1], steps, end: [0, 8, 24.4], hammers: world.all('hammer'), time: () => world.time });
    console.log(name, way, `${it.seconds.toFixed(1)} s, ${it.falls} falls, ${it.hangs} hangs`);
  } catch (e) {
    console.log(name, way, 'NO', (e as Error).message);
  }
  test.close();
}
