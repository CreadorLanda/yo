import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play } from '@zwosocial/world/testing';

// Nada aqui sabe onde estão as coisas: pergunta-se ao mundo, e assim isto serve também para a tua ilha.
// Nothing here knows where things are: the world is asked, so this is good for your island too.
test('two friends run on the island, and each sees the coins of the other', async (t) => {
  const { phones: [yara, kiala], wait } = await play('src/main.ts', ['Yara', 'Kiala']);
  // Three, two, one.
  await wait(5);
  const far = (at: readonly number[]) => Math.hypot(at[0] - yara.at[0], at[2] - yara.at[2]) + Math.abs(at[1] - yara.at[1]) * 9;
  const coins = yara.world.all('coin').map((it) => it.at).sort((a, b) => far(a) - far(b));
  if (!coins.length) return t.skip('There are no coins on this island.');
  // Straight to the nearest one, over whatever is on the way, and to the next one when that is no way at all.
  for (const coin of coins) {
    yara.go(coin, 'run', 0.1);
    for (let i = 0; i < 20 && !yara.get('moedas'); i++) {
      yara.jump(0.2);
      await wait(0.4);
    }
    if (yara.get('moedas')) break;
  }
  assert.ok(yara.get('moedas') > 0);
  await wait(1);
  assert.equal(kiala.sees('Yara').get('moedas'), yara.get('moedas'));
});

test('who gets to the finish first wins', async (t) => {
  const { phones: [yara, kiala], wait, until } = await play('src/main.ts', ['Yara', 'Kiala']);
  await wait(5);
  // The way there is for people to find. Here it is only seen what happens at the end of it.
  const [finish] = yara.world.all('gate.finish');
  if (!finish) return t.skip('There is no finish on this island.');
  const ahead = (much: number) => [finish.at[0] + Math.sin((finish.turn * Math.PI) / 180) * much, finish.at[1] + 0.3, finish.at[2] + Math.cos((finish.turn * Math.PI) / 180) * much] as const;
  for (const phone of [yara, kiala]) {
    phone.me.put(ahead(-2));
    phone.go(ahead(2));
    await until(() => phone.puffs.some((puff) => puff.kind === 'confetti'), 5, `${phone.name} at the finish`);
  }
  await until(() => yara.read.includes('Ganhaste'), 10, 'Yara winning');
  await until(() => kiala.read.some((words) => words.startsWith('Yara ganhou')), 5, 'The other one hearing of it');
});
