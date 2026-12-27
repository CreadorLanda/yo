import type { SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

import { isBare, type Wear } from '@/data/lens/look';
import { drawnImage, openPhoto } from '@/data/lens/painter';
import { useMade } from '@/hooks/use-lens';

/** A finger that moves a slider asks for more pictures than can be drawn. */
const WAIT_MS = 60;
/** The one that was replaced may still be on its way to the screen. */
const KEPT_MS = 1000;

/**
 * A photo with its filter on, as a picture that Skia holds, for whoever draws it
 * in a way of its own: blurred, or behind something. `most`: of its longer side.
 */
export function useWornImage(uri: string | null, wear: Wear, most: number): SkImage | null {
  const made = useMade(wear);
  const bare = isBare(wear);
  const [now, setNow] = useState<{ of: string; image: SkImage } | null>(null);
  useEffect(() => {
    if (!uri || (!bare && !made)) return;
    let on = true;
    const timer = setTimeout(() => {
      void (async () => {
        const photo = await openPhoto(uri, most);
        if (!photo) return;
        try {
          const image = await drawnImage(photo, made, wear, photo);
          if (on) setNow({ of: uri, image });
          else image.dispose();
        } finally {
          photo.drop();
        }
      })().catch(() => {});
    }, WAIT_MS);
    return () => {
      on = false;
      clearTimeout(timer);
    };
  }, [uri, bare, made, wear, most]);
  useEffect(() => {
    const image = now?.image;
    return () => {
      if (image) setTimeout(() => image.dispose(), KEPT_MS);
    };
  }, [now]);
  return now && now.of === uri ? now.image : null;
}
