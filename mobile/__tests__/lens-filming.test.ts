import { expect, test } from 'bun:test';

import { filmWith, once, WHOLE_MS, type Filming } from '../data/lens/filming';
import type { Ended, Filmed, Lens } from '../modules/zwo-lens';

const lens = { key: 'a' } as Lens;
const film: Filmed = { uri: 'file:///a.mp4', durationMs: 3000, width: 720, height: 1280, silent: false };

/** The module, as far as filming goes. `ends` is what it says of a video that ends by itself. */
function phone({ start = async () => {}, stop = async () => film }: { start?: () => Promise<void>; stop?: () => Promise<Filmed> } = {}) {
  let ends: (why: Ended, film: Filmed | null) => void = () => {};
  let hearing = 0;
  return {
    engine: {
      startRecording: start,
      stopRecording: stop,
      onEnded: (_: Lens, heard: typeof ends) => {
        ends = heard;
        hearing++;
        return { remove: () => void hearing-- };
      },
    },
    ends: (why: Ended, it: Filmed | null) => ends(why, it),
    listening: () => hearing,
  };
}
function told() {
  const said: string[] = [];
  const it: Filming = { done: (clip) => said.push(`done ${clip.uri} ${clip.worn} ${clip.full ?? false}`), lost: (why) => said.push(`lost ${why}`) };
  return { said, it };
}
const how = { bitRate: 1, sound: true };

test('somebody stops it, and has the video once', async () => {
  const { engine, ends, listening } = phone();
  const { said, it } = told();
  const going = await filmWith({ engine, lens }, how, it);
  await going!.end();
  ends('left', film);
  await going!.end();
  expect(said).toEqual(['done file:///a.mp4 true false']);
  expect(listening()).toBe(0);
});

test('it ends by itself, and what there is of it is handed over, or it is said that there is nothing', async () => {
  for (const [why, what, expected] of [['left', film, 'done file:///a.mp4 true false'], ['full', film, 'done file:///a.mp4 true true'], ['failed', null, 'lost failed'], ['full', null, 'lost full']] as const) {
    const { engine, ends, listening } = phone();
    const { said, it } = told();
    const going = await filmWith({ engine, lens }, how, it);
    ends(why, what);
    await going!.end();
    expect(said).toEqual([expected]);
    expect(listening()).toBe(0);
  }
});

test('whoever stops it while it ends by itself waits for the file, and is not told that it is lost', async () => {
  const { engine, ends } = phone({ stop: async () => Promise.reject(new Error('nothing is seen through this lens')) });
  const { said, it } = told();
  const going = await filmWith({ engine, lens }, how, it);
  await going!.end();
  expect(said).toEqual([]);
  ends('left', film);
  expect(said).toEqual(['done file:///a.mp4 true false']);
});

test('and when nothing ever comes, that is said too', async () => {
  const was = globalThis.setTimeout;
  const waits: [() => void, number][] = [];
  globalThis.setTimeout = ((f: () => void, ms: number) => waits.push([f, ms])) as unknown as typeof setTimeout;
  try {
    const { engine } = phone({ stop: async () => Promise.reject(new Error('the encoder does not answer')) });
    const { said, it } = told();
    await (await filmWith({ engine, lens }, how, it))!.end();
    expect(waits.map(([, ms]) => ms)).toEqual([WHOLE_MS]);
    waits[0][0]();
    expect(said).toEqual(['lost failed']);
  } finally {
    globalThis.setTimeout = was;
  }
});

test('one that never begins is for whoever asked, and nobody goes on listening', async () => {
  const { engine, listening } = phone({ start: async () => Promise.reject(Object.assign(new Error('no'), { code: 'ERR_LENS_FILM' })) });
  const { said, it } = told();
  expect(await filmWith({ engine, lens }, how, it).catch((e: { code: string }) => e.code)).toBe('ERR_LENS_FILM');
  expect([said, listening()]).toEqual([[], 0]);
});

test('of two words, the first', () => {
  const { said, it } = told();
  const { done, lost } = once(it);
  lost('failed');
  done({ uri: 'x', worn: false });
  lost('left');
  expect(said).toEqual(['lost failed']);
});
