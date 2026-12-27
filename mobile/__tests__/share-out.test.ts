import { beforeEach, expect, mock, test } from 'bun:test';

/** Handing what was published here over to the other apps (#337). */

type Req = { id: string; apps: string[]; kind: string; caption?: string; media_ids: string[]; overlay_id?: string };
class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}
let asked: Req[] = [];
let answers: ((req: Req) => { app: string; status: string; reason?: string }[])[] = [];
let toasts: [string, string][] = [];
let uploads: { uri: string; mimeType: string }[] = [];
let ids = 0;

mock.module('expo-crypto', () => ({ randomUUID: () => `id-${++ids}` }));
mock.module('@/data/api/client', () => ({ ApiError }));
mock.module('@/data/api/media', () => ({
  uploadMedia: async (o: { uri: string; mimeType: string }) => {
    uploads.push(o);
    return { id: 'overlay' };
  },
}));
mock.module('@/data/api/integrations', () => ({
  createShare: async (req: Req) => {
    asked.push(req);
    return { shares: answers.shift()!(req) };
  },
}));
mock.module('@/data/toast-store', () => ({ showToast: (text: string, kind: string) => toasts.push([kind, text]) }));
mock.module('@/i18n', () => ({ t: (k: string, o?: object) => (o ? `${k} ${Object.values(o).join()}` : k) }));

const { shareOut } = await import('@/data/share-out');
const queued = (req: Req) => req.apps.map((app) => ({ app, status: 'queued' }));
const boom = (e: unknown) => () => {
  throw e;
};

beforeEach(() => {
  asked = [];
  answers = [];
  toasts = [];
  uploads = [];
});

test('the words of a story go as a picture of their own', async () => {
  answers = [queued];
  await shareOut({ apps: ['instagram', 'facebook'], overlayUri: 'file:///words.png' }, { kind: 'story', mediaIds: ['m1'] });
  expect(uploads).toEqual([expect.objectContaining({ uri: 'file:///words.png', mimeType: 'image/png' })]);
  expect(asked[0]).toMatchObject({ apps: ['instagram', 'facebook'], kind: 'story', media_ids: ['m1'], overlay_id: 'overlay' });
  expect(toasts).toEqual([['success', 'connections.share_going Instagramconnections.names_andFacebook']]);
});

test('nothing is asked when it goes nowhere', async () => {
  await shareOut({ apps: [] }, { kind: 'post', caption: 'olá', mediaIds: [] });
  expect([asked, uploads, toasts]).toEqual([[], [], []]);
});

test('a lost answer is asked for again with the same id, a refusal is not', async () => {
  answers = [boom(new Error('offline')), queued];
  await shareOut({ apps: ['instagram'] }, { kind: 'post', caption: 'olá', mediaIds: ['m1'] });
  expect(asked.map((r) => r.id)).toEqual([asked[0].id, asked[0].id]);
  expect(toasts[0][0]).toBe('success');

  asked = [];
  toasts = [];
  answers = [boom(new ApiError(429, 'too_many_shares'))];
  await shareOut({ apps: ['instagram'] }, { kind: 'post', caption: 'olá', mediaIds: ['m1'] });
  expect(asked).toHaveLength(1);
  // It is still published here, and that is what it says.
  expect(toasts).toEqual([['error', 'connections.share_failed Instagram']]);
});

test('what an app cannot take is told by name', async () => {
  answers = [() => [{ app: 'instagram', status: 'queued' }, { app: 'facebook', status: 'failed', reason: 'needs_page' }]];
  await shareOut({ apps: ['instagram', 'facebook'] }, { kind: 'post', caption: 'olá', mediaIds: ['m1'] });
  expect(toasts).toEqual([['error', 'Facebook: connections.reason_needs_page']]);
});

test('a long text is cut where the apps cut it, never inside an emoji', async () => {
  answers = [queued];
  await shareOut({ apps: ['facebook'] }, { kind: 'post', caption: '🙂'.repeat(2300), mediaIds: [] });
  expect(asked[0].caption).toBe('🙂'.repeat(2200));
});
