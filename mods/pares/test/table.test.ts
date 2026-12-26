import { expect, test } from 'bun:test';
import { group, phone, type Page, type Phone } from '@zwosocial/mod/testing';

const MAIN = `${import.meta.dir}/../src/main.tsx`;
const SIZE = { width: 360, height: 420 };
/** Where the cards of a table of 16 are, on a canvas of this size: four by four. */
const GAP = 8;
const W = Math.min((SIZE.width - GAP * 5) / 4, ((SIZE.height - GAP * 5) / 4) * 0.8);
const H = W / 0.8;
const spot = (i: number) => {
  const [left, top] = [(SIZE.width - 4 * (W + GAP) + GAP) / 2, (SIZE.height - 4 * (H + GAP) + GAP) / 2];
  return [left + (i % 4) * (W + GAP) + W / 2, top + Math.floor(i / 4) * (H + GAP) + H / 2] as const;
};
const tap = (page: Page, i: number) => {
  page.touchCanvas('down', ...spot(i));
  page.touchCanvas('up', ...spot(i));
};
const deal = async (people?: string[]) => {
  const g = await group(MAIN, people ?? ['Yara', 'Kiala'], { lang: 'pt' });
  g.phones[0].button();
  await g.settle();
  g.phones[0].page().press('8');
  await g.settle();
  return g;
};
/** Turns a card on the phone of whoever's turn it is. */
const playing = (phones: Phone[]) => phones.find((p) => p.page().text().includes('É a sua vez'));

test('whoever deals plays first, and the chat gets one invitation', async () => {
  const { phones: [yara, kiala], settle } = await deal();
  expect(yara.sent).toEqual([{ type: 'table', data: null, text: 'Pus uma mesa de Pares. Quem joga?', from: 'Yara' }]);
  expect(yara.page().text()).toContain('É a sua vez');
  const invitation = kiala.message(yara.sent[0]);
  invitation.press('Jogar');
  await settle();
  expect(kiala.page().text()).toContain('É a vez de Yara');
  expect(await yara.page().run(1.5, SIZE)).toBeGreaterThan(100);
  expect([...yara.logs, ...kiala.logs]).toEqual([]);
});

test('two play a whole game, and both see the same end', async () => {
  const { phones, settle, wait } = await deal();
  const [yara, kiala] = phones;
  kiala.button();
  await settle();
  kiala.page().press('Jogar também');
  await settle();
  // They remember nothing, so they are lucky sooner or later.
  for (let i = 0; i < 3000; i++) {
    const p = playing(phones);
    if (!p) break;
    await p.page().run(0.02, SIZE);
    tap(p.page(), Math.floor(Math.random() * 16));
    await wait(700);
  }
  const [one, two] = [yara.page().text(), kiala.page().text()];
  expect(one).toMatch(/Vitória|ganhou|Empate/);
  expect(two).toMatch(/Vitória|ganhou|Empate/);
  const points = (text: string) => text.split('\n').slice(0, 2).map(Number);
  expect(points(one)).toEqual(points(two));
  expect(points(one).reduce((a, b) => a + b, 0)).toBe(8);
  expect(one).toContain('Outra?');
  expect(phones.flatMap((p) => p.logs)).toEqual([]);
});

test('nobody plays in the turn of somebody else', async () => {
  const { phones: [, kiala], settle } = await deal();
  kiala.button();
  await settle();
  kiala.page().press('Jogar também');
  await settle();
  await kiala.page().run(0.1, SIZE);
  tap(kiala.page(), 0);
  await settle();
  expect(kiala.did).toContainEqual({ what: 'toast', text: 'É preciso esperar por Yara', kind: 'info' });
  expect(kiala.page().text()).toContain('É a vez de Yara');
});

test('one alone plays too', async () => {
  const p = await phone(MAIN, { lang: 'en' });
  p.command('pares');
  await p.settle();
  p.page().press('12');
  await p.settle();
  expect(p.page().text()).toContain('It is your turn');
  expect(p.page().text()).toContain('24 cards on the table');
});

test('the turn of somebody who went away is passed', async () => {
  const { phones: [yara, kiala], settle, wait } = await deal();
  kiala.button();
  await settle();
  kiala.page().press('Jogar também');
  await settle();
  expect(kiala.page().has('Passar a vez de Yara')).toBe(false);
  await wait(22_000);
  kiala.page().press('Passar a vez de Yara');
  await settle();
  expect(kiala.page().text()).toContain('É a sua vez');
  expect(yara.page().text()).toContain('É a vez de Kiala');
});
