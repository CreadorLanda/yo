import { describe, expect, test } from 'bun:test';

import { ageDoor, declare, isYear, leastAge, readDeclared, settled, WAITS } from '../data/creations/age';
import { compareReleases, fitsApp, manifestName, readManifest } from '../data/creations/manifest';
import { numberOf, threadOf } from '../data/creations/thread';

const files = (...paths: string[]) => new Map(paths.map((p) => [p, { hash: 'a'.repeat(64), size: 1 }]));
const game = {
  format: 'zwo.game', version: 1, id: 'ao.exemplo.corrida', release: '1.0.0', name: 'Corrida', about: { pt: 'Chega.', en: 'Arrive.' }, entry: 'index.html', engine: 'godot', orientation: 'landscape', cover: 'cover.webp', icon: 'icon.png',
  players: { min: 2, max: 8 }, leaderboards: [{ id: 'best', name: { pt: 'Melhor', en: 'Best' }, order: 'asc', unit: 'ms', min: 10, max: 600 }], permissions: ['rooms'], min_app_version: '1.4.0',
};
const sealed = { id: 'ao.exemplo.corrida', kind: 'game' as const, release: '1.0.0', files: files('index.html', 'cover.webp', 'icon.png', 'zwo-game.json'), permissions: ['rooms', 'network'], network: ['api.exemplo.ao'] };
const readGame = (more: object = {}) => readManifest(JSON.stringify({ ...game, ...more }), sealed);

describe('a game', () => {
  test('is read from the file that was signed', () => {
    expect(readGame()).toEqual({
      name: 'Corrida', about: { pt: 'Chega.', en: 'Arrive.' }, permissions: ['rooms', 'network'], network: ['api.exemplo.ao'], icon: 'icon.png', app: '1.4.0',
      game: { entry: 'index.html', landscape: true, cover: 'cover.webp', players: { min: 2, max: 8 }, engine: 'godot', boards: [{ id: 'best', name: { pt: 'Melhor', en: 'Best' }, ascending: true, unit: 'ms', min: 10, max: 600 }] },
    });
    expect(manifestName('game')).toBe('zwo-game.json');
  });
  test('asks for what was signed, whatever its own file says', () => {
    expect(readGame({ permissions: ['storage'], network: ['other.ao'] })).toMatchObject({ permissions: ['rooms', 'network'], network: ['api.exemplo.ao'] });
  });
  test('opens only a page that is in the package', () => {
    for (const entry of ['other.html', '../index.html', 'https://evil.example/', undefined, 7]) expect(readGame({ entry })).toBeNull();
  });
  test('without a name it cannot be spoken of', () => {
    expect(readGame({ name: ' ' })).toBeNull();
    expect(readGame({ about: {} })).toBeNull();
  });
  test('of another id, release or format is not this one', () => {
    for (const more of [{ id: 'ao.exemplo.outra' }, { release: '1.0.1' }, { format: 'zwo.mod' }, { version: 2 }]) expect(readGame(more)).toBeNull();
    expect(readManifest('{', sealed)).toBeNull();
    expect(readManifest('[]', sealed)).toBeNull();
  });
  test('with odd numbers is played by one', () => {
    expect(readGame({ players: { min: 9, max: 99 } })?.game?.players).toEqual({ min: 1, max: 1 });
    expect(readGame({ players: { min: 5, max: 3 } })?.game?.players).toEqual({ min: 1 + 2, max: 3 });
    expect(readGame({ players: null, engine: '<b>', line: [[1, 2]], leaderboards: {} })?.game).toMatchObject({ players: { min: 1, max: 1 }, engine: 'other', boards: [] });
  });
});

