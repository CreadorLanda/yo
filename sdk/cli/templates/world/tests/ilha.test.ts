import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play } from '@zwosocial/world/testing';

test('two people are on the island, and each sees the coins of the other', async () => {
  const { phones: [yara, kiala], wait } = await play('src/main.ts', ['Yara', 'Kiala']);
  // Three, two, one.
  await wait(5);
  yara.go([-3.6, -23]);
  await wait(3);
  assert.equal(yara.get('moedas'), 1);
  assert.equal(kiala.sees('Yara').get('moedas'), 1);
});

test('the spring throws whoever steps on it up to the first pad', async () => {
  const { phones: [yara], wait } = await play('src/main.ts', ['Yara']);
  await wait(5);
  yara.me.put([-7, 4, -1]);
  await wait(1);
  let high = 0;
  for (let i = 0; i < 20; i++) {
    await wait(0.1);
    high = Math.max(high, yara.at[1]);
  }
  assert.ok(high > 6.4, `only ${high.toFixed(1)} m`);
});
