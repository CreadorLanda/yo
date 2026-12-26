import { useRef } from 'react';
import { Gesture } from 'react-native-gesture-handler';

import { beside, type Look, type Wear } from '@/data/lens/look';

const FAR = 60;

/** The same as `use-lens-swipe.ts`, for a browser: the next filter comes in when the finger, or the mouse, has gone far enough. */
export function useLensSwipe({ looks, wear, onChange, enabled }: { looks: readonly Look[]; wear: Wear; onChange: (wear: Wear) => void; enabled: boolean }) {
  const went = useRef(false);
  const pan = Gesture.Pan()
    .enabled(enabled)
    .activeOffsetX([-14, 14])
    .failOffsetY([-18, 18])
    .runOnJS(true)
    .onStart(() => {
      went.current = false;
    })
    .onUpdate((e) => {
      if (went.current || Math.abs(e.translationX) < FAR) return;
      went.current = true;
      onChange({ id: beside(looks.map((l) => l.id), wear.id, e.translationX > 0 ? -1 : 1), controls: [], seed: wear.seed || Math.random() });
    });
  return { pan, hand: {}, onRoom: () => {}, onPicture: () => {} };
}
