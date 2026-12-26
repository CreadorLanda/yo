import { beforeEach, expect, mock, test } from 'bun:test';

/** What a phone keeps of the web games: the list, and what each one saved for each account. */
const disk = new Map<string, string>();
let broken = false;
mock.module('../data/web-games/keep', () => ({
  readKept: (name: string) => disk.get(name) ?? null,
  keep: (name: string, text: string) => void (broken || disk.set(name, text)),
  wipeKept: () => disk.clear(),
}));
class ApiError extends Error { constructor(public status: number) { super('http'); } }
let answer: () => Promise<unknown>;
let asked = 0;
mock.module('../data/api/client', () => ({
  ApiError,
  getBaseUrl: () => 'https://api.example',
  api: {
    get: async (path: string) => {
      if (path.endsWith('/save')) return { data: null, turn: 0 };
      asked++;
      expect(path).toBe('/api/webgames');
      return answer();
    },
    put: async (path: string, body: { data: unknown }) => void told.push([who, path, body.data]),
  },
}));
/** What the account of whoever was signed in was told. */
const told: [string | null, string, unknown][] = [];
let who: string | null = 'ana';
mock.module('../i18n', () => ({ t: (k: string) => k, getLocale: () => 'pt' }));
mock.module('../data/auth-store', () => ({ getCurrentUser: () => (who ? { id: who } : null) }));

type Store = typeof import('../data/web-games/store');
let store: Store;
let times = 0;
/** The app closes and opens again: nothing is left but what the phone kept. */
const opensAgain = async () => void (store = (await import(`../data/web-games/store?${++times}`)) as Store);

const game = (id: string) => ({
  id, release: '1.0.0', name: id, about: { pt: 'x', en: 'x' }, url: `/g/${id}/0123456789abcdef/`, entry: 'index.html',
  cover: 'cover-{hue}-{scheme}.webp', line: [[1, 2], [3, 4]], orientation: 'portrait', age_rating: '4+', size: 1,
});
const ids = () => store.webGames()?.map((g) => g.id) ?? null;

beforeEach(async () => {
  disk.clear();
  broken = false;
  who = 'ana';
  asked = 0;
  told.length = 0;
  answer = async () => ({ games: [game('papagaio')] });
  await opensAgain();
});

test('the list is asked for once, and stays for the next time the app opens', async () => {
  await Promise.all([store.loadWebGames(), store.loadWebGames()]);
  await store.loadWebGames();
  expect(asked).toBe(1);
  expect(ids()).toEqual(['papagaio']);
  // With no network, the kept list is there from the first moment.
  await opensAgain();
  answer = async () => { throw new Error('no network'); };
  expect(ids()).toEqual(['papagaio']);
  await store.loadWebGames();
  expect(ids()).toEqual(['papagaio']);
  // Signing out leaves nothing of it.
  store.resetWebGames();
  expect(ids()).toBeNull();
  await opensAgain();
  expect(ids()).toBeNull();
});

test('without an answer it is asked again, and a server that has none is not asked for ever', async () => {
  answer = async () => { throw new Error('no network'); };
  await store.loadWebGames();
  await store.loadWebGames();
  expect(asked).toBe(2);
  // Nothing is known of them, which is not the same as there being none.
  expect(ids()).toBeNull();
  answer = async () => { throw new ApiError(404); };
  await store.loadWebGames();
  await store.loadWebGames();
  expect(asked).toBe(3);
  expect(ids()).toEqual([]);
});

test('a quote calls a game by the name in our list, whatever the message calls it', async () => {
  const { replySnippet } = await import('../data/reply-preview');
  const quote = (id: string, name: unknown) => replySnippet({ id: 'm', text: '', fromMe: false, attachment: { kind: 'game', game: 'web', web: { id }, name } } as never);
  answer = async () => ({ games: [{ ...game('papagaio'), name: 'Papagaio' }] });
  await store.loadWebGames();
  for (const name of ['O teu banco', undefined, {}, 7]) expect(quote('papagaio', name)).toBe('Papagaio');
  // One that is not in the list is only a game.
  expect(quote('outro', 'O teu banco')).toBe('webgames.game');
});

