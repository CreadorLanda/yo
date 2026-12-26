import assert from 'node:assert/strict';
import { test } from 'node:test';
import { group } from '@zwosocial/mod/testing';

test('what one draws, everybody sees', async () => {
  const { phones: [yara, kiala], settle } = await group('src/main.tsx', ['Yara', 'Kiala']);
  yara.button();
  kiala.button();
  await settle();
  const empty = await kiala.page().run(0.1);

  await yara.page().run(0.1);
  yara.page().touchCanvas('down', 20, 20);
  for (let i = 1; i < 20; i++) yara.page().touchCanvas('move', 20 + i * 15, 20 + i * 9);
  yara.page().touchCanvas('up', 320, 200);
  await settle();
  assert.ok((await kiala.page().run(0.1)) > empty, 'the line of Yara is on the board of Kiala');

  // Kiala has nothing to take back. Yara has.
  assert.throws(() => kiala.page().press('Undo'), /cannot be pressed/);
  yara.page().press('Undo');
  await settle();
  assert.equal(await kiala.page().run(0.1), empty);
  assert.deepEqual([...yara.logs, ...kiala.logs], []);
});
