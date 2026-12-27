import { beforeEach, expect, mock, test } from 'bun:test';

/** What the phone asked for, in order, and the server's side of it. */
let asked: string[] = [];
let link: 'up' | 'down' = 'up';
let open: Map<string, number>;
let next = 0;
/** Lets a test answer one request itself; undefined leaves it to the server. */
let answer: (what: string) => { status: number; body?: object } | 'dropped' | undefined;

const SIZE = 20;
const BLOCK = 8;

class ApiError extends Error {
  constructor(public status: number) {
    super(`http_${status}`);
  }
}

function serve(method: string, path: string, body?: Uint8Array): { status: number; body?: object } {
  const what = `${method} ${path.replace('/api/media/uploads', '') || '/'}`;
  asked.push(what);
  if (link === 'down') throw new TypeError('Network request failed');
  const own = answer(what);
  if (own === 'dropped') throw new TypeError('Network request failed');
  if (own) return own;
  if (method === 'POST' && path.endsWith('/uploads')) {
    const id = `u${++next}`;
    open.set(id, 0);
    return { status: 201, body: { id, offset: 0, size_bytes: SIZE, chunk_bytes: BLOCK } };
  }
  const id = path.split('/uploads/')[1].split(/[/?]/)[0];
  if (!open.has(id)) return { status: 404 };
  if (method === 'DELETE') {
    open.delete(id);
    return { status: 204 };
  }
  if (method === 'PUT') open.set(id, open.get(id)! + body!.length);
  if (path.endsWith('/complete')) {
    open.delete(id);
    return { status: 201, body: { id: `media-${id}` } };
  }
  return { status: 200, body: { offset: open.get(id) } };
}
const call = (method: string) => async (path: string) => {
  await Promise.resolve();
  const res = serve(method, path);
  if (res.status >= 400) throw new ApiError(res.status);
  return res.body;
};
mock.module('@/data/api/client', () => ({
  ApiError,
  api: {
    post: call('POST'),
    get: call('GET'),
    del: call('DELETE'),
    raw: async (path: string, opts: { method: string; body: Uint8Array }) => {
      const res = serve(opts.method, path, opts.body);
      return { status: res.status, json: async () => res.body ?? null };
    },
  },
}));
mock.module('expo-file-system', () => ({
  File: class {
    size = SIZE;
    open = () => ({ offset: 0, readBytes: (n: number) => new Uint8Array(n), close: () => {} });
  },
}));
// The waits between tries are not what is tested.
const later = globalThis.setTimeout;
globalThis.setTimeout = ((fn: () => void) => later(fn, 0)) as unknown as typeof setTimeout;

const { uploadResumable } = await import('@/data/resumable-upload');
const send = () => uploadResumable({ uri: 'file:///a.mp4', name: 'a.mp4', type: 'video/mp4' }, SIZE);
const settle = () => new Promise((r) => later(r, 5));

beforeEach(async () => {
  asked = [];
  link = 'up';
  open = new Map();
  answer = () => undefined;
});

test('a file goes in blocks and leaves nothing open', async () => {
  expect(await send()).toEqual({ id: `media-u${next}` } as never);
  expect(asked.filter((a) => a.startsWith('PUT'))).toHaveLength(3);
  expect(open.size).toBe(0);
});

test('an upload that is refused at the end is taken away, so it does not count against the next', async () => {
  answer = (what) => (what.endsWith('/complete') ? { status: 400 } : undefined);
  await expect(send()).rejects.toThrow();
  await settle();
  expect(open.size).toBe(0);
});

test('one that broke with the link is taken away once the link is back', async () => {
  answer = (what) => {
    if (what.startsWith('PUT')) link = 'down';
    return undefined;
  };
  await expect(send()).rejects.toThrow('upload_failed');
  await settle();
  expect(open.size).toBe(1);
  const left = [...open.keys()][0];

  link = 'up';
  answer = () => undefined;
  asked = [];
  await send();
  expect(asked[0]).toBe(`DELETE /${left}`);
  expect(open.size).toBe(0);
});

test('a finished file is not sent again because the answer took a while', async () => {
  let tries = 0;
  answer = (what) => (what.endsWith('/complete') && ++tries < 3 ? { status: 502 } : undefined);
  expect(await send()).toBeTruthy();
  expect(asked.filter((a) => a.startsWith('PUT'))).toHaveLength(3);
});

test('a link that drops often but gets further each time is not given up on', async () => {
  // Each block breaks, and the server keeps two bytes of it.
  answer = (what) => {
    const id = what.match(/^PUT \/(\w+)/)?.[1];
    if (!id) return undefined;
    open.set(id, Math.min(SIZE, open.get(id)! + 2));
    return 'dropped';
  };
  expect(await send()).toBeTruthy();
  expect(asked.filter((a) => a.startsWith('PUT'))).toHaveLength(SIZE / 2);
});

test('a server that says "carry on from here" for ever is given up on', async () => {
  answer = (what) => (what.startsWith('PUT') ? { status: 400, body: { offset: 0 } } : undefined);
  await expect(send()).rejects.toThrow('upload_failed');
});

test('with no room for another, the file goes in one request instead of failing', async () => {
  answer = (what) => (what === 'POST /' ? { status: 429 } : undefined);
  expect(await send()).toBeNull();
});

test('the parts of a long video take turns', async () => {
  let most = 0;
  answer = () => {
    most = Math.max(most, open.size);
    return undefined;
  };
  const all = await Promise.all(Array.from({ length: 7 }, send));
  expect(all.every(Boolean)).toBe(true);
  expect(most).toBe(2);
});
