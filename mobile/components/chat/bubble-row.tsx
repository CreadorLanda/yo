import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { WIDE_MAX } from '@/components/chat/bubble-box';
import { REACTION_OVERLAP, ReactionPills } from '@/components/chat/reaction-pills';
import { Avatar } from '@/components/ui/avatar';
import { closeKeyboard } from '@/components/ui/keyboard-away';
import { Radii, Spacing } from '@/constants/theme';
import type { ThreadMessage } from '@/data/bubble-layout';
import { useTheme } from '@/hooks/use-theme';

export type ReactionEntry = { emoji: string; count: number; mine: boolean };

/** The message a long press picked, and where its bubble is. */
export type MenuTarget = {
  msg: ThreadMessage;
  rect: { x: number; y: number; width: number; height: number };
  mine: boolean;
};

const REPLY_THRESHOLD = 56;
/** Between two that go from side to side. */
const WIDE_GAP = Spacing.sm;

/**
 * A message in a conversation: its bubble on the side of whoever wrote it, their
 * picture beside the last one of a run, the reactions on its edge. Dragged to
 * the right it is answered, and held it opens its menu.
 *
 * What is in the bubble is the caller's, and `box` how it is drawn around it.
 */
export function BubbleRow({
  msg,
  box,
  bare = false,
  avatar = false,
  wide = false,
  reactions,
  onReact,
  onReply,
  onOpenMenu,
  onSenderPress,
  flash = false,
  tapOpensMenu = false,
  selection,
  onBubble,
  children,
}: {
  msg: ThreadMessage;
  box: ViewStyle;
  /** Nothing is drawn behind it. */
  bare?: boolean;
  /** Others are told apart by their picture. */
  avatar?: boolean;
  /** From side to side, whoever wrote it. */
  wide?: boolean;
  reactions: ReactionEntry[];
  onReact?: (msgId: string, emoji: string) => void;
  onReply?: (msg: ThreadMessage) => void;
  onOpenMenu?: (target: MenuTarget) => void;
  onSenderPress?: (userId: string) => void;
  /** Briefly lit up: the message a tapped quote pointed at. */
  flash?: boolean;
  tapOpensMenu?: boolean;
  /** Messages are being picked: a tap picks this one, or leaves it out. Without `onToggle` it cannot be. */
  selection?: { selected: boolean; onToggle?: (msgId: string) => void };
  /** The bubble itself, while it is there: what hangs over the thread asks where it is. */
  onBubble?: (msgId: string, view: View | null) => void;
  /** Given what opens the menu: a picture in it takes the long press for itself. */
  children: (openMenu: () => void) => ReactNode;
}) {
  const { colors, chat: chrome, layout, metrics } = useTheme();
  const mine = msg.fromMe;
  const showAvatar = layout.avatarPosition !== 'hidden' && avatar && !mine;
  const bubbleRef = useRef<View>(null);
  const translateX = useSharedValue(0);

  const mineEnd = layout.myBubbleSide === 'right';
  // Mine aligns to myBubbleSide; theirs to the opposite.
  const alignEnd = mine ? mineEnd : !mineEnd;
  const checkOnLeft = layout.selectionCheckSide === 'left';

  const { id: msgId } = msg;
  useEffect(() => {
    if (!onBubble) return;
    onBubble(msgId, bubbleRef.current);
    return () => onBubble(msgId, null);
  }, [msgId, onBubble]);

  // Swipe right to reply — drag the bubble, release past the threshold.
  // Disabled in selection mode (taps toggle selection instead).
  const swipes = !!onReply && layout.swipeReply;
  const answer = () => onReply?.(msg);
  const pan = Gesture.Pan()
    .enabled(swipes)
    .activeOffsetX(14)
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      translateX.value = Math.min(Math.max(e.translationX, 0), 84);
    })
    .onEnd((e) => {
      if (e.translationX > REPLY_THRESHOLD) runOnJS(answer)();
      translateX.value = withSpring(0, { damping: 18, stiffness: 220 });
    });

  const swipeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));
  // The row lights up and fades when a quote brings it into view.
  const flashLevel = useSharedValue(0);
  useEffect(() => {
    if (!flash) return;
    flashLevel.value = withSequence(withTiming(1, { duration: 180 }), withDelay(700, withTiming(0, { duration: 600 })));
  }, [flash, flashLevel]);
  const flashStyle = useAnimatedStyle(() => ({ opacity: flashLevel.value }));

  const replyIconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [12, REPLY_THRESHOLD], [0, 1], Extrapolation.CLAMP),
    transform: [
      { scale: interpolate(translateX.value, [12, REPLY_THRESHOLD], [0.4, 1], Extrapolation.CLAMP) },
    ],
  }));

  const handleLongPress = () => {
    if (msg.deletedAt || !onOpenMenu) return;
    // On the page, not in the window: on Android the window starts under the
    // status bar, and the copy in the menu stood that much above its bubble.
    bubbleRef.current?.measure((_x, _y, width, height, x, y) => {
      if (width > 0 && height > 0) {
        onOpenMenu({ msg, rect: { x, y, width, height }, mine });
      }
    });
  };

  const { onToggle } = selection ?? {};
  const toggle = onToggle ? () => onToggle(msg.id) : undefined;
  const selectCheck = selection ? (
    <View style={styles.selectCheck}>
      {toggle ? (
        <Ionicons
          name={selection.selected ? 'checkmark-circle' : 'ellipse-outline'}
          size={22}
          color={selection.selected ? colors.primary : colors.textMuted}
        />
      ) : null}
    </View>
  ) : null;

  const avatarNode = showAvatar ? (
    msg.isLastInGroup ? (
      <Pressable
        disabled={!onSenderPress || !msg.senderId}
        onPress={() => msg.senderId && onSenderPress?.(msg.senderId)}
        accessibilityRole="button"
        accessibilityLabel={msg.senderName}
      >
        <Avatar
          uri={msg.senderAvatarUri}
          id={msg.senderId}
          username={msg.senderName}
          size={styles.senderAvatar.width}
        />
      </Pressable>
    ) : (
      <View style={styles.senderAvatarSpacer} />
    )
  ) : null;

  return (
    <GestureDetector gesture={pan}>
      <Pressable
        onPress={toggle}
        style={[
          styles.bubbleRow,
          {
            justifyContent: alignEnd ? 'flex-end' : 'flex-start',
            marginBottom: wide ? Math.max(metrics.rowGap, WIDE_GAP) : msg.isLastInGroup ? metrics.rowGap : metrics.groupedGap,
          },
          selection && styles.bubbleRowSelectable,
          selection?.selected &&
            layout.selectionHighlight && {
              backgroundColor: chrome.selectionBg || `${colors.primary}14`,
            },
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: `${colors.primary}40` }, flashStyle]}
        />
        {checkOnLeft ? selectCheck : null}
        {layout.avatarPosition !== 'right' ? avatarNode : null}

        <Animated.View
          style={[
            styles.bubbleGroup,
            {
              alignItems: alignEnd ? 'flex-end' : 'flex-start',
              maxWidth: `${metrics.maxWidthPct}%`,
            },
            wide && styles.wide,
            swipeStyle,
          ]}
        >
          {/* Swipe-to-reply icon — revealed as the bubble slides right */}
          {layout.swipeReply && (swipes || selection) ? (
            <Animated.View style={[styles.swipeReplyIcon, replyIconStyle]} pointerEvents="none">
              <View style={[styles.swipeReplyCircle, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name="arrow-undo" size={15} color={colors.primary} />
              </View>
            </Animated.View>
          ) : null}

          <Pressable
            ref={bubbleRef}
            onLongPress={selection ? undefined : handleLongPress}
            // With nothing to open in it, the tap is a way out of the keyboard.
            onPress={selection ? toggle : tapOpensMenu ? handleLongPress : closeKeyboard}
            delayLongPress={260}
            style={box}
          >
            {children(handleLongPress)}
          </Pressable>

          {reactions.length > 0 ? (
            <View style={[styles.reactions, bare && styles.reactionsUnder]}>
              <ReactionPills reactions={reactions} onReact={(emoji) => onReact?.(msg.id, emoji)} />
            </View>
          ) : null}
        </Animated.View>

        {layout.avatarPosition === 'right' ? avatarNode : null}
        {!checkOnLeft ? selectCheck : null}
      </Pressable>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  bubbleRow: {
    flexDirection: 'row',
    marginBottom: 6,
    alignItems: 'flex-end',
    gap: 6,
  },
  wide: { width: '100%', maxWidth: WIDE_MAX },
  bubbleGroup: { alignItems: 'flex-start', maxWidth: '82%' },
  swipeReplyIcon: {
    position: 'absolute',
    left: -44,
    top: 0,
    bottom: 0,
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swipeReplyCircle: {
    width: 34,
    height: 34,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  senderAvatar: {
    width: 26,
    height: 26,
    borderRadius: Radii.pill,
  },
  senderAvatarSpacer: { width: 26 },
  // ── Selection mode ──────────────────────────────────────────────────────────
  bubbleRowSelectable: { paddingLeft: 4, paddingRight: 4, borderRadius: Radii.md },
  selectCheck: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  // At the start of the bubble: the time is at its end.
  reactions: { alignSelf: 'flex-start' },
  reactionsUnder: { marginTop: REACTION_OVERLAP + 4 },
});
