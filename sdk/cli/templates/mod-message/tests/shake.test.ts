import assert from 'node:assert/strict';
import { test } from 'node:test';
import { group } from '@zwosocial/mod/testing';

test('it goes with the command, and is drawn with the name of whoever sent it', async () => {
  const { phones: [yara, kiala], settle } = await group('src/main.tsx', ['Yara', 'Kiala']);
  yara.command('abanar', 'forte');
  await settle();
  assert.deepEqual(yara.sent[0].data, { how: 'hard' });
  assert.match(kiala.message(yara.sent[0]).text(), /Yara/);
  assert.deepEqual(yara.logs, []);
});
