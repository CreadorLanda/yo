import { test } from 'node:test';
import { play } from '@zwosocial/world/testing';

// O caminho é sempre para a mais próxima de quem o faz, onde quer que as ponhas.
// Each one always goes to the nearest one, wherever you put them.
test('two friends take coins until the time is over, and who has more wins', async () => {
  const { phones, wait, until } = await play('src/main.ts', ['Yara', 'Kiala']);
  const [yara, kiala] = phones;
  const round = yara.world.rounds();
  await until(() => round.state === 'playing', 20, 'The count');
  await Promise.all(
    phones.map(async (phone, slow) => {
      while (round.state === 'playing') {
        const [x, y, z] = phone.at;
        const far = ([a, b, c]: readonly number[]) => Math.hypot(a - x, c - z) + Math.max(0, b - y - 1.6) * 99;
        const [near] = phone.world.all('coin').filter((it) => it.there).map((it) => it.at).sort((a, b) => far(a) - far(b));
        // Kiala stops to look at the sea now and then.
        if (near) phone.go(near, slow ? 'walk' : 'run', 0.1);
        await wait(0.5);
      }
    }),
  );
  await until(() => yara.read.includes('Ganhaste'), 10, 'Yara winning');
  await until(() => kiala.read.some((words) => words.startsWith('Yara ganhou')), 5, 'The other one hearing of it');
});
