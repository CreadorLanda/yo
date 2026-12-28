import { ApiError } from '@/data/api/client';
import { composeInfo, composeStatus, startCompose } from '@/data/api/compose';
import { deleteMedia, uploadMedia, type MediaObject } from '@/data/api/media';
import { waitForCompose } from '@/data/compose-wait';
import type { ReelPart } from '@/data/reel-parts';
import type { StoryRender } from '@/data/story-layout';
import { prepareVideo } from '@/data/video-upload';
import { t } from '@/i18n';

type Can = { videos: boolean; effects: boolean; clips: boolean };
let known: Can | null = null;

async function ask(): Promise<Can> {
  const none = { videos: false, effects: false, clips: false };
  if (known) return known;
  try {
    const info = await composeInfo();
    known = { videos: info.available === true, effects: info.available === true && info.effects === true, clips: info.available === true && info.clips === true };
  } catch (e) {
    // No network is not an answer: ask again next time.
    if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 401) known = none;
    return none;
  }
  return known;
}

/** Whether the server can make videos. A server without the endpoint cannot. */
export const canRender = async (): Promise<boolean> => (await ask()).videos;

/**
 * Whether it can also draw an effect of the camera into one. A server from
 * before them would make the video and leave the effect out.
 */
export const canDrawEffects = async (): Promise<boolean> => (await ask()).effects;

/** Whether it can make one video of takes. Without that a reel is filmed in one go. */
export const canJoinClips = async (): Promise<boolean> => (await ask()).clips;

export function resetCanRender(): void {
  known = null;
}

/** Upload the files, have them made into one video, and take the files away again. */
export async function renderStory(render: StoryRender): Promise<MediaObject> {
  const { sources, items, effect, ...rest } = render;
  const ids: string[] = [];
  try {
    for (const src of sources) {
      const video = src.kind === 'video';
      const uri = video ? (await prepareVideo(src.uri, { spanMs: src.durationMs ?? rest.duration_ms, wear: src.wear })).uri : src.uri;
      const up = await uploadMedia({
        uri,
        name: video ? undefined : src.kind === 'sheet' ? 'sheet.png' : 'part.jpg',
        mimeType: video ? 'video/mp4' : src.kind === 'sheet' ? 'image/png' : 'image/jpeg',
        durationMs: src.durationMs == null ? undefined : Math.round(src.durationMs),
      });
      ids.push(up.id);
    }
    const req = {
      ...rest,
      items: items.map((it, i) => ({ ...it, media_id: ids[i] })),
      ...(effect ? { effect: { ...effect, sheets: ids.slice(items.length) } } : {}),
    };
    return await made(req);
  } finally {
    // They were only ever parts; the server also drops them on its own later.
    for (const id of ids) void deleteMedia(id).catch(() => {});
  }
}

async function made(req: Parameters<typeof startCompose>[0]): Promise<MediaObject> {
  try {
    return await waitForCompose({ start: () => startCompose(req), status: composeStatus });
  } catch (e) {
    // What is thrown is shown to the person: a code tells them nothing.
    if (e instanceof Error && /^compose_/.test(e.message)) throw new Error(t('stories.compose_failed'));
    throw e;
  }
}

/** The size of a reel that is put together, the same as one with an effect. */
const REEL = { width: 720, height: 1280 };

/** Upload the parts of a reel, have them made into one video, and take them away again. */
export async function renderReel(parts: readonly ReelPart[]): Promise<MediaObject> {
  const clips: { media_id: string; speed: number }[] = [];
  try {
    for (const part of parts) {
      const { uri } = await prepareVideo(part.uri, { spanMs: part.durationMs, wear: part.wear });
      const up = await uploadMedia({ uri, mimeType: 'video/mp4', durationMs: Math.round(part.durationMs) });
      clips.push({ media_id: up.id, speed: part.speed });
    }
    return await made({ ...REEL, clips });
  } finally {
    for (const { media_id } of clips) void deleteMedia(media_id).catch(() => {});
  }
}
