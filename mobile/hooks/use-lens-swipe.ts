import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { NitroModules } from 'react-native-nitro-modules';
import { runOnJS, useAnimatedReaction, useSharedValue, withSpring } from 'react-native-reanimated';

import { Springs } from '@/constants/motion';
import { beside, NO_FILTER, placed, type Look, type Wear } from '@/data/lens/look';
import type { Trial } from '@/data/lens/ledger';
import { isFine, tryOn } from '@/data/lens/trying';
import { nameOf, ready } from '@/data/lens/wardrobe';
import { useStableCallback } from '@/hooks/use-stable-callback';
import type { Lens } from '@/modules/zwo-lens';

/** What a lens has to be told to bring one in. */
type Near = { id: string; text: string; files: string[]; controls: number[]; /** Of somebody else, and not known to go well here. */ strange: string | null };
const NOTHING: Near = { id: NO_FILTER, text: '', files: [], controls: [], strange: null };
/** What one that nobody knows is given, by itself: its name is written down, and if it closes the app it is known by whom. */
const ALONE_MS = 900;
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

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
  /** What is seen of the picture, and the picture, which goes out of it on both sides under an effect of the camera. */
  const room = useSharedValue(1);
  const width = useSharedValue(1);
  const split = useSharedValue(0);
  const side = useSharedValue<-1 | 0 | 1>(0);

  // Those on either side are made ready before anybody reaches for them, and compiled as well.
  const row = looks.map((l) => l.id).join();
  useEffect(() => {
    if (!lens || !enabled) return;
    let on = true;
    let trial: Trial | null = null;
    near.value = { left: null, right: null };
    const put = (by: -1 | 1, it: Near) => {
      near.value = by < 0 ? { left: it, right: near.value.right } : { left: near.value.left, right: it };
    };
    const sideOf = async (by: -1 | 1): Promise<(() => Promise<void>) | null> => {
      const id = beside(row ? row.split(',') : [], wear.id, by);
      if (id === NO_FILTER) return put(by, NOTHING), null;
      const made = await ready(id).catch(() => null);
      if (!made || !on) return null;
      const it: Near = { id, text: made.text, files: [...made.files], controls: placed(made.controls, []), strange: made.look.by && !isFine(nameOf(made.look)) ? nameOf(made.look) : null };
      const { strange } = it;
      if (!strange) return lens.prepare(it.text, it.files), put(by, it), null;
      return async () => {
        trial = tryOn(strange);
        lens.prepare(it.text, it.files);
        put(by, it);
        await pause(ALONE_MS);
        trial.over();
      };
    };
    void Promise.all(([-1, 1] as const).map(sideOf)).then(async (strangers) => {
      // One at a time, and after the one that is worn, or an innocent one would be blamed as well.
      const them = strangers.filter((s) => s !== null);
      if (them.length) await pause(ALONE_MS);
      for (const next of them) if (on) await next();
    });
    return () => {
      on = false;
      trial?.over();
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

  // While a finger brings one in it is drawn as large as any that is worn.
  const holding = useRef<Trial | null>(null);
  const hold = useStableCallback((name: string) => {
    holding.current?.over();
    holding.current = tryOn(name);
  });
  const release = useStableCallback(() => {
    holding.current?.over();
    holding.current = null;
  });
  useEffect(() => release, [release]);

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
        if (it.strange) runOnJS(hold)(it.strange);
        boxed.unbox().bring(it.text, it.files, it.controls);
      }
      const hidden = Math.max(0, (width.value - room.value) / 2);
      split.value = (now * Math.min(width.value, hidden + Math.abs(e.translationX))) / width.value;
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
        if (it.strange) runOnJS(release)();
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
    onRoom: (w: number) => {
      room.value = Math.max(1, w);
    },
    onPicture: (w: number, h: number) => {
      width.value = Math.max(1, w);
      size.current = { width: Math.max(1, w), height: Math.max(1, h) };
    },
  };
}
