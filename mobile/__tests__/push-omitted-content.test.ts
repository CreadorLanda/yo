import { expect, test } from 'bun:test';

import { fetchOmittedContent } from '@/data/push-omitted';

/**
 * A push too big for the 4 KB limit arrives without its ciphertext, marked
 * `content_omitted` (#480). The device fetches that one message by id.
 */

function lister() {
  const calls: { chatId: string; limit: number; before?: number }[] = [];
  const list = async (chatId: string, limit: number, before?: number) => {
    calls.push({ chatId, limit, before });
    return [{ id: 1210, content: 'soc1g.sealed' }];
  };
  return { calls, list };
}

test('fetches exactly the pushed message, by id', async () => {
  const { calls, list } = lister();
  expect(await fetchOmittedContent('chat-1', 1210, list)).toBe('soc1g.sealed');
  expect(calls).toEqual([{ chatId: 'chat-1', limit: 1, before: 1211 }]);
});

test('a bad id fetches nothing, and a missing message gives null', async () => {
  const { calls, list } = lister();
  expect(await fetchOmittedContent('chat-1', Number('x'), list)).toBeNull();
  expect(calls.length).toBe(0);
  expect(await fetchOmittedContent('chat-1', 9999, list)).toBeNull();
});
