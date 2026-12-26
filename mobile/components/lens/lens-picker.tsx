import { useState } from 'react';

import { LensSliders } from '@/components/lens/lens-sliders';
import { LensStrip } from '@/components/lens/lens-strip';
import type { Wear } from '@/data/lens/look';
import { useMade } from '@/hooks/use-lens';
import { useFirstPicture } from '@/hooks/use-tiles';

/** The row of filters for one photo or video, and in its place the sliders of the one that is on, when they are asked for. */
export function LensPicker({ uri, kind = 'image', wear, onChange, ground, doors }: { uri: string; kind?: 'image' | 'video'; wear: Wear; onChange: (wear: Wear) => void; ground: 'stage' | 'page'; doors?: boolean }) {
  const [sliding, setSliding] = useState(false);
  const made = useMade(wear);
  const still = useFirstPicture(uri, kind);
  if (sliding && made) return <LensSliders ground={ground} doors={doors} made={made} wear={wear} onChange={onChange} onClose={() => setSliding(false)} />;
  return <LensStrip ground={ground} doors={doors} still={still} wear={wear} onChange={onChange} onControls={() => setSliding(true)} />;
}
