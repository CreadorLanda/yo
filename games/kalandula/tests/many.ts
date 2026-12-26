// Many ways up, one after the other, by somebody alone: bun tests/many.ts <from> <how many> [via|atalho] [clumsy]
import type { World } from '@zwosocial/world';
import { play } from '@zwosocial/world/testing';
import { wayOf } from '../src/way';
import { clumsy } from './clumsy';
import { runs } from './runs';

const [from, many, way = 'via'] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 5), process.argv[4] as 'via' | 'atalho'];
for (let seed = from; seed < from + many; seed++) {
  const test = await play(`${import.meta.dirname}/../src/main.ts`, ['Yara']);
  const world = test.phones[0].game as unknown as World;
  world.set('way', seed);
  await test.wait(3.4);
  const it = await runs(process.argv[5] ? clumsy(test.phones[0], seed) : test.phones[0], test.wait, way);
  console.log(JSON.stringify({ seed, way, up: it.up, s: Math.round(it.seconds * 10) / 10, falls: it.falls, where: it.where, names: wayOf(seed).map((s) => `${s.name}${s.flip ? '*' : ''}`).join(' ') }));
  test.close();
}
