import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { dockSizes } from '@/data/call-grid';

const ROOT = join(import.meta.dir, '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

function filesWith(pattern: RegExp): string[] {
  return ['app', 'components']
    .flatMap((dir) => readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' }).map((file) => `${dir}/${file.replaceAll('\\', '/')}`))
    .filter((path) => path.endsWith('.tsx') && pattern.test(read(path)))
    .sort();
}

const PLACES = ['app/call/[id].tsx', 'app/call/[id].web.tsx', 'components/live/live-stage.tsx', 'app/live/[id].web.tsx'];

test('only a story, and the camera that reads a code, keep dark whatever the theme is', () => {
  expect(filesWith(/<DarkTable\b|useTable\(true\)|<ScreenBackdrop dark \/>/)).toEqual(['components/developer/scanner.tsx', 'components/story/play-card.tsx']);
});

test('a call or a live with a game in it is not a picture: its bars take the theme too', () => {
  expect(/picture = inGame/.test(read('app/call/[id].web.tsx'))).toBe(false);
  expect(/<StatusBar style="light" \/>/.test(read('app/call/[id].tsx'))).toBe(false);
});

test('calls and lives open the same list as a chat, from the same button', () => {
  const having = (part: string) => PLACES.filter((path) => read(path).includes(part));
  expect(having('<GamesButton')).toEqual(PLACES);
  expect(having('<GamesFromBelow')).toEqual(PLACES);
  expect(having('PickGameSheet')).toEqual([]);
});

test('the controls of a call fit in one row from 320 points up, each still easy to hit', () => {
  for (let w = 320; w <= 430; w += 1) {
    const { round, games } = dockSizes(w);
    // Speaker, camera, microphone, the lens and hanging up, and the games, in
    // what the row's margins of 12 leave, with 2 between them.
    expect(5 * round + games + 5 * 2).toBeLessThanOrEqual(w - 2 * 12);
    expect(Math.min(round, games * (58 / 62))).toBeGreaterThanOrEqual(44);
  }
  expect(dockSizes(430)).toEqual({ round: 56, games: 62 });
});
