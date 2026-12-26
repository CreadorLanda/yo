import { readWear } from '@/data/lens/look';
import type { StoryPublishInput } from './story-store';

/**
 * Stories saved on the device to be posted later.
 *
 * Pure data rules, no storage: [story-drafts] owns the file and the media.
 * A draft is exactly what would have been published, so posting one is the
 * ordinary publish path with nothing re-derived.
 */

/** Plenty for a person; keeps the file small and the grid on the profile short. */
export const MAX_STORY_DRAFTS = 50;

export type StoryDraft = {
  id: string;
  /** ms since epoch; newest first in the list. */
  savedAt: number;
  /** Extension of the media, to give the decrypted copy a name the player accepts. */
  mediaExt?: string;
  /** The same, for the track played under the story. */
  musicExt?: string;
  /** The same, for each file of a story the server puts together. */
  partExts?: string[];
  input: StoryPublishInput;
};

const KINDS = ['image', 'video', 'text', 'audio', 'poll', 'question'];

/** Newest first, capped. The oldest are dropped, never the one just saved. */
export function addDraft(list: StoryDraft[], draft: StoryDraft): StoryDraft[] {
  return [draft, ...list.filter((d) => d.id !== draft.id)]
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, MAX_STORY_DRAFTS);
}

export function removeDraft(list: StoryDraft[], id: string): StoryDraft[] {
  return list.filter((d) => d.id !== id);
}

/** Media files a list refers to, so the ones nothing points at can be deleted. */
export function draftMediaUris(list: StoryDraft[]): string[] {
  return list.flatMap((d) => [d.input.localMediaUri, d.input.music?.uri, d.input.shareOut?.overlayUri, ...(d.input.render?.sources ?? []).map((s) => s.uri)].filter(
      (u): u is string => !!u,
    ),
  );
}

/** Read what was written to disk. Anything malformed is dropped, never thrown. */
export function parseDrafts(raw: unknown): StoryDraft[] {
  if (!Array.isArray(raw)) return [];
  const out: StoryDraft[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const d = item as Record<string, unknown>;
    const input = d.input as Record<string, unknown> | undefined;
    if (typeof d.id !== 'string' || !d.id) continue;
    if (typeof d.savedAt !== 'number' || !Number.isFinite(d.savedAt)) continue;
    if (!input || typeof input !== 'object') continue;
    if (typeof input.kind !== 'string' || !KINDS.includes(input.kind)) continue;
    if (typeof input.caption !== 'string') continue;
    out.push({
      id: d.id,
      savedAt: d.savedAt,
      mediaExt: typeof d.mediaExt === 'string' ? d.mediaExt : undefined,
      musicExt: typeof d.musicExt === 'string' ? d.musicExt : undefined,
      partExts: Array.isArray(d.partExts) ? d.partExts.map(String) : undefined,
      input: { ...(input as unknown as StoryPublishInput), ...(input.film ? { film: readFilm(input.film) } : {}) },
    });
  }
  return out.sort((a, b) => b.savedAt - a.savedAt).slice(0, MAX_STORY_DRAFTS);
}

/** The filter that a video saved for later goes out with. */
function readFilm(raw: unknown): StoryPublishInput['film'] {
  const wear = readWear((raw as { wear?: unknown }).wear);
  return wear ? { wear } : undefined;
}

export function newDraftId(now = Date.now()): string {
  return `draft_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
