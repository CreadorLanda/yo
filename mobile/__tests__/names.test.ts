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
const THIRD_PARTY = [/(^|[^A-Za-z])uno(?![a-z])/, /Uno(?![a-z])/, /\bUNO\b/, /Connect 4/i, /Game of Life|Jogo da Vida/i];
/**
 * Where each side keeps the id that released apps send and read, which nobody
 * sees, with its tests and the migration that first stored it.
 */
const MAY_KNOW = [
  'mobile/data/play-model.ts',
  'mobile/__tests__/play-model.test.ts',
  'mobile/__tests__/names.test.ts',
  'server/internal/modules/play/engine/engine.go',
  'server/internal/modules/play/engine/engine_test.go',
  'server/migrations/0100_play.',
  // The list of games in the database is written whole each time one joins it.
  'server/migrations/0105_play_burro.',
  'server/migrations/0108_play_sueca.',
  'server/migrations/0109_play_ludo.',
  'server/migrations/0145_play_life.',
  'server/migrations/0138_play_web.',
  'server/migrations/0152_play_irrites.',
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
        // The API page has to say which id goes over the wire, as code.
        const said = file.endsWith('/api.md') ? line.replaceAll('`uno`', '') : line;
        if (THIRD_PARTY.some((name) => name.test(said))) hits.push(`${file}:${i + 1}: ${line.trim().slice(0, 120)}`);
      });
    }
    expect(read, `files read by ${pattern}`).toBeGreaterThan(0);
  }
  expect(hits).toEqual([]);
});
