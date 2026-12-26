import { expect, test } from 'zwo/test';

test('whoever lets go and never holds again falls, and the flight counts', async ({ play }) => {
  const [yara] = await play(1);
  await yara.hold(['50%', '60%'], 300);
  await yara.see('#again', { within: 15_000 });
  expect(await yara.scores()).toHaveLength(1);
});
