import { expect, test } from 'zwo/test';

test('two are in the same yard, and know the same', async ({ play }) => {
  const [yara, kiluanji] = await play(2);
  await kiluanji.see('#news');
  const [a, b] = [await yara.room(), await kiluanji.room()];
  expect(a!.people.map((p) => p.name).sort()).toEqual(['Kiluanji', 'Yara']);
  expect(b!.state).toEqual(a!.state);
});

test('when the first one leaves, the next one decides and the game goes on', async ({ play, wait }) => {
  const [yara, kiluanji, nzinga] = await play(3);
  await wait(500);
  await yara.leave();
  await wait(700);
  const seen = await kiluanji.room();
  expect(seen!.people.find((p) => p.id === seen!.host)!.name).toBe('Kiluanji');
  expect((await nzinga.room())!.people).toHaveLength(2);
});
