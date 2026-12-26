import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { CreationStage } from '@/components/gallery/creation-stage';
import { openedAmong } from '@/data/creations/browse';

/**
 * One creation, over what it was opened from. `place` is the list it was in,
 * whose others are on either side of it. From a link there is none.
 */
export default function CreationScreen() {
  const { id, place, zoom } = useLocalSearchParams<{ id: string; place?: string; zoom?: string }>();
  const [among] = useState(() => openedAmong(place, id));
  return <CreationStage key={id} id={id} among={among} door={zoom} />;
}
