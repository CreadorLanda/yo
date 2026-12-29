import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import en from '@/i18n/locales/en';
import { verifySpkSignature } from '@/data/crypto/identity';

/**
 * The steps that use the app on a phone (e2e/) find things by the words on them,
 * and take an hour to say that a word has changed. This says it at once.
 */
const FLOWS = join(import.meta.dir, '../e2e/flows');

/** Words that are not the app's: what we fill in, what the system says, and what a creation of the proof says. */
const NOT_OURS = new Set([
  '/abanar', 'Surprise me', 'I would rather not say', 'Undo', 'Allow', 'Open', '201 555 0123|912 345 678', 'Open in .*', 'alexlanda', '.*via Wave.*', '.*Shakes the chat.*', '.*You shook the chat.*', 'Pairs.*',
  'How many pairs are on the table\\?', 'It is your turn', '8', 'Desk is in', 'Late sun', 'Photo taken.*', 'Strength', '.*Switched off by us.*',
]);

const said: string[] = [];
(function walk(it: unknown) {
  if (typeof it === 'string') said.push(it);
  else if (it && typeof it === 'object') Object.values(it).forEach(walk);
})(en);
const asShown = said.map((s) => s.replace(/\{\{\w+\}\}/g, 'x1'));

test('every word that a step looks for is one that the app says', () => {
  const missing: string[] = [];
  for (const file of readdirSync(FLOWS)) {
    const text = readFileSync(join(FLOWS, file), 'utf8');
    for (const [, key, words] of text.matchAll(/\b(visible|tapOn|text|element|below|above|rightOf|assertVisible|notVisible): '((?:[^']|'')+)'/g)) {
      const looked = words.replaceAll("''", "'").replace(/\$\{\w+\}/g, 'x1');
      if (NOT_OURS.has(looked)) continue;
      // Of several, each has to be one that is said.
      for (const one of looked.split('|')) if (!NOT_OURS.has(one) && !asShown.some((s) => new RegExp(`^(?:${one})$`, 's').test(s))) missing.push(`${file}: ${key} ${one}`);
    }
  }
  expect(missing).toEqual([]);
});

test('the friend of the proof has keys that a phone accepts', async () => {
  const { signedKeys } = await import('../e2e/team.mjs');
  const { identity_key, signed_pre_key } = signedKeys();
  expect(verifySpkSignature(identity_key, signed_pre_key.public_key, signed_pre_key.signature)).toBe(true);
});