describe('a mod, a theme and a filter', () => {
  const mod = (kind: 'mod' | 'theme' | 'filter', more: object) =>
    readManifest(JSON.stringify({ format: 'zwo.mod', version: 1, id: 'ao.exemplo.x', release: '1.0.0', name: 'X', about: { pt: 'x', en: 'x' }, kind, ...more }), { id: 'ao.exemplo.x', kind, release: '1.0.0', files: files('main.js', 'resources/theme.yo.json', 'filter.json'), permissions: ['message.send'], network: [] });
  test('each has the one thing that makes it what it is', () => {
    expect(mod('mod', { script: { entry: 'main.js' }, bot: 'abanar_bot', dependencies: [{ module: '@zwosocial/mod/ui', version: '1.2.0' }, { module: 'x' }] })?.mod).toEqual({ script: 'main.js', modules: [{ name: '@zwosocial/mod/ui', major: 1 }], bot: 'abanar_bot' });
    expect(mod('theme', { theme: 'resources/theme.yo.json', resources: 'resources/' })?.mod).toEqual({ theme: 'resources/theme.yo.json', resources: 'resources/', modules: [] });
    expect(mod('filter', { filter: 'filter.json' })?.mod).toEqual({ filter: 'filter.json', modules: [] });
    expect(mod('mod', {})).toBeNull();
    expect(mod('theme', {})).toBeNull();
  });
  test('nothing runs in a theme or in a filter', () => {
    expect(mod('theme', { theme: 'resources/theme.yo.json', script: { entry: 'main.js' } })).toBeNull();
    expect(mod('filter', { filter: 'filter.json', script: { entry: 'main.js' } })).toBeNull();
    expect(mod('theme', { kind: 'mod', theme: 'resources/theme.yo.json' })).toBeNull();
  });
  test('what was made for modules this app does not have waits for the app', () => {
    const app = { version: '1.4.0', modules: { '@zwosocial/mod/ui': 1 } };
    const made = (dependencies: object[], min_app_version?: string) => mod('mod', { script: { entry: 'main.js' }, dependencies, min_app_version })!;
    expect(fitsApp(made([{ module: '@zwosocial/mod/ui', version: '1.9.9' }]), app)).toBe(true);
    expect(fitsApp(made([{ module: '@zwosocial/mod/ui', version: '2.0.0' }]), app)).toBe(false);
    expect(fitsApp(made([{ module: '@zwosocial/mod/camera', version: '1.0.0' }]), app)).toBe(false);
    expect(fitsApp(made([{ module: 'toString', version: '1.0.0' }]), app)).toBe(false);
    expect(fitsApp(made([], '1.4.1'), app)).toBe(false);
    expect(fitsApp(made([], '1.4'), app)).toBe(true);
  });
});

test('releases in order', () => {
  expect(['1.10.0', '1.2.0', '1.2.10', '0.9.9'].sort(compareReleases)).toEqual(['0.9.9', '1.2.0', '1.2.10', '1.10.0']);
  expect(compareReleases('1.4', '1.4.0')).toBe(0);
});

test('a creation without a line has one of its own, always the same', () => {
  const [a, b] = [threadOf('ao.exemplo.corrida'), threadOf('ao.exemplo.outra')];
  expect(a).toEqual(threadOf('ao.exemplo.corrida'));
  expect(a).not.toEqual(b);
  for (let i = 0; i < 200; i++) for (const [x, y] of threadOf(`ao.exemplo.n${i}`)) expect(x >= 100 && x <= 900 && y >= 380 && y <= 930).toBe(true);
  expect(numberOf('a')).not.toBe(numberOf('b'));
});

describe('the age somebody says', () => {
  const at = (day: string) => new Date(`${day}T12:00:00`).getTime();
  const now = at('2026-06-15');
  test('is counted without knowing the birthday, so never too high', () => {
    expect(leastAge({ year: 2010, at: now }, now)).toBe(15);
    expect(leastAge({ year: 2010, at: now }, at('2027-01-01'))).toBe(16);
    expect(leastAge({ year: 2026, at: now }, now)).toBe(0);
  });
  test('opens what it is enough for, and asks only when it matters', () => {
    expect(ageDoor(4, null, now)).toBe('open');
    expect(ageDoor(9, null, now)).toBe('ask');
    expect(ageDoor(13, { year: 2010, at: 0 }, now)).toBe('open');
    expect(ageDoor(16, { year: 2010, at: 0 }, now)).toBe('closed');
  });
  test('younger holds at once, older only a day later', () => {
    const said = declare(null, 2012, now);
    expect(declare(said, 2014, now + 5)).toEqual({ year: 2014, at: now + 5 });
    const older = declare(said, 2000, now + 1000);
    expect(ageDoor(16, older, now + 1000)).toBe('closed');
    expect(ageDoor(16, older, now + 1000 + WAITS - 1)).toBe('closed');
    expect(ageDoor(16, older, now + 1000 + WAITS)).toBe('open');
    expect(settled(older, now + 1000 + WAITS)).toEqual({ year: 2000, at: now });
  });
  test('asking again does not begin the wait anew, nor end it', () => {
    const older = declare(declare(null, 2012, now), 2000, now);
    expect(declare(older, 2000, now + 3600_000)).toEqual(older);
    expect(declare(older, 1999, now + 3600_000).next).toEqual({ year: 1999, from: now + 3600_000 + WAITS });
    // Back to what it was: nothing waits any more.
    expect(declare(older, 2012, now + 3600_000).next).toBeUndefined();
  });
  test('is a year somebody can have been born in', () => {
    expect([2026, 2027, 1906, 1907, 2000.5, NaN].map((y) => isYear(y, now))).toEqual([true, false, false, true, false, false]);
    expect(readDeclared({ year: 2000, at: 1, next: { year: 'x' } })).toEqual({ year: 2000, at: 1 });
    expect(readDeclared({ year: '2000', at: 1 })).toBeNull();
    expect(readDeclared(null)).toBeNull();
  });
});
