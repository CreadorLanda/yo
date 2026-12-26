import * as VideoThumbnails from 'expo-video-thumbnails';
import { useEffect, useState } from 'react';

import { NO_FILTER, type Look } from '@/data/lens/look';
import { drawn, openPhoto } from '@/data/lens/painter';
import { ready } from '@/data/lens/wardrobe';

/** What the row of filters draws, twice over for a sharp screen. */
export const TILE = { width: 60, height: 80 } as const;
const DRAWN = { width: TILE.width * 2, height: TILE.height * 2 };

/**
 * A small picture of one photo with each filter on it, by the id of the filter.
 * They come one by one, the nearest to the one that is on first, with a pause
 * between them for whatever the finger is doing.
 */
export function useTiles(still: string | null, looks: readonly Look[], near: string): Readonly<Record<string, string>> {
  const [tiles, setTiles] = useState<{ of: string; by: Record<string, string> }>({ of: '', by: {} });
  const names = looks.map((l) => `${l.id}@${l.version}`).join();
  useEffect(() => {
    if (!still) return;
    let on = true;
    void (async () => {
      const photo = await openPhoto(still, 640).catch(() => null);
      if (!photo) return;
      try {
        const at = Math.max(0, looks.findIndex((l) => l.id === near));
        const order = looks.map((l, i) => ({ l, far: Math.abs(i - at) })).sort((a, b) => a.far - b.far);
        const by: Record<string, string> = {};
        if (on) by[NO_FILTER] = await drawn(photo, null, { controls: [], seed: 0 }, DRAWN);
        for (const { l } of order) {
          if (!on) return;
          try {
            by[l.id] = await drawn(photo, await ready(l.id), { controls: [], seed: 0.4 }, DRAWN);
          } catch {
            // One that does not draw has no picture, and says why when it is touched.
          }
          if (on) setTiles({ of: still, by: { ...by } });
          await new Promise((r) => setTimeout(r, 0));
        }
      } finally {
        photo.drop();
      }
    })();
    return () => {
      on = false;
    };
    // `near` is only where it begins.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still, names]);
  // The old pictures stay until the new ones come: another still is of the same place, a moment later.
  return tiles.by;
}

/** What a filter would go on, as a still: the photo, or the first moment of a video. Null until it is there. */
export function useFirstPicture(uri: string | null, kind: 'image' | 'video'): string | null {
  const [frame, setFrame] = useState<{ of: string; uri: string } | null>(null);
  useEffect(() => {
    if (!uri || kind === 'image') return;
    let on = true;
    VideoThumbnails.getThumbnailAsync(uri, { time: 100 }).then(
      (it) => on && setFrame({ of: uri, uri: it.uri }),
      () => {},
    );
    return () => {
      on = false;
    };
  }, [uri, kind]);
  if (kind === 'image') return uri;
  return frame?.of === uri ? frame.uri : null;
}
