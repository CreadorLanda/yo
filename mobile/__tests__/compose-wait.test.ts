import { expect, test } from 'bun:test';

import type { ComposeJob } from '@/data/api/compose';
import type { MediaObject } from '@/data/api/media';
import { waitForCompose } from '@/data/compose-wait';

const media = { id: 'm1', url: '/api/media/m1/file' } as MediaObject;
const http = (status: number) => Object.assign(new Error('http'), { status });

/** Answers in order; an error is thrown. Time passes only while waiting. */
function server(starts: (ComposeJob | Error)[], states: (ComposeJob | Error)[]) {
  let clock = 0;
  const take = (list: (ComposeJob | Error)[]) => {
    const next = list.length > 1 ? (list.shift() as ComposeJob | Error) : list[0];
    if (next instanceof Error) throw next;
    return next;
  };
  const calls = { start: 0 };
  return {
    calls,
    deps: {
      start: async () => {
        calls.start++;
        return take(starts);
      },
      status: async () => take(states),
      wait: async (ms: number) => {
        clock += ms;
      },
      now: () => clock,
    },
  };
}
const queued: ComposeJob = { id: 'j1', state: 'queued' };

test('waits for the video through a full queue and a dropped connection', async () => {
  const s = server(
    [http(429), http(429), queued],
    [queued, new TypeError('Network request failed'), http(503), { id: 'j1', state: 'working' }, { id: 'j1', state: 'done', media }],
  );
  expect(await waitForCompose(s.deps)).toBe(media);
  expect(s.calls.start).toBe(3);
});

test('asks again once when the server forgot the job', async () => {
  const s = server([queued], [http(404), { id: 'j1', state: 'done', media }]);
  expect(await waitForCompose(s.deps)).toBe(media);
  expect(s.calls.start).toBe(2);
  const twice = server([queued], [http(404)]);
  await expect(waitForCompose(twice.deps)).rejects.toMatchObject({ status: 404 });
  expect(twice.calls.start).toBe(2);
});

test('gives up on what will not get better', async () => {
  await expect(waitForCompose(server([http(400)], [queued]).deps)).rejects.toMatchObject({ status: 400 });
  await expect(waitForCompose(server([queued], [{ id: 'j1', state: 'failed' }]).deps)).rejects.toThrow('compose_failed');
  await expect(waitForCompose(server([queued], [queued]).deps)).rejects.toThrow('compose_timeout');
});
