import assert from 'node:assert/strict';
import { test } from 'node:test';
import { group } from '@zwosocial/mod/testing';

test('what one pays, everybody sees, and only they take it out', async () => {
  const { phones: [yara, kiala], settle } = await group('src/main.tsx', ['Yara', 'Kiala'], { lang: 'pt' });
  yara.button();
  kiala.button();
  await settle();

  yara.page().press('Paguei uma coisa');
  await settle();
  yara.page().write('O quê', 'Gelo');
  yara.page().write('Quanto', '10,50');
  yara.page().press('Juntar');
  await settle();

  // The sheet is closed, and the page is under it.
  yara.button();
  await settle();
  assert.match(kiala.page().text(), /Gelo/);
  assert.match(kiala.page().text(), /Yara\n5,25/);
  assert.match(kiala.page().text(), /Tu\n−5,25/);
  assert.equal(kiala.page().has('Tirar'), false);

  yara.page().press('Tirar');
  await settle();
  assert.match(kiala.page().text(), /Ainda ninguém pagou nada/);
  assert.deepEqual([...yara.logs, ...kiala.logs], []);
});
