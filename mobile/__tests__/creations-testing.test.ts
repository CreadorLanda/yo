import { expect, test } from 'bun:test';

import { buildTested, readInvitation, readTest, readTrials, SEES } from '@/data/creations/testing-model';

const API = 'https://zwo.example';
const creation = { id: 'ao.exemplo.corrida', kind: 'game', name: 'Corrida', about: { pt: 'a', en: 'a' }, age_rating: '9+', release: '1.2.0', creator: { handle: 'exemplo', name: 'Exemplo' } };

test('what somebody tests, with the version they would get and until when', () => {
  const [trial, ...others] = readTrials({ items: [{ creation, version: '1.3.0', expires_at: '2027-03-01T00:00:00Z', state: 'in', notes: 'Experimentem a chuva' }, { creation: { ...creation, age_rating: '18+' } }, null] }, API);
  expect(others).toEqual([]);
  expect([trial.release, trial.state, trial.notes, trial.ends]).toEqual(['1.3.0', 'in', 'Experimentem a chuva', Date.UTC(2027, 2, 1)]);
  // Whatever else it says, nobody is in until the server says "in".
  expect(readTrials({ items: [{ creation, version: 'x', state: 'yes' }] }, API)[0]).toMatchObject({ release: '1.2.0', state: 'invited' });
  expect(readTrials([], API)).toEqual([]);
});

test('the test of one creation comes flat', () => {
  expect(readTest({ ...creation, build: 'b', state: 'in', expires_at: '2027-03-01T00:00:00Z' }, API)).toMatchObject({ release: '1.2.0', state: 'in' });
  expect(readTest({ creation }, API)).toBeNull();
});

test('an invitation says what will be seen, and never less than there is', () => {
  const sees = (told: unknown) => readInvitation({ creation, sees: told }, API)!.sees;
  expect(sees(['errors', 'name'])).toEqual(['name', 'errors']);
  // A word that this app has no sentence for: it says all it knows, and hides nothing.
  expect(sees(['name', 'location'])).toEqual(SEES);
  expect(sees([])).toEqual(SEES);
  expect(sees(undefined)).toEqual(SEES);
  expect(readInvitation({ sees: ['name'] }, API)).toBeNull();
});

test('a comment is about the version that was tested, and not about the one of the gallery that is on the phone', () => {
  const trial = readTest({ ...creation, build: 'tested-2', state: 'in' }, API)!;
  expect(buildTested(trial, { channel: 'public', build: 'gallery-1' })).toBe('tested-2');
  expect(buildTested(trial, undefined)).toBe('tested-2');
  // An older one is still open here, and it is that one they saw.
  expect(buildTested(trial, { channel: 'beta', build: 'tested-1' })).toBe('tested-1');
  // One that lies over it to be reviewed is not what they test.
  expect(buildTested(trial, { channel: 'beta', build: 'x', over: true })).toBe('tested-2');
});
