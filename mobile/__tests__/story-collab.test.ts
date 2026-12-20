import { expect, test } from 'bun:test';

import { collabCardTitle, collabMemberLine, collabMembers, collabNames, groupCollabs } from '@/data/story-collab';
import { storyRequest } from '@/data/story-request';

const s = (id: string, createdAt: string, collabId?: string) => ({ id, createdAt, collabId });

test('the parts of a collaborative story play together, oldest first', () => {
  const feed = [
    s('own', '2026-12-13T12:00:00Z'),
    s('c3', '2026-12-13T11:00:00Z', 'A'),
    s('x', '2026-12-13T10:30:00Z'),
    s('c2', '2026-12-13T10:00:00Z', 'A'),
    s('y', '2026-12-13T09:00:00Z'),
    s('c1', '2026-12-13T08:00:00Z', 'A'),
  ];
  // The group sits where its newest part was.
  expect(groupCollabs(feed).map((x) => x.id)).toEqual(['own', 'c1', 'c2', 'c3', 'x', 'y']);
});

test('two collaborative stories stay apart', () => {
  const feed = [
    s('b2', '2026-12-13T12:00:00Z', 'B'),
    s('a2', '2026-12-13T11:00:00Z', 'A'),
    s('b1', '2026-12-13T10:00:00Z', 'B'),
    s('a1', '2026-12-13T09:00:00Z', 'A'),
  ];
  expect(groupCollabs(feed).map((x) => x.id)).toEqual(['b1', 'b2', 'a1', 'a2']);
});

test('a feed with no collaborative story is returned as it is', () => {
  const feed = [s('1', '2026-12-13T12:00:00Z'), s('2', '2026-12-13T11:00:00Z')];
  expect(groupCollabs(feed)).toBe(feed);
});

test('a part that is still uploading goes last in its group', () => {
  const feed = [s('pending', '', 'A'), s('c1', '2026-12-13T08:00:00Z', 'A')];
  expect(groupCollabs(feed).map((x) => x.id)).toEqual(['c1', 'pending']);
});

test('the roster names the owner first and counts the rest', () => {
  const contributors = ['ana', 'rui', 'eva', 'tom', 'ze'].map((u, i) => ({
    user_id: u,
    username: u,
    display_name: i === 0 ? 'Ana' : undefined,
    is_owner: i === 0,
    stories: 1,
  }));
  const collab = { contributors } as never;
  expect(collabNames({ collab })).toEqual({ shown: ['Ana', 'rui', 'eva'], more: 2 });
  expect(collabNames({})).toEqual({ shown: [], more: 0 });
});

test('someone still deciding on an invite is not named on the story', () => {
  const contributors = [
    { user_id: 'ana', username: 'ana', display_name: 'Ana', is_owner: true, stories: 1 },
    { user_id: 'rui', username: 'rui', is_owner: false, stories: 0, pending: true },
    { user_id: 'eva', username: 'eva', is_owner: false, stories: 2 },
  ];
  expect(collabMembers(contributors).map((c) => c.user_id)).toEqual(['ana', 'eva']);
  expect(collabNames({ collab: { contributors } as never })).toEqual({ shown: ['Ana', 'eva'], more: 0 });
  expect(collabMembers(undefined)).toEqual([]);
});

test('a story added to a collaborative one sends only what the server accepts', () => {
    const input = {
    kind: 'text' as const,
    caption: 'olá',
    visibility: 'custom' as const,
    onlyShareWith: ['u1'],
    hideFrom: ['u2'],
    isAnonymous: true,
    momentVisibility: 'public' as const,
    ttlHours: 48,
  };
  const req = storyRequest({ ...input, collabId: 'c1' });
  expect(req.collab_id).toBe('c1');
  for (const k of ['visibility', 'is_anonymous', 'moment_visibility', 'only_share_with', 'hide_from', 'ttl_hours'] as const) {
    expect(req[k]).toBeUndefined();
  }
  const own = storyRequest(input);
  expect(own.collab_id).toBeUndefined();
  expect(own.only_share_with).toEqual(['u1']);
});

test('music goes with a story whether or not it is added to a collaborative one', () => {
  const input = {
    kind: 'text' as const,
    caption: 'olá',
    visibility: 'contacts' as const,
    music: { uri: 'file:///faixa.mp3', name: 'faixa.mp3', mimeType: 'audio/mpeg', title: 'Faixa', startMs: 1500 },
  };
  for (const collabId of ['c1', undefined]) {
    const req = storyRequest({ ...input, collabId }, undefined, '/api/media/m1/file');
    expect(req.music_url).toBe('/api/media/m1/file');
    expect(req.music_title).toBe('Faixa');
    expect(req.music_start_ms).toBe(1500);
  }
  // No upload, no track: the title is not sent on its own.
  expect(storyRequest(input).music_title).toBeUndefined();
});

const person = (username: string, extra: { is_owner?: boolean; pending?: boolean } = {}) => ({
  username,
  is_owner: false,
  ...extra,
});

test('an untitled collab is named after its owner, not the page (#653)', () => {
  const contributors = [person('ana', { is_owner: true }), person('rui')];
  expect(collabCardTitle({ title: ' Praia ', is_owner: false, contributors })).toEqual({ kind: 'named', title: 'Praia' });
  expect(collabCardTitle({ title: '', is_owner: true, contributors })).toEqual({ kind: 'mine' });
  expect(collabCardTitle({ title: '', is_owner: false, contributors })).toEqual({ kind: 'owner', name: 'ana' });
});

test('while only the owner has accepted, the line says who it waits for (#653)', () => {
  const waiting = [person('ana', { is_owner: true }), person('rui', { pending: true })];
  expect(collabMemberLine(waiting)).toEqual({ kind: 'waiting', names: ['rui'], more: 0 });
  const joined = [person('ana', { is_owner: true }), person('rui'), person('eva', { pending: true })];
  expect(collabMemberLine(joined)).toEqual({ kind: 'with', names: ['ana', 'rui'], more: 0 });
  expect(collabMemberLine([person('ana', { is_owner: true })])).toEqual({ kind: 'with', names: ['ana'], more: 0 });
});
