import { useSyncExternalStore } from 'react';
import { Directory, File, Paths } from 'expo-file-system';

import type { StoryPublishInput } from '@/data/story-store';

export type SavedStoryDraft = {
  id: string;
  ownerId: string;
  createdAt: string;
  input: StoryPublishInput;
};

const MANIFEST = new File(Paths.document, 'story-drafts.json');
const ASSET_DIR = new Directory(Paths.document, 'story-drafts');
let snapshot: SavedStoryDraft[] = [];
const listeners = new Set<() => void>();
let loadVersion = 0;
let mutationTail: Promise<void> = Promise.resolve();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function readAll(): Promise<SavedStoryDraft[]> {
  try {
    if (!MANIFEST.exists) return [];
    const parsed: unknown = JSON.parse(await MANIFEST.text());
    return Array.isArray(parsed) ? parsed as SavedStoryDraft[] : [];
  } catch (error) {
    throw new Error('story_drafts_read_failed', { cause: error });
  }
}

async function writeAll(drafts: SavedStoryDraft[]): Promise<void> {
  await MANIFEST.write(JSON.stringify(drafts));
}

function serializeMutation<T>(operation: () => Promise<T>): Promise<T> {
  const result = mutationTail.then(operation, operation);
  mutationTail = result.then(() => undefined, () => undefined);
  return result;
}

export function useSavedStoryDrafts(ownerId: string): SavedStoryDraft[] {
  const all = useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
  return all.filter((draft) => draft.ownerId === ownerId);
}

export async function loadSavedStoryDrafts(ownerId: string): Promise<void> {
  if (!ownerId) return;
  const version = ++loadVersion;
  const all = await readAll();
  if (version !== loadVersion) return;
  snapshot = all.filter((draft) => draft.ownerId === ownerId);
  emit();
}

export async function saveStoryDraft(ownerId: string, input: StoryPublishInput): Promise<SavedStoryDraft> {
  if (!ownerId) throw new Error('story_draft_missing_owner');
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  let savedInput = { ...input };
  let copiedUri: string | undefined;
  if (input.localMediaUri) {
    if (!ASSET_DIR.exists) ASSET_DIR.create({ intermediates: true });
    const ext = input.localMediaUri.split('?')[0].match(/\.[a-z0-9]{2,5}$/i)?.[0] ?? '.bin';
    const file = new File(ASSET_DIR, `${id}${ext}`);
    new File(input.localMediaUri).copy(file);
    copiedUri = file.uri;
    savedInput = { ...input, localMediaUri: copiedUri };
  }
  const draft: SavedStoryDraft = { id, ownerId, createdAt: new Date().toISOString(), input: savedInput };
  try {
    return await serializeMutation(async () => {
    const all = await readAll();
    loadVersion++;
    await writeAll([...all, draft]);
    loadVersion++;
    snapshot = [...snapshot.filter((item) => item.ownerId !== ownerId), ...all.filter((item) => item.ownerId === ownerId), draft];
    emit();
    return draft;
    });
  } catch (error) {
    if (copiedUri) {
      const file = new File(copiedUri);
      if (file.exists) file.delete();
    }
    throw error;
  }
}

export async function removeStoryDraft(ownerId: string, id: string): Promise<void> {
  await serializeMutation(async () => {
    const all = await readAll();
    const target = all.find((draft) => draft.id === id && draft.ownerId === ownerId);
    if (!target) return;
    loadVersion++;
    await writeAll(all.filter((draft) => draft !== target));
    loadVersion++;
    snapshot = snapshot.filter((draft) => draft.id !== id);
    emit();
    const uri = target.input.localMediaUri;
    if (uri?.startsWith(ASSET_DIR.uri)) {
      const file = new File(uri);
      if (file.exists) file.delete();
    }
  });
}

export async function getStoryDraft(ownerId: string, id: string): Promise<SavedStoryDraft | undefined> {
  return (await readAll()).find((draft) => draft.ownerId === ownerId && draft.id === id);
}

export function resetStoryDrafts(): void {
  loadVersion++;
  snapshot = [];
  emit();
}
