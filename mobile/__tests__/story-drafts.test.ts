import { expect, test } from 'bun:test';

import {
  addDraft,
  draftMediaUris,
  MAX_STORY_DRAFTS,
  parseDrafts,
  removeDraft,
  type StoryDraft,
} from '@/data/story-drafts-model';

const draft = (id: string, savedAt: number, localMediaUri?: string): StoryDraft => ({
  id,
  savedAt,
  input: { kind: 'image', caption: '', localMediaUri },
});

test('a saved story goes first and a re-save replaces it', () => {
  let list = addDraft([], draft('a', 1));
  list = addDraft(list, draft('b', 2));
  expect(list.map((d) => d.id)).toEqual(['b', 'a']);
  list = addDraft(list, draft('a', 3));
  expect(list.map((d) => d.id)).toEqual(['a', 'b']);
});

test('the oldest are dropped past the cap, never the newest', () => {
  let list: StoryDraft[] = [];
  for (let i = 0; i < MAX_STORY_DRAFTS + 5; i++) list = addDraft(list, draft(`d${i}`, i));
  expect(list).toHaveLength(MAX_STORY_DRAFTS);
  expect(list[0].id).toBe(`d${MAX_STORY_DRAFTS + 4}`);
  expect(list.some((d) => d.id === 'd0')).toBe(false);
});

test('removing and listing media', () => {
  const list = [draft('a', 2, 'file:///x/a.jpg'), draft('b', 1)];
  expect(draftMediaUris(list)).toEqual(['file:///x/a.jpg']);
  expect(removeDraft(list, 'a').map((d) => d.id)).toEqual(['b']);
});

test('what was written round-trips and garbage is dropped', () => {
  const list = [draft('a', 2, 'file:///x/a.jpg'), draft('b', 1)];
  expect(parseDrafts(JSON.parse(JSON.stringify(list)))).toEqual(list);
  expect(parseDrafts(null)).toEqual([]);
  expect(parseDrafts({})).toEqual([]);
  expect(
    parseDrafts([null, 3, { id: 'x' }, { id: 'y', savedAt: 1, input: { kind: 'nope', caption: '' } }, list[0]]),
  ).toEqual([list[0]]);
});

const files = {
  store: await Bun.file('data/story-drafts.ts').text(),
  storyStore: await Bun.file('data/story-store.ts').text(),
  composer: await Bun.file('components/camera/story-composer.tsx').text(),
  share: await Bun.file('components/camera/story-share-step.tsx').text(),
  profile: await Bun.file('app/profile.tsx').text(),
  saved: await Bun.file('components/profile/saved-stories.tsx').text(),
  reset: await Bun.file('data/reset.ts').text(),
};

test('drafts live on the device and nothing is sent when saving', () => {
  expect(files.store).toContain("from 'expo-file-system'");
  expect(files.store).not.toContain('createStory');
  expect(files.store).not.toContain('uploadMedia');
  // Saving goes through the composer's save path, not the publish queue.
  const save = files.composer.slice(files.composer.indexOf('const saveForLater'));
  expect(save.slice(0, save.indexOf('const solidBg'))).not.toContain('queueStoryPublish');
});

test('a draft leaves the list only after the server confirmed the post', () => {
  expect(files.store).toContain('onPublished: () => discardStoryDraft(id)');
  // The hook runs after createStory resolves and never in the catch branch.
  const run = files.storyStore.slice(files.storyStore.indexOf('async function runPublish'));
  const created = run.indexOf('await createStory');
  const hook = run.indexOf('publishedHooks.get(localId)');
  const caught = run.indexOf('} catch (e)');
  expect(created).toBeGreaterThan(-1);
  expect(hook).toBeGreaterThan(created);
  expect(hook).toBeLessThan(caught);
});

test('saved stories are wired to the composer, the profile and sign-out', () => {
  expect(files.share).toContain('onSaveDraft');
  expect(files.composer).toContain('onSaveDraft={saveForLater}');
  expect(files.profile).toContain('<SavedStories />');
  expect(files.profile.indexOf('<SavedStories />')).toBeGreaterThan(files.profile.indexOf('shareProfile}'));
  expect(files.saved).toContain('postStoryDraft');
  expect(files.reset).toContain('resetStoryDrafts');
});
