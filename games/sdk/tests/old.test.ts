import { expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const HERE = `${import.meta.dir}/../..`;
const GAMES = readdirSync(HERE).filter((id) => existsSync(`${HERE}/${id}/zwo-game.json`));

// The web view of a phone is as old as the phone, or as its last update. These came
// in the last years, and where they are missing a whole rule or a whole game is lost.
test('the page of a game has nothing that a phone of 2020 does not know', () => {
  expect(GAMES.length).toBeGreaterThan(1);
  for (const id of GAMES) {
    const page = readFileSync(`${HERE}/${id}/index.html`, 'utf8');
    for (const [what, since] of [
      [/color-mix\([^)]*\)/, 'Chrome 111, iOS 16.2'],
      [/:has\([^)]*\)/, 'Chrome 105, iOS 15.4'],
      [/[;{\s](translate|rotate|scale):[^;}]*/, 'Chrome 104'],
      [/[;{\s]inset:[^;}]*/, 'Chrome 87'],
    ] as const)
      expect(page.match(what)?.[0], `${id}, only since ${since}`).toBeUndefined();
  }
});
