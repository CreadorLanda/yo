import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { clamp, runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CreationPage } from '@/components/gallery/creation-page';
import { layoutOf } from '@/components/gallery/page-layout';
import { partFrame } from '@/components/motion/zoom';
import { useZoomStage } from '@/components/motion/zoom-stage';
import { StoryCube, useStoryCube } from '@/components/story/story-cube';
import { tileOf, type Among } from '@/data/creations/browse';
import { useStableCallback } from '@/hooks/use-stable-callback';

/** Fewer points than a list needs to begin to scroll, or it would have the finger first. */
const DECIDES = { across: 9, down: 7 };

/** What a row on the page keeps for itself: the finger that goes sideways there is moving the row. */
export type Rows = { from: number; to: number }[];

/**
 * A creation over the list it was opened from. Its picture grows out of its tile
 * until it is the top of a page, sideways it turns to the next one as stories
 * do, and pulled down it goes back into the tile of whichever is on the glass.
 */
export function CreationStage({ id, among, door }: { id: string; among: Among; door?: string }) {
  const { width: W, height: H, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [on, setOn] = useState(id);
  const runs = useMemo(() => (among.items.length ? among.items.map((it) => ({ key: it.id })) : [{ key: id }]), [among, id]);
  const stage = useZoomStage({
    door,
    at: [tileOf(among.place, on)],
    onClosed: () => (router.canGoBack() ? router.back() : router.replace('/')),
  });
  const close = useStableCallback(stage.close);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => sub.remove();
    }, [close]),
  );

  const at = runs.findIndex((r) => r.key === on);
  const cube = useStoryCube({
    runs,
    on,
    cut: false,
    onTurn: (way) => {
      const next = runs[at + way];
      if (next) setOn(next.key);
    },
  });

  /** How far down the page on the glass is, and the rows on it that go sideways. */
  const scrolled = useSharedValue(0);
  const rows = useSharedValue<Rows>([]);
  const start = useSharedValue({ x: 0, y: 0 });
  const way = useSharedValue<'x' | 'y' | 'none' | null>(null);
  const base = useSharedValue({ x: 0, y: 0 });
  const { grab, drag: turn, release: let_, ready } = cube;
  const { aim, drag, release } = stage;
  const pan = Gesture.Pan()
    .manualActivation(true)
    .maxPointers(1)
    .onTouchesDown((e) => {
      const touch = e.allTouches[0];
      start.value = { x: touch.absoluteX, y: touch.absoluteY };
      way.value = null;
    })
    .onTouchesMove((e, touch) => {
      if (way.value !== null) return;
      const now = e.allTouches[0];
      const [dx, dy] = [now.absoluteX - start.value.x, now.absoluteY - start.value.y];
      const place = start.value.y + scrolled.value;
      if (Math.abs(dx) > DECIDES.across && Math.abs(dx) > Math.abs(dy) * 1.2) {
        way.value = rows.value.some((r) => place >= r.from && place <= r.to) ? 'none' : 'x';
      } else if (dy > DECIDES.down && dy > Math.abs(dx)) {
        way.value = scrolled.value <= 1 ? 'y' : 'none';
      } else if (dy < -DECIDES.down) {
        way.value = 'none';
      } else return;
      if (way.value === 'none') touch.fail();
      else touch.activate();
    })
    .onStart((e) => {
      base.value = { x: e.translationX, y: e.translationY };
      if (way.value === 'x') {
        grab();
        runOnJS(ready)();
      } else runOnJS(aim)();
    })
    .onUpdate((e) => {
      if (way.value === 'x') turn(e.translationX - base.value.x);
      else drag(e.translationX - base.value.x, Math.max(0, e.translationY - base.value.y));
    })
    .onEnd((e, whole) => {
      if (way.value === 'x') let_(whole ? e.translationX - base.value.x : 0, whole ? e.velocityX : 0);
      else release(whole ? e.velocityY : -Infinity);
    });

  const { part } = layoutOf({ W, H, fontScale, top: insets.top });
  const { p, from, dx, dy } = stage;
  const hole = useAnimatedStyle(() => {
    const f = partFrame(p.value, dx.value, dy.value, from.value, part, W, H);
    return { left: f.left, top: f.top, width: f.w, height: f.h, opacity: f.opacity, borderRadius: f.radius, transform: [{ translateX: f.x }, { translateY: f.y }, { scale: f.scale }] };
  }, [part, W, H]);
  const inside = useAnimatedStyle(() => {
    const f = partFrame(p.value, 0, 0, from.value, part, W, H);
    return { left: -f.left, top: -f.top };
  }, [part, W, H]);
  const shade = useAnimatedStyle(() => ({ opacity: partFrame(p.value, dx.value, dy.value, from.value, part, W, H).shade }), [part, W, H]);
  // On the tile there is only the picture. What is written comes once the page is on its way.
  const words = useAnimatedStyle(() => ({ opacity: from.value ? clamp(p.value * 2.4 - 1.1, 0, 1) : 1 }));

  return (
    <View style={StyleSheet.absoluteFill}>
      {stage.behind ? <Image source={stage.behind} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]} />
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.hole, hole]}>
          <Animated.View style={[styles.inside, { width: W, height: H }, inside]}>
            <StoryCube
              cube={cube}
              touched
              face={(run, active) => <CreationPage id={run.key} active={active} appears={words} scrolled={scrolled} rows={rows} onClose={close} place={`page:${run.key}`} />}
            />
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { backgroundColor: '#000' },
  hole: { position: 'absolute', overflow: 'hidden' },
  inside: { position: 'absolute' },
});
