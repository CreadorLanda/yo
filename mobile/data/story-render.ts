import { ApiError } from '@/data/api/client';
import { composeInfo, composeStatus, startCompose } from '@/data/api/compose';
import { deleteMedia, uploadMedia, type MediaObject } from '@/data/api/media';
import { waitForCompose } from '@/data/compose-wait';
import type { StoryRender } from '@/data/story-layout';
import { prepareVideo } from '@/data/video-upload';

let known: boolean | null = null;

/** Whether the server can make videos. A server without the endpoint cannot. */
export async function canRender(): Promise<boolean> {
  if (known != null) return known;
  try {
    known = (await composeInfo()).available === true;
  } catch (e) {
    // No network is not an answer: ask again next time.
    if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 401) known = false;
    return false;
  }
  return known;
}

export function resetCanRender(): void {
  known = null;
}

/** Upload the files, have them made into one video, and take the files away again. */
export async function renderStory(render: StoryRender): Promise<MediaObject> {
  const { sources, items, ...rest } = render;
  const ids: string[] = [];
  try {
    for (const src of sources) {
      const video = src.kind === 'video';
      const uri = video ? (await prepareVideo(src.uri, { spanMs: src.durationMs ?? rest.duration_ms, wear: src.wear })).uri : src.uri;
      const up = await uploadMedia({
        uri,
        name: video ? undefined : 'part.jpg',
        mimeType: video ? 'video/mp4' : 'image/jpeg',
        durationMs: src.durationMs == null ? undefined : Math.round(src.durationMs),
      });
      ids.push(up.id);
    }
    const req = { ...rest, items: items.map((it, i) => ({ ...it, media_id: ids[i] })) };
    return await waitForCompose({ start: () => startCompose(req), status: composeStatus });
  } finally {
    // They were only ever parts; the server also drops them on its own later.
    for (const id of ids) void deleteMedia(id).catch(() => {});
  }
}
