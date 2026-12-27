import { expect, test } from 'zwo/test';

declare const game: { dots: { x: number }[]; breaks(): void };

test('a touch leaves a dot, and the count is kept', async ({ play }) => {
  const [yara] = await play(1);
  await yara.tap(180, 300);
  await yara.tap('50%', '60%');
  await yara.see(() => game.dots.length === 2);
  expect(await yara.kept()).toEqual({ dots: 2 });
  await yara.reload();
  expect(await yara.see('#who')).toMatch(/2$/);
});

test('somebody else finds the card that was sent', async ({ play }) => {
  const [yara, kiluanji] = await play(2, { theme: 'coral-dawn' });
  await yara.tap('#send');
  expect(await yara.answer(true)).toMatchObject({ title: 'Pontos' });
  await kiluanji.enter({ from: 'Yara', data: { mine: 3 } });
  expect(await kiluanji.eval(() => (window as unknown as { game: { start(): unknown } }).game.start())).toEqual({ from: 'Yara', data: { mine: 3 } });
});

test.skip('nobody plays this one', () => {});
