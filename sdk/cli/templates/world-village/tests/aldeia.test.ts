import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play, type Phone } from '@zwosocial/world/testing';

const nearest = (phone: Phone, piece: string) => {
  const far = (at: readonly number[]) => Math.hypot(at[0] - phone.at[0], at[2] - phone.at[2]);
  return phone.world.all(piece).sort((a, b) => far(a.at) - far(b.at))[0];
};

// Aqui não se ganha nada. Vê-se que os amigos se encontram, que se senta, e que dois andam no mesmo candongueiro.
// Nobody wins anything here. Friends are to find each other, to sit down, and to go about in the same van.
test('three friends meet in the village, sit down and go for a drive', async () => {
  const { phones, wait, until } = await play('src/main.ts', ['Yara', 'Kiala', 'Weza']);
  const [yara, kiala, weza] = phones;
  await wait(1);
  assert.deepEqual(yara.world.people.map((who) => who.name).sort(), ['Kiala', 'Weza', 'Yara']);

  const bench = nearest(weza, 'bench');
  weza.me.put(bench.at);
  await until(() => weza.offers, 5, 'A place to sit');
  weza.press();
  await until(() => yara.sees('Weza').state === 'sit', 5, 'Weza sitting, as Yara sees it');

  const van = nearest(yara, 'car.candongueiro');
  for (const phone of [yara, kiala]) {
    phone.me.put([van.at[0] + 2.2, van.at[1] + 0.3, van.at[2]]);
    await until(() => phone.offers, 5, `${phone.name} at the van`);
    phone.press();
    await until(() => phone.me.riding, 5, `${phone.name} in the van`);
  }
  const from = [...van.at];
  yara.push(90);
  await wait(4);
  assert.ok(Math.hypot(kiala.at[0] - from[0], kiala.at[2] - from[2]) > 5, 'Kiala goes where Yara drives');
});
