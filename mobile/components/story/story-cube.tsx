import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { cubeFace, EYE, pulled, turnOf } from '@/components/motion/zoom';
import { Springs } from '@/constants/motion';
import { placesFor } from '@/data/story-pages';

/** How long a turn to the next person takes when it is not the finger that turns it. */
export const STORY_TURN_MS = 340;

/** What has a face on the cube: the stories of one person, or a creation of the gallery. */
export type Faced = { key: string };

export type Cube<T extends Faced> = {
  /** Which place is square on. Between two whole numbers, it is turning. */
  pos: SharedValue<number>;
  /** The place of the person on screen. */
  place: number;
  /** Whether it is on its way from one to another, by the finger or on its own. */
  turning: SharedValue<boolean>;
  faces: { run: T; place: number }[];
  /** Puts the faces on each side in place, before they are needed. */
  ready: () => void;
  /** Starts the turn to the next (1) or the one before (-1), ahead of the screen. */
  go: (way: 1 | -1) => void;
  /** UI thread: the finger took hold of it, perhaps halfway through a turn. */
  grab: () => void;
  /** UI thread: dragged this far sideways. */
  drag: (dx: number) => void;
  /** UI thread: let go. */
  release: (dx: number, vx: number) => void;
};

/**
 * The stories, a face for each person, turning about the edge between two.
 *
 * It turns with the finger, which can stop halfway and go back. Each face has a
 * place of its own that does not change, and `pos` is the one being looked at:
 * the list can grow before it without the glass moving. The ones on each side
 * are put there once it is still, so that opening a story costs one picture and
 * turning to the next costs none.
 */
export function useStoryCube<T extends Faced>({
  runs,
  on,
  cut,
  onTurn,
}: {
  runs: readonly T[];
  /** The run on screen. */
  on: string;
  /** Only the finger turns it: the moments of one person follow each other at once. */
  cut: boolean;
  /** The finger asked for the next person (1) or the one before (-1). */
  onTurn: (way: 1 | -1) => void;
}): Cube<T> {
  const { width: W } = useWindowDimensions();
  const [at, setAt] = useState({ key: on, place: 0 });
  const [ready, setReady] = useState<string[]>([]);
  const here = runs.findIndex((r) => r.key === on);
  let place = at.place;
  if (at.key !== on) {
    // Gone from the list, it is the one now in its place that is on screen.
    place = placesFor(runs, at)?.[here] ?? at.place;
    setAt({ key: on, place });
  }

  const pos = useSharedValue(place);
  const aimed = useSharedValue(place);
  const held = useSharedValue(place);
  const turning = useSharedValue(false);
  // Out-cubic rather than a spring: a turn that overshoots reads as the story
  // bouncing back, and someone tapping quickly through a set would be fighting it.
  const turnTo = (to: number) => {
    aimed.value = to;
    turning.value = true;
    pos.value = withTiming(to, { duration: STORY_TURN_MS, easing: Easing.out(Easing.cubic) }, (done) => {
      if (done) turning.value = false;
    });
  };
  useEffect(() => {
    // The finger or a tap has already sent it there.
    if (aimed.value === place) return;
    if (cut) {
      aimed.value = place;
      pos.value = place;
    } else turnTo(place);
    // Only when the place changes: `turnTo` is made anew on every draw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place]);

  const beside = [here - 1, here, here + 1].filter((i) => runs[i]);
  const names = beside.map((i) => runs[i].key).join('\n');
  useEffect(() => {
    const timer = setTimeout(() => setReady(names.split('\n')), STORY_TURN_MS + 60);
    return () => clearTimeout(timer);
  }, [names]);

  // The first and the last place there is. They hold while a turn is on its
  // way to the screen, which the neighbours of the one on screen do not.
  const first = place - here;
  const last = first + runs.length - 1;
  return {
    pos,
    place,
    turning,
    faces: beside
      .filter((i) => i === here || ready.includes(runs[i].key))
      .map((i) => ({ run: runs[i], place: place + i - here })),
    ready: () => setReady(names.split('\n')),
    go: (way) => {
      const next = runs[here + way];
      if (!cut && next && ready.includes(next.key)) turnTo(place + way);
    },
    grab: () => {
      'worklet';
      cancelAnimation(pos);
      held.value = pos.value;
      turning.value = true;
    },
    drag: (dx) => {
      'worklet';
      const to = held.value - dx / W;
      const over = to < first ? to - first : to > last ? to - last : 0;
      pos.value = to - over + pulled(over * W, W) / W;
    },
    release: (dx, vx) => {
      'worklet';
      const way = turnOf(dx, vx, W);
      const from = aimed.value;
      const to = Math.min(last, Math.max(first, from + way));
      aimed.value = to;
      pos.value = withSpring(to, { ...Springs.settle, velocity: -vx / W }, (done) => {
        if (done) turning.value = false;
      });
      // Past the last one there is nobody to turn to, and it is the viewer
      // that closes. Before the first one there is nothing to ask.
      if (way > 0 || to !== from) runOnJS(onTurn)(way as 1 | -1);
    },
  };
}

export function StoryCube<T extends Faced>({ cube, face, touched = false }: { cube: Cube<T>; face: (run: T, on: boolean) => ReactNode; /** What is on the face itself takes the finger, and not only what lies over the cube. */ touched?: boolean }) {
  const { turning } = cube;
  // A page that takes the finger lies over the list it came out of, and that is what is behind it until it turns.
  const against = useAnimatedStyle(() => ({ opacity: turning.value ? 1 : 0 }));
  return (
    <View style={[styles.cube, touched && styles.clear]}>
      {touched ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dark, against]} /> : null}
      {cube.faces.map(({ run, place }) => (
        <Face key={run.key} pos={cube.pos} place={place} touched={touched && place === cube.place}>
          {face(run, place === cube.place)}
        </Face>
      ))}
    </View>
  );
}

function Face({ pos, place, touched, children }: { pos: SharedValue<number>; place: number; touched: boolean; children: ReactNode }) {
  const { width: W } = useWindowDimensions();
  const turn = useAnimatedStyle(() => {
    const f = cubeFace(place - pos.value, W);
    return {
      opacity: f.shown ? 1 : 0,
      transform: [{ translateX: f.x }, { scale: f.scale }, { perspective: W * EYE }, { rotateY: `${f.angle}deg` }],
    };
  });
  // Over the face rather than its opacity: fading the picture would let the
  // black behind through it, which is not the same as turning from the light.
  const dark = useAnimatedStyle(() => ({ opacity: cubeFace(place - pos.value, W).shade }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, turn]} pointerEvents={touched ? 'box-none' : 'none'}>
      {children}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dark, dark]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // The faces turn out of the plane: this is the ground they turn against.
  cube: { ...StyleSheet.absoluteFillObject, overflow: 'hidden', backgroundColor: '#000' },
  dark: { backgroundColor: '#000' },
  clear: { backgroundColor: 'transparent' },
});
