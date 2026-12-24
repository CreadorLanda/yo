import { expect, test } from 'bun:test';
import { Glob } from 'bun';
import { join } from 'node:path';

/**
 * Our games carry our names. A name that belongs to someone else must not come
 * back in a text, a comment or an identifier.
 */

const ROOT = join(import.meta.dir, '..', '..');
const WHERE = [
  'mobile/{app,components,constants,data,i18n,__tests__}/**/*.{ts,tsx,json}',
  'server/{cmd,internal,migrations}/**/*.{go,sql}',
  'CHANGELOG.md',
  // One each: Bun's Glob reads nothing when a brace holds a slash.
  'docs/tech/**/*.md',
  'docs/pt/tech/**/*.md',
];
const THIRD_PARTY = [/(^|[^A-Za-z])uno(?![a-z])/, /Uno(?![a-z])/, /\bUNO\b/, /Connect 4/i];
/** The one reader of old cards, its tests, and the migrations that knew the name. */
const MAY_KNOW = [
  'mobile/data/play-model.ts',
  'mobile/__tests__/play-model.test.ts',
  'mobile/__tests__/names.test.ts',
  'server/internal/modules/play/engine/engine_test.go',
  'server/migrations/0100_play.',
  'server/migrations/0105_play_maka.',
];

test("no game carries someone else's name", async () => {
  const hits: string[] = [];
  for (const pattern of WHERE) {
    let read = 0;
    for await (const file of new Glob(pattern).scan(ROOT)) {
      if (MAY_KNOW.some((known) => file.startsWith(known))) continue;
      read += 1;
      const lines = (await Bun.file(join(ROOT, file)).text()).split('\n');
      lines.forEach((line, i) => {
        if (THIRD_PARTY.some((name) => name.test(line))) hits.push(`${file}:${i + 1}: ${line.trim().slice(0, 120)}`);
      });
    }
    expect(read, `files read by ${pattern}`).toBeGreaterThan(0);
  }
  expect(hits).toEqual([]);
});
