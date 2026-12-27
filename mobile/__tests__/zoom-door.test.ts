import { beforeEach, expect, mock, test } from 'bun:test';

/** Opening something out of what was touched: where from, and what is seen behind it. */
let os = 'android';
let shot: (() => Promise<string>) | null = null;
const thrown: string[] = [];
mock.module('react-native', () => ({
  Platform: { get OS() { return os; } },
  Dimensions: { get: () => ({ width: 400, height: 800 }) },
}));
mock.module('react-native-view-shot', () => ({
  captureScreen: () => (shot ? shot() : Promise.reject(new Error('no'))),
  releaseCapture: (uri: string) => thrown.push(uri),
}));
let reads = true;
mock.module('expo-image', () => ({ Image: { loadAsync: async (uri: string) => { if (!reads) throw new Error('no'); return { drawn: uri }; } } }));

const { closeDoor, doorOf, findSpot, holdSpot, openDoor } = await import('../components/motion/zoom-door');

const node = (x: number, y: number, w = 60, h = 60) => ({
  measure: (cb: (...a: number[]) => void) => cb(0, 0, w, h, x, y),
});
let undo: (() => void)[] = [];
const put = (key: string, screen: string, n: ReturnType<typeof node>, r = 8) => undo.push(holdSpot({ key, screen, r, node: () => n }));
beforeEach(() => {
  undo.forEach((u) => u());
  undo = [];
  os = 'android';
  shot = null;
  thrown.length = 0;
  reads = true;
});

test('it opens from the one that was touched, though the same story is twice on the page', async () => {
  put('s1', 'feed', node(10, 10));
  const id = await openDoor({ key: 's1', screen: 'feed', r: 8, node: () => node(200, 300) });
  expect(doorOf(id)?.from).toEqual({ x: 200, y: 300, w: 60, h: 60, r: 8 });
});

test('it goes back to wherever the story on screen is now', async () => {
  put('s1', 'feed', node(10, 10));
  put('s2', 'feed', node(80, 10));
  const id = await openDoor({ key: 's1', screen: 'feed', r: 8, node: () => node(10, 10) });
  expect(await findSpot(id, ['s2'])).toMatchObject({ x: 80, y: 10 });
});

test('one that is not on the page goes back to another by the same person', async () => {
  put('s3', 'feed', node(80, 10));
  const id = await openDoor({ key: 's1', screen: 'feed', r: 8, node: () => node(10, 10) });
  expect(await findSpot(id, ['s2', 's3'])).toMatchObject({ x: 80 });
});

test('a pill is no rounder than a circle', async () => {
  const id = await openDoor({ key: 's1', screen: 'feed', r: 999, node: () => node(10, 10, 44, 44) });
  expect(doorOf(id)?.from?.r).toBe(22);
});

test('in a browser it is where it is seen, in a list that is drawn upside down too', async () => {
  os = 'web';
  // There `measure` adds up where the parents are, and knows nothing of a list turned over.
  const card = { ...node(180, 90, 160, 240), measureInWindow: (cb: (...a: number[]) => void) => cb(180, 470, 160, 240) };
  put('card', 'chat', card);
  const id = await openDoor({ key: 'tile', screen: 'chat', r: 8, node: () => card }, { web: true });
  expect(doorOf(id)?.from).toMatchObject({ x: 180, y: 470, w: 160, h: 240 });
  expect(await findSpot(id, ['card'])).toMatchObject({ x: 180, y: 470 });
});

test('not to one out of sight, nor to one on another screen', async () => {
  const id = await openDoor({ key: 's1', screen: 'feed', r: 8, node: () => node(10, 10) });
  put('s2', 'feed', node(900, 10));
  put('s3', 'profile', node(80, 10));
  expect(await findSpot(id, ['s2'])).toBeNull();
  expect(await findSpot(id, ['s3'])).toBeNull();
  expect(await findSpot(undefined, ['s2'])).toBeNull();
});

test('an iPhone takes the page behind away, so a picture of it is kept, and where all of them were', async () => {
  os = 'ios';
  shot = async () => '/page.jpg'; // a bare path, as the iPhone gives it
  put('s2', 'feed', node(80, 10));
  const id = await openDoor({ key: 's1', screen: 'feed', r: 8, node: () => node(10, 10) });
  expect(doorOf(id)?.behind).toEqual({ drawn: 'file:///page.jpg' } as never);
  undo.forEach((u) => u()); // off the page, as it is once the story covers it
  undo = [];
  expect(await findSpot(id, ['s2'])).toMatchObject({ x: 80 });
  closeDoor(id);
  expect(thrown).toEqual(['/page.jpg']);
  expect(doorOf(id)).toBeUndefined();
});

test('a picture that does not come does not keep anybody waiting', async () => {
  os = 'ios';
  shot = () => new Promise(() => {});
  const before = Date.now();
  const id = await openDoor({ key: 's1', screen: 'feed', r: 8, node: () => node(10, 10) });
  expect(Date.now() - before).toBeLessThan(500);
  expect(id).toBeUndefined(); // opened the plain way
});

test('one that comes too late is not left behind on the disk', async () => {
  os = 'ios';
  let give: (uri: string) => void = () => {};
  shot = () => new Promise((done) => { give = done; });
  await openDoor({ key: 's1', screen: 'feed', r: 8, node: () => node(10, 10) });
  give('/late.jpg');
  await new Promise((done) => setTimeout(done, 5));
  expect(thrown).toEqual(['/late.jpg']);
});

test('Android sees the page itself, and takes no picture', async () => {
  let taken = 0;
  shot = async () => { taken++; return 'file:///x.jpg'; };
  await openDoor({ key: 's1', screen: 'feed', r: 8, node: () => node(10, 10) });
  expect(taken).toBe(0);
});

test('a page that cannot be measured still opens', async () => {
  const id = await openDoor({ key: 's1', screen: 'feed', r: 8, node: () => null });
  expect(doorOf(id)?.from).toBeNull();
});

test('a browser opens it as it always did', async () => {
  os = 'web';
  expect(await openDoor({ key: 's1', screen: 'feed', r: 8, node: () => node(10, 10) })).toBeUndefined();
});

test('a picture of the page that cannot be read is not left behind on the phone', async () => {
  os = 'ios';
  shot = async () => '/page.jpg';
  reads = false;
  expect(await openDoor({ key: 's1', screen: 'feed', r: 8, node: () => node(10, 10) })).toBeUndefined();
  expect(thrown).toEqual(['/page.jpg']);
});
