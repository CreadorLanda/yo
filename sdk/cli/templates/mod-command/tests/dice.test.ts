import assert from 'node:assert/strict';
import { test } from 'node:test';
import { phone } from '@zwosocial/mod/testing';

test('it rolls what was written, and says it in words to whoever has no mod', async () => {
  const yara = await phone('src/main.tsx');
  yara.command('dado', '3d20');
  await yara.settle();
  const { data, text } = yara.sent[0] as { data: { sides: number; faces: number[] }; text: string };
  assert.equal(data.faces.length, 3);
  for (const n of data.faces) assert.ok(n >= 1 && n <= 20);
  assert.equal(text, `Got ${data.faces.join(' + ')}`);
  assert.match(yara.message(yara.sent[0]).text(), /3d20/);
});

test('it says how to write it when it does not understand', async () => {
  const yara = await phone('src/main.tsx', { lang: 'pt' });
  for (const wrong of ['muitos', '99d6', '2d1000', 'd1']) yara.command('dado', wrong);
  await yara.settle();
  assert.equal(yara.sent.length, 0);
  assert.equal(yara.did[0].what, 'toast');
});