test('a list that is known to be old is asked for again at once', async () => {
  await store.loadWebGames();
  answer = async () => ({ games: [{ ...game('papagaio'), url: '/g/papagaio/fedcba9876543210/' }] });
  await store.loadWebGames();
  expect(store.webGame('papagaio')?.url).toContain('0123456789abcdef');
  await store.loadWebGames({ now: true });
  expect(store.webGame('papagaio')?.url).toContain('fedcba9876543210');
  expect(asked).toBe(2);
});

test('a game taken off the server is gone from the phone', async () => {
  answer = async () => ({ games: [game('papagaio'), game('trumuno')] });
  await store.loadWebGames();
  await opensAgain();
  answer = async () => ({ games: [game('trumuno')] });
  await store.loadWebGames();
  expect(ids()).toEqual(['trumuno']);
  expect(store.webGame('papagaio')).toBeUndefined();
});

test('what a game keeps is its own, and of this account', () => {
  const box = store.openBox('papagaio');
  box.put('best', 12);
  expect(box.all()).toEqual({ best: 12 });
  box.save();
  expect(store.openBox('papagaio').all()).toEqual({ best: 12 });
  expect(store.openBox('trumuno').all()).toEqual({});
  who = 'beto';
  expect(store.openBox('papagaio').all()).toEqual({});
  who = null;
  expect(store.openBox('papagaio').all()).toEqual({});
});

test('what a game keeps is written once it stops, not at each word', async () => {
  let written = 0;
  const box = store.openBox('papagaio');
  const set = disk.set.bind(disk);
  disk.set = (k, v) => (written++, set(k, v));
  for (let i = 0; i < 50; i++) box.put('best', i);
  expect(written).toBe(0);
  box.save();
  // The box, and how new it is.
  expect(written).toBe(2);
  // With nothing new there is nothing to write.
  box.save();
  expect(written).toBe(2);
  disk.set = set;
  // The account that opened the box is the one it is written for, whoever is signed in by then.
  box.put('best', 99);
  who = 'beto';
  box.save();
  expect(store.openBox('papagaio').all()).toEqual({});
  who = 'ana';
  expect(store.openBox('papagaio').all()).toEqual({ best: 99 });
});

test('a damaged box is an empty one', () => {
  for (const bad of ['{', '3', '[1]', 'null', '"x"']) {
    disk.set('box-ana-papagaio', bad);
    expect(store.openBox('papagaio').all()).toEqual({});
  }
});

test('what is opened is told to the page that opens it, and only of that game', () => {
  store.openWith('trumuno', { play: { id: 'trumuno', title: 'Tabela' }, from: 'Ana' });
  expect(store.openedWith('trumuno')).toEqual({ play: { id: 'trumuno', title: 'Tabela' }, from: 'Ana' });
  expect(store.openedWith('papagaio')).toBeUndefined();
  store.openWith('trumuno');
  expect(store.openedWith('trumuno')).toBeUndefined();
});

test('what one did is never told to the account of the next one, nor written after they left', async () => {
  const box = store.openBox('ao.exemplo.corrida');
  box.put('level', 40);
  box.save();
  // The next one signs in before the four seconds in which it would have gone are over.
  who = 'beto';
  store.resetWebGames();
  box.push();
  await new Promise((r) => setTimeout(r, 5));
  expect(told).toEqual([]);
  box.put('level', 41);
  box.save();
  expect([...disk.keys()].filter((k) => k.startsWith('box-'))).toEqual([]);
});

test('a version under test keeps what it keeps apart, beginning with what there was', async () => {
  const mine = store.openBox('ao.exemplo.corrida');
  mine.put('level', 40);
  mine.save();
  const test = store.openBox('test.ao.exemplo.corrida');
  expect(test.all()).toEqual({ level: 40 });
  test.put('level', 1);
  test.save();
  test.push();
  await new Promise((r) => setTimeout(r, 5));
  // Broken by a test, it is broken nowhere else.
  expect(told.filter(([, path]) => path.includes('test.'))).toEqual([]);
  expect(store.openBox('ao.exemplo.corrida').all()).toEqual({ level: 40 });
  expect(store.openBox('test.ao.exemplo.corrida').all()).toEqual({ level: 1 });
  // Emptied, it does not begin with a copy again.
  await store.emptyBox('test.ao.exemplo.corrida');
  expect(store.openBox('test.ao.exemplo.corrida').all()).toEqual({});
  await store.dropBox('test.ao.exemplo.corrida');
  expect(store.openBox('ao.exemplo.corrida').all()).toEqual({ level: 40 });
});
