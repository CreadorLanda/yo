import { describe, expect, test } from 'bun:test';

import { storyRequest } from '@/data/story-request';

const base = { kind: 'text', caption: 'x', accent: '#000', durationSec: 5 };

describe('comment settings on publish (#601)', () => {
  test('carries the private flag only when it is on', () => {
    expect(storyRequest({ ...base, commentsPrivate: true } as never).comments_private).toBe(true);
    expect(storyRequest({ ...base, commentsPrivate: false } as never).comments_private).toBeUndefined();
    expect(storyRequest(base as never).comments_private).toBeUndefined();
  });
});
