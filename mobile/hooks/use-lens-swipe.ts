import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { NitroModules } from 'react-native-nitro-modules';
import { runOnJS, useAnimatedReaction, useSharedValue, withSpring } from 'react-native-reanimated';

import { Springs } from '@/constants/motion';
import { beside, NO_FILTER, placed, type Look, type Wear } from '@/data/lens/look';
import { ready } from '@/data/lens/wardrobe';
import { useStableCallback } from '@/hooks/use-stable-callback';
import type { Lens } from '@/modules/zwo-lens';

/** What a lens has to be told to bring one in. */
type Near = { id: string; text: string; files: string[]; controls: number[] };
const NOTHING: Near = { id: NO_FILTER, text: '', files: [], controls: [] };

/** Of the width of the picture, and in points for each second: past either, it is the next one. */
const FAR = 0.36;
const FAST = 620;

/**
 * A finger that goes sideways over the picture brings the next filter in, and the
 * edge between the two is under it: on one side the picture as it was, and on the
 * other as it will be. It is told to the card from the thread of the screen, and
 * waits for nobody.
 */
export function useLensSwipe({ lens, looks, wear, onChange, enabled }: { lens: Lens | null; looks: readonly Look[]; wear: Wear; onChange: (wear: Wear) => void; enabled: boolean }) {
  const boxed = useMemo(() => (lens ? NitroModules.box(lens) : null), [lens]);
  const near = useSharedValue<{ left: Near | null; right: Near | null }>({ left: null, right: null });
  const width = useSharedValue(1);
  const split = useSharedValue(0);
  const side = useSharedValue<-1 | 0 | 1>(0);

  // Those on either side are made ready before anybody reaches for them, and compiled as well.
  const row = looks.map((l) => l.id).join();
  useEffect(() => {
    if (!lens || !enabled) return;
    let on = true;
    near.value = { left: null, right: null };
    void Promise.all(
      ([-1, 1] as const).map(async (by): Promise<Near | null> => {
        const id = beside(row ? row.split(',') : [], wear.id, by);
        if (id === NO_FILTER) return NOTHING;
        const made = await ready(id).catch(() => null);
        if (!made) return null;
        if (on) lens.prepare(made.text, [...made.files]);
        return { id, text: made.text, files: [...made.files], controls: placed(made.controls, []) };
      }),
    ).then(([left, right]) => {
      if (on) near.value = { left, right };
    });
    return () => {
      on = false;
    };
  }, [lens, row, wear.id, enabled, near]);

  const turned = useStableCallback((id: string) => {
    void Haptics.selectionAsync().catch(() => {});
    onChange({ id, controls: [], seed: wear.seed || Math.random() });
  });

  useAnimatedReaction(
    () => split.value,
    (v, was) => {
      if (boxed && was !== null && v !== was) boxed.unbox().split = v;
    },
    [boxed],
  );

  const pan = Gesture.Pan()
    .enabled(enabled && !!boxed)
    .maxPointers(1)
    .activeOffsetX([-14, 14])
    .failOffsetY([-18, 18])
    .onUpdate((e) => {
      if (!boxed) return;
      const now = e.translationX > 0 ? 1 : -1;
      if (now !== side.value) {
        // From the left comes the one that is before it in the row.
        const it = now === 1 ? near.value.left : near.value.right;
        if (!it) {
          side.value = 0;
          split.value = 0;
          return;
        }
        side.value = now;
        boxed.unbox().bring(it.text, it.files, it.controls);
      }
      split.value = Math.min(1, Math.max(-1, e.translationX / width.value));
    })
    .onEnd((e) => {
      const it = side.value === 1 ? near.value.left : side.value === -1 ? near.value.right : null;
      if (!it) return;
      const thrown = Math.abs(e.velocityX) > FAST ? Math.sign(e.velocityX) : 0;
      const goes = thrown ? thrown === side.value : Math.abs(split.value) > FAR;
      const to = goes ? side.value : 0;
      side.value = 0;
      split.value = withSpring(to, { ...Springs.settle, velocity: e.velocityX / width.value, overshootClamping: true }, (whole) => {
        // Caught again on its way, it is whoever caught it that decides.
        if (!whole || !boxed) return;
        if (goes) {
          boxed.unbox().settle();
          runOnJS(turned)(it.id);
        }
        split.value = 0;
      });
    });

  /** Where the finger is, for a filter that follows it. It takes nothing from the gestures. */
  const size = useRef({ width: 1, height: 1 });
  const touch = (e: GestureResponderEvent | null) => {
    if (!lens || !enabled) return;
    if (!e) return lens.touch(-1, -1);
    const { locationX, locationY } = e.nativeEvent;
    lens.touch(Math.min(1, Math.max(0, locationX / size.current.width)), Math.min(1, Math.max(0, locationY / size.current.height)));
  };
  return {
    pan,
    hand: { onTouchStart: touch, onTouchMove: touch, onTouchEnd: () => touch(null), onTouchCancel: () => touch(null) },
    onLayout: (w: number, h: number) => {
      width.value = Math.max(1, w);
      size.current = { width: Math.max(1, w), height: Math.max(1, h) };
    },
  };
}
