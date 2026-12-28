import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, PixelRatio, Platform, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS, useDerivedValue, useFrameCallback, useSharedValue, withTiming } from 'react-native-reanimated';

import { LaneUnavailable } from '@/components/game/bowling/lane-unavailable';
import { useTable } from '@/components/play/table-theme';
import { clampAim, flickToThrow, namedThrow } from '@/data/bowling/aim';
import { LANE_SKSL } from '@/data/bowling/lane-sksl';
import { roundThrow } from '@/data/bowling/match';
import { paintOf } from '@/data/bowling/paint';
import { beginThrow, FPS, FRAME_FLOATS, restFrame, type Throw } from '@/data/bowling/physics';
import { directThrow, ROLLING, simAt } from '@/data/bowling/playback';
import { ballOnScreen, rackDots, restShot, sceneUniforms, throwShot } from '@/data/bowling/scene';
import { crash, openSounds, type BowlingSounds } from '@/data/bowling/sounds';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { t } from '@/i18n';

import type { BowlingLaneProps } from './lane-props';

/** Made when a lane is first drawn: reading the shader takes long enough to hold back the page that opens. */
let effect: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined;
const laneEffect = () => (effect === undefined ? (effect = Skia.RuntimeEffect.Make(LANE_SKSL)) : effect);

const NO_DOTS = rackDots([]).map((v, i) => (i % 3 === 2 ? 0 : v));

/** A look at the rack before somebody else's ball is thrown. */
const DEMO_DELAY_MS = 900;
/** Somebody else's hand is told this often, and is seen going from one place to the next in as long. */
const AIM_EVERY_MS = 90;
/** Points of upward travel that turn aiming into a throw. */
const STROKE_START = 24;
/** The camera is back behind the line and the pins are down. */
const RESTED = 1.3;

/** Of a throw, worked out before it starts to roll; and for how long at a time after that. */
const AHEAD = 0.2;
const SLICE_MS = 7;
const PUBLISH_EVERY = 0.4;

/**
 * Real pixels to a point: sharp enough to be a picture, and no more than the
 * phone can draw. One that falls behind keeps the lower one until the app closes.
 */
const DETAILS = [2, 1.5, 1.1];
/**
 * Fewer pixels means a small canvas made larger by its style. An iPhone makes
 * its picture larger a second time, and the lane went off the right side of the
 * screen, so there it is drawn at the size it has.
 */
const FEWER = Platform.OS !== 'ios';
const SLOW_FRAME_MS = 24;
let detail = 0;

/**
 * The lane: aiming, the throw and how it is seen.
 *
 * The throw is worked out on the JS thread, a slice at a time, while the ball
 * already rolls; the UI thread only plays what is there.
 */
