import { expect, test } from 'bun:test';

import {
  MAX_ATTEMPTS,
  dueForUpload,
  enqueue,
  isRetryable,
  parsePending,
  pendingSummary,
  recordFailure,
  remove,
  resetAttempts,
  type PendingSticker,
} from '@/data/sticker-outbox-model';

const item = (id: string, createdAt = 1): Omit<PendingSticker, 'attempts'> => ({
  id,
  fileUri: `file:///docs/${id}.webp`,
  mime: 'image/webp',
  createdAt,
});

test('no answer from the server is worth retrying, and so are timeouts, rate limits and 5xx (#276)', () => {
  expect(isRetryable(undefined)).toBe(true);
  expect(isRetryable(null)).toBe(true);
  expect(isRetryable({})).toBe(true);
  for (const status of [408, 425, 429, 500, 502, 503]) expect(isRetryable({ status })).toBe(true);
});

test('the server refusing the file or the request is not retried', () => {
  for (const status of [400, 401, 403, 404, 413, 422]) expect(isRetryable({ status })).toBe(false);
});

test('a sticker is queued once, oldest first, and removed when it goes up', () => {
  let list = enqueue([], item('b', 20));
  list = enqueue(list, item('a', 10));
  list = enqueue(list, item('a', 99)); // same id again changes nothing
  expect(list).toHaveLength(2);
  expect(dueForUpload(list).map((p) => p.id)).toEqual(['a', 'b']);
  expect(remove(list, 'a').map((p) => p.id)).toEqual(['b']);
});

test('a transient failure counts an attempt, and after the limit it is left alone', () => {
  let list = enqueue([], item('a'));
  for (let i = 0; i < MAX_ATTEMPTS; i += 1) list = recordFailure(list, 'a', { status: 503 });
  expect(list[0].attempts).toBe(MAX_ATTEMPTS);
  expect(dueForUpload(list)).toEqual([]);
  expect(pendingSummary(list)).toEqual({ waiting: 0, stuck: 1, rejected: 0 });
});

test('a refusal for good is rejected at once and never tried again', () => {
  const list = recordFailure(enqueue([], item('a')), 'a', { status: 422 });
  expect(list[0].rejected).toBe(true);
  expect(list[0].attempts).toBe(0);
  expect(dueForUpload(list)).toEqual([]);
  expect(pendingSummary(list)).toEqual({ waiting: 0, stuck: 0, rejected: 1 });
});

test('trying again gives the stuck ones a fresh run but not the refused ones', () => {
  let list = enqueue(enqueue([], item('stuck')), item('refused', 2));
  for (let i = 0; i < MAX_ATTEMPTS; i += 1) list = recordFailure(list, 'stuck', undefined);
  list = recordFailure(list, 'refused', { status: 400 });
  const again = resetAttempts(list);
  expect(dueForUpload(again).map((p) => p.id)).toEqual(['stuck']);
});

test('a failure for an id that is not there changes nothing', () => {
  const list = enqueue([], item('a'));
  expect(recordFailure(list, 'ghost', undefined)).toEqual(list);
});

test('the saved list is read back, and anything damaged is dropped, not trusted', () => {
  const list = enqueue([], item('a'));
  expect(parsePending(JSON.stringify(list))).toEqual(list);
  expect(parsePending(null)).toEqual([]);
  expect(parsePending('not json')).toEqual([]);
  expect(parsePending('{"a":1}')).toEqual([]);
  expect(parsePending(JSON.stringify([null, 3, { id: 1 }, { id: 'x', fileUri: 'f' }, list[0]]))).toEqual(list);
  expect(parsePending(JSON.stringify([{ ...list[0], attempts: -4, rejected: 'yes' }]))[0]).toEqual({ ...list[0], attempts: 0 });
});

import { queueFileName } from '@/data/sticker-outbox-model';

test('each account has its own queue file, so one never uploads for another (#276)', () => {
  expect(queueFileName('u-123')).toBe('queue-u-123.json');
  expect(queueFileName('u-123')).not.toBe(queueFileName('u-124'));
  expect(queueFileName(null)).toBeNull();
  expect(queueFileName('')).toBeNull();
});

test('an account id cannot climb out of the folder or smuggle a path', () => {
  const name = queueFileName('../../etc/passwd')!;
  expect(name).not.toContain('/');
  expect(name).not.toContain('..'.concat('/'));
  expect(name).toBe('queue-______etc_passwd.json');
});
