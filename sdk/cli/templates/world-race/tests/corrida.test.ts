import { test } from 'node:test';
import { play, type Phone } from '@zwosocial/world/testing';

// As faixas que empurram têm a etiqueta "estrada", e mostram o caminho. Se mudares a estrada, muda-as com ela.
// The strips that push have the tag "estrada", and show the way. When you change the road, change them with it.
test('two friends drive from one end of the canyon to the other, and the first one wins', async () => {
  const { phones, wait, until } = await play('src/main.ts', ['Yara', 'Kiala']);
  const [yara, kiala] = phones;
  const far = (phone: Phone, at: readonly number[]) => Math.hypot(at[0] - phone.at[0], at[2] - phone.at[2]);
  await until(() => yara.world.rounds().state === 'playing', 20, 'The count');
  await Promise.all(
    phones.map(async (phone) => {
      const [car] = phone.world.all('car.buggy').sort((a, b) => far(phone, a.at) - far(phone, b.at));
      phone.go(car.at, 'run', 0.5);
      await until(() => phone.offers, 10, `${phone.name} at a car`);
      phone.press();
      await until(() => phone.me.riding, 5, `${phone.name} in a car`);
      const way = [...phone.world.all('estrada'), ...phone.world.all('gate.finish')].map((it) => it.at);
      // The first strips may be behind them already.
      let next = way.indexOf([...way.slice(0, 4)].sort((a, b) => far(phone, a) - far(phone, b))[0]) + 1;
      while (yara.world.rounds().state === 'playing' && next < way.length) {
        phone.go(way[next], 'run', 0.5);
        if (far(phone, way[next]) < 6) next++;
        await wait(0.05);
      }
    }),
  );
  await until(() => phones.some((phone) => phone.read.includes('Ganhaste')), 15, 'Somebody winning');
  const [won, lost] = yara.read.includes('Ganhaste') ? [yara, kiala] : [kiala, yara];
  await until(() => lost.read.some((words) => words.startsWith(`${won.name} ganhou`)), 5, 'The other one hearing of it');
});