export function BowlingLane({ cloth, standing, oil, enabled, demo, held, onAim, onThrown, onShown, onDone, onRack }: BowlingLaneProps) {
  const c = useTable();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [level, setLevel] = useState(detail);
  const density = PixelRatio.get();
  const k = FEWER ? Math.min(1, DETAILS[level] / density) : 1;
  const w = Math.max(1, size.w * k);
  const h = Math.max(1, size.h * k);

  const still = useSharedValue(false);
  const aimX = useSharedValue(0);
  const grabX = useSharedValue(0);
  const toldAt = useSharedValue(0);
  /** Where the upward stroke began; y is NaN while still aiming. */
  const strokeX = useSharedValue(0);
  const strokeY = useSharedValue(NaN);
  /** Seconds since the ball was let go; while aiming, since the pins were set. */
  const time = useSharedValue(0);
  const rolling = useSharedValue(false);
  const rest = useSharedValue(restFrame(standing, 0));
  const frames = useSharedValue(restFrame(standing, 0));
  const script = useSharedValue(ROLLING);
  const party = useSharedValue(false);
  const dots = useSharedValue(rackDots(standing));
  /** How many frames of this throw were drawn, and the time they took. */
  const drawn = useSharedValue(0);
  const spent = useSharedValue(0);

  const work = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);
  const sounds = useRef<BowlingSounds | null>(null);
  const outcome = useRef<{ pins: number; left: boolean[]; party: boolean } | null>(null);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => {
        if (alive) still.value = on;
      })
      .catch(() => {});
    const open = openSounds();
    sounds.current = open;
    return () => {
      alive = false;
      open.close();
      if (work.current) clearTimeout(work.current);
    };
  }, [still]);

  const hit = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    sounds.current?.stop('roll');
    sounds.current?.play(crash(outcome.current?.pins ?? 5));
  };
  const shown = () => {
    if (outcome.current) dots.value = rackDots(outcome.current.left);
    if (outcome.current?.party) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      sounds.current?.play('strike');
    }
    onShown();
  };
  const ended = (frameMs: number) => {
    clock.setActive(false);
    if (frameMs > SLOW_FRAME_MS && detail < DETAILS.length - 1) {
      detail += 1;
      setLevel(detail);
    }
    onDone();
  };
  const onHit = useStableCallback(hit);
  const onSeen = useStableCallback(shown);
  const onEnded = useStableCallback(ended);
  const onGutter = useStableCallback(() => sounds.current?.play('gutter'));
  // The pins had settled. A ball let go meanwhile needs the clock.
  const onRested = useStableCallback(() => {
    if (!busy.current) clock.setActive(false);
  });

  const clock = useFrameCallback(({ timeSincePreviousFrame }) => {
    const ms = timeSincePreviousFrame ?? 16;
    const was = time.value;
    const step = Math.min(0.05, ms / 1000);
    const next = was + step;
    if (!rolling.value) {
      time.value = next;
      if (next > RESTED) runOnJS(onRested)();
      return;
    }
    const s = script.value;
    // Not worked out so far yet: it waits there, on a phone that slow.
    if (s.total === Infinity && simAt(next, s.hit) * FPS > frames.value.length / FRAME_FLOATS - 1) return;
    time.value = next;
    drawn.value += 1;
    spent.value += step;
    if (was < s.hit && next >= s.hit) runOnJS(onHit)();
    if (was < s.gutter && next >= s.gutter) runOnJS(onGutter)();
    if (was < s.showAt && next >= s.showAt) runOnJS(onSeen)();
    if (was < s.total && next >= s.total) runOnJS(onEnded)((spent.value * 1000) / Math.max(1, drawn.value));
  }, false);

  // A new rack, or the pins left for the second ball. The same pins twice, with
  // no throw between (a turn that passes to somebody else), are set down once.
  const rack = useRef('');
  const setRack = useStableCallback((pins: boolean[]) => {
    if (!busy.current && rack.current === pins.join()) return;
    rack.current = pins.join();
    if (work.current) clearTimeout(work.current);
    if (busy.current) sounds.current?.stop('roll');
    rest.value = restFrame(pins, 0);
    dots.value = rackDots(pins);
    aimX.value = 0;
    time.value = 0;
    rolling.value = false;
    busy.current = false;
    clock.setActive(true);
    onRack();
  });
  useEffect(() => setRack(standing), [standing, setRack]);

  const roll = (thrown: Throw) => {
    if (busy.current) return;
    busy.current = true;
    outcome.current = null;
    const input = roundThrow(thrown);
    const { result, advance } = beginThrow(standing, input, oil);
    let at = AHEAD;
    let sent = 0;
    // A shared value is copied whole, so only what is filled in goes.
    const publish = () => {
      frames.value = result.frames.slice(0, result.count * FRAME_FLOATS);
      sent = at;
    };
    const slice = () => {
      const until = performance.now() + SLICE_MS;
      let over = false;
      while (!over && performance.now() < until) over = advance((at += 1 / 60));
      if (!over) {
        const known = result.hitTime > 0 || result.gutterTime > 0;
        if (known && script.value.hit === Infinity && script.value.gutter === Infinity) {
          publish();
          script.value = { ...ROLLING, hit: result.hitTime > 0 ? result.hitTime : Infinity, gutter: result.gutterTime > 0 ? result.gutterTime : Infinity };
        } else if (at - sent > PUBLISH_EVERY) publish();
        work.current = setTimeout(slice, 0);
        return;
      }
      const verdict = onThrown(result, input);
      outcome.current = { pins: result.knocked.filter(Boolean).length, left: verdict.standing, party: verdict.party };
      publish();
      party.value = verdict.party;
      script.value = directThrow(result, verdict.replay && !still.value);
    };
    advance(at);
    publish();
    script.value = ROLLING;
    party.value = false;
    time.value = 0;
    drawn.value = 0;
    spent.value = 0;
    rolling.value = true;
    clock.setActive(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    sounds.current?.play('roll');
    work.current = setTimeout(slice, 0);
  };

  const aimed = useStableCallback((x: number) => onAim?.(x));
  // Somebody else's ball goes where they hold it. After the pins are set, which puts it in the middle.
  useEffect(() => {
    if (held === undefined || enabled || busy.current) return;
    aimX.value = still.value ? held : withTiming(held, { duration: AIM_EVERY_MS * 1.4 });
  }, [held, enabled, standing, aimX, still]);

  const throwBall = (input: Throw) => {
    if (enabled) roll(input);
  };

  // After the rack effect above, so the new pins are up before the ball goes.
  const demoKey = demo?.key;
  const demoNow = !!demo?.now;
  const playDemo = useStableCallback(() => {
    if (demo) roll(demo.input);
  });
  useEffect(() => {
    if (!demoKey) return;
    const timer = setTimeout(playDemo, demoNow ? 0 : DEMO_DELAY_MS);
    return () => clearTimeout(timer);
  }, [demoKey, demoNow, playDemo]);

  const seen = held !== undefined;
  const paint = useMemo(() => paintOf(c, cloth), [c, cloth]);
  const uniforms = useDerivedValue(() => {
    const shot = rolling.value
      ? throwShot(time.value, frames.value, frames.value.length / FRAME_FLOATS, script.value, party.value, still.value)
      : restShot(rest.value, aimX.value, time.value, still.value);
    if (!enabled && !seen) shot.look.aim = 0;
    return { ...paint, u_dot: shot.again ? NO_DOTS : dots.value, ...sceneUniforms(shot, w, h, density, oil) };
  }, [w, h, density, paint, enabled, seen, oil]);

  // The ball stays under the finger: points of travel to a metre of lane.
  const perMetre = Math.max(1, (ballOnScreen(0.1, size.w, size.h).x - ballOnScreen(0, size.w, size.h).x) * 10);
  const pan = Gesture.Pan()
    .enabled(enabled)
    .maxPointers(1)
    .minDistance(0)
    .onBegin(() => {
      grabX.value = aimX.value;
      strokeY.value = NaN;
    })
    .onUpdate((e) => {
      if (rolling.value) return;
      if (Number.isNaN(strokeY.value)) {
        if (e.translationY < -STROKE_START) {
          strokeX.value = e.translationX;
          strokeY.value = e.translationY;
        } else {
          aimX.value = clampAim(grabX.value + e.translationX / perMetre);
          const t = Date.now();
          if (t - toldAt.value >= AIM_EVERY_MS) {
            toldAt.value = t;
            runOnJS(aimed)(aimX.value);
          }
        }
      }
    })
    .onEnd((e) => {
      if (rolling.value || Number.isNaN(strokeY.value)) return;
      const input = flickToThrow(
        aimX.value,
        e.translationX - strokeX.value,
        e.translationY - strokeY.value,
        e.velocityX,
        e.velocityY,
      );
      if (input) runOnJS(throwBall)(input);
    });
  // Seen it: a touch goes on to the next ball.
  const tap = Gesture.Tap().onEnd(() => {
    if (rolling.value && time.value > script.value.showAt + 0.3) time.value = Math.max(time.value, script.value.total - 0.001);
  });

  const shader = laneEffect();
  if (!shader) return <LaneUnavailable />;

  return (
    <GestureDetector gesture={Gesture.Simultaneous(pan, tap)}>
      <View
        style={StyleSheet.absoluteFill}
        onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        accessible={enabled}
        accessibilityRole="button"
        accessibilityLabel={t('bowling.lane')}
        accessibilityHint={t('bowling.lane_hint')}
        accessibilityActions={[
          { name: 'activate', label: t('bowling.throw') },
          { name: 'left', label: t('bowling.left') },
          { name: 'right', label: t('bowling.right') },
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'activate') {
            throwBall(namedThrow(aimX.value));
          } else if (!busy.current) {
            const x = clampAim(aimX.value + (e.nativeEvent.actionName === 'left' ? -0.06 : 0.06));
            aimX.value = x;
            aimed(x);
          }
        }}
      >
        {size.w > 0 ? (
          <Canvas style={[styles.canvas, { width: w, height: h, transform: k < 1 ? [{ scale: 1 / k }] : undefined }]} pointerEvents="none">
            <Fill>
              <Shader source={shader} uniforms={uniforms} />
            </Fill>
          </Canvas>
        ) : null}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  canvas: { position: 'absolute', left: 0, top: 0, transformOrigin: 'top left' },
});
