import { Image } from 'expo-image';
import { memo, useState, type ReactNode } from 'react';

import { forgetPainting, paintingOf } from '@/data/painted';

/**
 * A drawing, as a picture of it. `otherwise` is what to show where there
 * cannot be one, in a browser for instance: the drawing itself.
 *
 * `at` is how large the picture is, when it is shared by sizes near this one.
 */
export const Painted = memo(function Painted({
  name,
  make,
  w,
  h,
  at = [w, h],
  otherwise,
}: {
  /** The same name is the same picture. */
  name: string;
  make: () => string;
  w: number;
  h: number;
  at?: readonly [number, number];
  otherwise: () => ReactNode;
}) {
  const [lost, setLost] = useState(false);
  const uri = paintingOf(name, make, at[0], at[1]);
  if (!uri) return otherwise();
  return (
    <Image
      // The address is the same when it is made again: it has to be another view to read it again.
      key={lost ? 'again' : 'first'}
      source={{ uri }}
      style={{ width: w, height: h }}
      contentFit="fill"
      cachePolicy="memory"
      onError={() => {
        if (lost) return;
        forgetPainting(uri);
        setLost(true);
      }}
    />
  );
});
