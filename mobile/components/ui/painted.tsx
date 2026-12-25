import { Image } from 'expo-image';
import { memo, useState, type ReactNode } from 'react';

import { paintingOf } from '@/data/painted';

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
  const [gone, setGone] = useState<string | null>(null);
  const uri = paintingOf(name, make, at[0], at[1], gone);
  if (!uri) return otherwise();
  return (
    <Image source={{ uri }} style={{ width: w, height: h }} contentFit="fill" cachePolicy="memory" onError={() => setGone(uri)} />
  );
});
