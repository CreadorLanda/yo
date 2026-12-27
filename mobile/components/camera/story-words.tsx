import { useEffect, useRef, type ReactNode } from 'react';
import { Dimensions, Keyboard, Pressable, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { KeyboardAvoidingView, KeyboardController, KeyboardEvents } from 'react-native-keyboard-controller';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { StoryMentionSuggest } from '@/components/story/story-mention-suggest';
import { STORY_TEXT_WIDTH, storyText } from '@/components/story/story-text';
import { TextInput } from '@/components/ui/text';
import { CameraColors, Radii, Spacing } from '@/constants/theme';
import {
  gestureRotationToDegrees,
  storyRotationToRadians,
  type StoryPosition,
  type StoryTransform,
} from '@/data/story-composition';
import { placeStoryText } from '@/data/story-overlay-geometry';
import { t } from '@/i18n';

const { width: W, height: H } = Dimensions.get('window');
/** Room around the words that is still them to a finger: two do not fit on a short one. */
const HOLD = 28;

/**
 * The words of a story where they were put. They follow the finger at once,
 * anywhere on the story, and two fingers make them larger, smaller or turned.
 *
 * Never a text field: on Android a field that is touched calls off every
 * gesture around it, so the words could not be moved while one was there.
 */
export function PlacedWords({
  position,
  transform,
  top,
  bottom,
  onMove,
  onTransform,
  children,
}: {
  position: StoryPosition;
  transform: StoryTransform;
  /** How far up and down their middle may go: clear of what covers the story. */
  top: number;
  bottom: number;
  onMove: (position: StoryPosition) => void;
  onTransform: (transform: StoryTransform) => void;
  children: ReactNode;
}) {
  const x = useSharedValue(position.x * W);
  const y = useSharedValue(position.y * H);
  const scale = useSharedValue(transform.scale);
  const rotation = useSharedValue(storyRotationToRadians(transform.rotation));
  const from = useSharedValue({ x: 0, y: 0, scale: 1, rotation: 0 });

  // Apart, so that lifting the second finger does not take the words back to
  // where the first one, still moving them, picked them up.
  useEffect(() => {
    x.value = position.x * W;
    y.value = position.y * H;
  }, [position.x, position.y, x, y]);
  useEffect(() => {
    scale.value = transform.scale;
    rotation.value = storyRotationToRadians(transform.rotation);
  }, [transform.scale, transform.rotation, scale, rotation]);

  const bounds = { left: Spacing.lg, top, right: W - Spacing.lg, bottom };
  const transformed = () => {
    'worklet';
    runOnJS(onTransform)({ scale: scale.value, rotation: gestureRotationToDegrees(rotation.value) });
  };
  const pan = Gesture.Pan()
    .onStart(() => {
      from.value = { ...from.value, x: x.value, y: y.value };
    })
    .onUpdate((e) => {
      const at = placeStoryText(from.value.x + e.translationX, from.value.y + e.translationY, scale.value, bounds);
      x.value = at.centerX;
      y.value = at.centerY;
    })
    .onEnd(() => {
      runOnJS(onMove)({ x: x.value / W, y: y.value / H });
    });
  const pinch = Gesture.Pinch()
    .onStart(() => {
      from.value = { ...from.value, scale: scale.value };
    })
    .onUpdate((e) => {
      scale.value = placeStoryText(x.value, y.value, from.value.scale * e.scale, bounds).scale;
    })
    .onEnd(transformed);
  const twist = Gesture.Rotation()
    .onStart(() => {
      from.value = { ...from.value, rotation: rotation.value };
    })
    .onUpdate((e) => {
      rotation.value = from.value.rotation + e.rotation;
    })
    .onEnd(transformed);

  const placed = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value - W / 2 },
      { translateY: y.value - H / 2 },
      { rotate: `${rotation.value}rad` },
      { scale: scale.value },
    ],
  }));
  return (
    <GestureDetector gesture={Gesture.Simultaneous(pan, pinch, twist)}>
      <Animated.View collapsable={false} style={[styles.hold, placed]}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

/**
 * Writing the words of a story: upright and in the middle of what the
 * keyboard leaves, wherever they go afterwards. A tap beside them, or putting
 * the keyboard away, sets them down to be moved.
 */
export function WordsEditor({
  value,
  onChange,
  boxed,
  dim,
  style,
  maxHeight,
  onDone,
}: {
  value: string;
  onChange: (next: string) => void;
  /** A pill sits behind them, as wide as they are. */
  boxed: boolean;
  /** Something is under them that they must be read over. */
  dim: boolean;
  style: StyleProp<TextStyle>;
  /** Long words scroll inside this instead of running under the bars. */
  maxHeight: number;
  onDone: () => void;
}) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  // Android's back closes the keyboard and leaves the field focused.
  useEffect(() => {
    let up = KeyboardController.isVisible();
    const show = KeyboardEvents.addListener('keyboardDidShow', () => {
      up = true;
    });
    const hide = KeyboardEvents.addListener('keyboardDidHide', () => {
      if (up) done.current();
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return (
    <KeyboardAvoidingView behavior="padding" style={[storyText.layer, dim && styles.dim]}>
      <Pressable
        style={StyleSheet.absoluteFill}
        accessible={false}
        onPress={() => {
          Keyboard.dismiss();
          onDone();
        }}
      />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={t('stories.caption_placeholder')}
        placeholderTextColor={CameraColors.onStageMuted}
        multiline
        maxLength={220}
        textAlign="center"
        autoFocus
        style={[boxed ? styles.boxed : styles.bare, style, { maxHeight }]}
      />
      {/* @ suggests people, on any kind of story (#431). */}
      <View style={styles.suggest}>
        <StoryMentionSuggest text={value} onChange={onChange} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  // The margin gives back what the padding takes: only fingers notice it.
  hold: { alignItems: 'center', justifyContent: 'center', minWidth: 160, padding: HOLD, margin: -HOLD },
  dim: { backgroundColor: CameraColors.scrim },
  bare: { width: '100%', maxWidth: STORY_TEXT_WIDTH },
  // Sized to the words, so the pill hugs them.
  boxed: { alignSelf: 'center', maxWidth: STORY_TEXT_WIDTH, minWidth: 48 },
  suggest: { alignSelf: 'stretch', borderRadius: Radii.lg, overflow: 'hidden' },
});
