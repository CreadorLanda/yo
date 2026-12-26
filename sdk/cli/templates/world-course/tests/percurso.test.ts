import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play } from '@zwosocial/world/testing';

// Vai-se pelas coisas com a etiqueta "via", pela ordem do ficheiro. O que puseres no caminho leva a mesma etiqueta.
// They go over the things with the tag "via", in the order of the file. What you put on the way gets the same tag.
test('two friends go through the course from end to end, and the first one wins', async () => {
  const { phones, until } = await play('src/main.ts', ['Yara', 'Kiala']);
  const [yara, kiala] = phones;
  await until(() => yara.world.rounds().state === 'playing', 20, 'The count');
  const ways = await Promise.all(
    phones.map(async (phone) => {
      const way = await phone.through('via', { seconds: 200 });
      phone.go(phone.world.all('gate.finish')[0].at);
      return way;
    }),
  );
  assert.deepEqual(ways.map((way) => way.arrived), [true, true]);
  await until(() => [yara, kiala].some((phone) => phone.read.includes('Ganhaste')), 15, 'Somebody winning');
  const [won, lost] = yara.read.includes('Ganhaste') ? [yara, kiala] : [kiala, yara];
  await until(() => lost.read.some((words) => words.startsWith(`${won.name} ganhou`)), 5, 'The other one hearing of it');
});

test('who falls comes back to the last checkpoint', async () => {
  const { phones: [yara], wait, until } = await play('src/main.ts', ['Yara']);
  await until(() => yara.world.rounds().state === 'playing', 20, 'The count');
  const [first] = yara.world.all('gate.check');
  yara.me.put([first.at[0], first.at[1] + 0.3, first.at[2] - 1.5]);
  yara.go([first.at[0], first.at[2] + 1.5]);
  await wait(2);
  yara.me.put([first.at[0] + 40, first.at[1], first.at[2]]);
  await until(() => Math.hypot(yara.at[0] - first.at[0], yara.at[2] - first.at[2]) < 4, 15, 'Coming back');
});
