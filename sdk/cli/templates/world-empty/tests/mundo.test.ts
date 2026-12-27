import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play } from '@zwosocial/world/testing';

test('two friends are in the same world, and each sees where the other goes', async () => {
  const { phones: [yara, kiala], wait } = await play('src/main.ts', ['Yara', 'Kiala']);
  await wait(1);
  const [x, , z] = yara.at;
  yara.go([x * 0.6, z * 0.6]);
  await wait(3);
  const seen = kiala.sees('Yara').at;
  assert.ok(Math.hypot(seen[0] - x, seen[2] - z) > 3);
  assert.ok(Math.hypot(seen[0] - yara.at[0], seen[2] - yara.at[2]) < 1);
});
