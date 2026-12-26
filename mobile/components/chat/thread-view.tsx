import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState, type ReactElement, type ReactNode, type Ref } from 'react';
import { FlatList, Pressable, StyleSheet, View, type FlatListProps, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WIDE_MARGIN } from '@/components/chat/bubble-box';
import { ChatWallpaper } from '@/components/chat/chat-wallpaper';
import { useBar } from '@/components/chat/thread-header';
import { DayPill } from '@/components/chat/day-pill';
import { AwayOnTap, KeyboardLift, THREAD_DRAG, useDock } from '@/components/chat/keyboard-lift';
import { SendEntrance, useThreadSlide } from '@/components/chat/send-entrance';
import { threadStyles as styles } from '@/components/chat/thread-styles';
import { GlassSurface } from '@/components/ui/glass-surface';
import { KEEP_KEYBOARD } from '@/components/ui/keyboard-away';
import { Text } from '@/components/ui/text';
import { Radii, Shadows, Sizes, Spacing, Typography } from '@/constants/theme';
import type { ThreadMessage } from '@/data/bubble-layout';
import { rowKey } from '@/data/land-sent';
import { unreadOf } from '@/data/chat-wears';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** The headers are all as tall: measured once, the next conversation opens in place. */
let lastHeader = 0;

/**
 * A conversation as it is drawn everywhere: the header floats over it, the
 * messages go under what is being written, the newest is at the bottom and
 * where it opens, and each day says its name.
 *
 * What a message looks like is the caller's (`draw`), and so is what is under
 * them (`bar`): a field, or why there is none.
 */
export function ThreadView({
  header,
  bar,
  messages,
  draw,
  first,
  empty,
  over,
  listRef,
  onLatest,
  wide,
  ...list
}: {
  header: ReactNode;
  bar?: ReactNode;
  /** Oldest first, grouped. */
  messages: ThreadMessage[];
  draw: (msg: ThreadMessage) => ReactElement;
  /** Before the first message. */
  first?: ReactElement | null;
  /** Instead of the messages: loading, or what went wrong. */
  empty?: ReactNode;
  /** Over the messages, given how far down the header comes and how far up the bar does. */
  over?: (room: { top: number; bottom: number }) => ReactNode;
  listRef?: Ref<FlatList<ThreadMessage>>;
  /** Back down to the newest: with it, there is a button for that once the reader is far up. */
  onLatest?: () => void;
  /** Its bubbles go from side to side. */
  wide?: boolean;
} & Pick<
  FlatListProps<ThreadMessage>,
  'onEndReached' | 'onViewableItemsChanged' | 'viewabilityConfig' | 'onScrollToIndexFailed'
>) {
  const { colors, chat, layout } = useTheme();
  const headBar = useBar();
  const unread = unreadOf(chat, colors);
  const insets = useSafeAreaInsets();
  const dock = useDock();
  const slide = useThreadSlide();
  const [openedAt] = useState(() => Date.now());
  const [top, setTop] = useState(lastHeader);
  const [bottom, setBottom] = useState(0);
  const newest = useMemo(() => [...messages].reverse(), [messages]);

  /** The newest one when the reader went up: what came after it was not seen. */
  const [upFrom, setUpFrom] = useState<string | null>(null);
  const unseen = upFrom ? Math.max(0, newest.findIndex((m) => rowKey(m) === upFrom)) : 0;
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const up = e.nativeEvent.contentOffset.y > FAR_UP;
    if (up !== (upFrom !== null)) setUpFrom(up && newest[0] ? rowKey(newest[0]) : null);
  };

  const renderItem = useCallback(
    ({ item }: { item: ThreadMessage }) => (
      <Animated.View style={slide.style}>
        {item.dayStart ? <DayPill at={item.dayStart} /> : null}
        <SendEntrance id={item.id} mine={item.fromMe} sentAt={item.sentAt} openedAt={openedAt} shift={slide.shift}>
          {draw(item)}
        </SendEntrance>
      </Animated.View>
    ),
    [draw, openedAt, slide],
  );

  return (
    <View style={[styles.thread, { backgroundColor: colors.background }]}>
      <StatusBar style={headBar.light ? 'light' : 'dark'} />
      <View
        style={[styles.headerFloat, { paddingTop: insets.top }]}
        onLayout={(e) => {
          lastHeader = e.nativeEvent.layout.height;
          setTop(lastHeader);
        }}
      >
        <GlassSurface color={headBar.ground} least={headBar.least} style={FILL} pointerEvents="none" overText />
        {header}
      </View>
      <KeyboardLift inset={insets.bottom} bar={bottom} dock={dock} backdrop={<ChatWallpaper />}>
        <AwayOnTap dock={dock} top={top} bottom={bottom} style={styles.thread}>
          {empty ? (
            <View style={[styles.thread, { paddingTop: top, paddingBottom: bottom }]}>{empty}</View>
          ) : (
            <FlatList
              ref={listRef}
              inverted
              data={newest}
              keyExtractor={rowKey}
              renderItem={renderItem}
              keyboardDismissMode={THREAD_DRAG}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={10}
              maxToRenderPerBatch={4}
              updateCellsBatchingPeriod={80}
              windowSize={7}
              onEndReachedThreshold={0.5}
              scrollEventThrottle={64}
              onScroll={onLatest ? onScroll : undefined}
              // Upside down, the end of the list is the top of the thread.
              contentContainerStyle={[styles.threadContent, wide && own.wide, { paddingTop: bottom + Spacing.sm, paddingBottom: top + Spacing.md }]}
              ListFooterComponent={first}
              {...list}
            />
          )}
          {over?.({ top, bottom })}
          {onLatest && upFrom && !empty ? (
            <Pressable
              onPress={onLatest}
              style={({ pressed }) => [
                own.latest,
                Shadows.sm,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border, bottom: bottom + Spacing.sm },
                pressed && own.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={unseen > 0 ? t('chat.to_latest_new', { count: unseen }) : t('chat.to_latest')}
            >
              <Ionicons name="chevron-down" size={22} color={colors.text} />
              {unseen > 0 ? (
                <View style={[own.unseen, { backgroundColor: unread.ground }]}>
                  <Text style={[own.unseenText, { color: unread.ink }]}>{unseen}</Text>
                </View>
              ) : null}
            </Pressable>
          ) : null}
        </AwayOnTap>
        <View
          onLayout={(e) => setBottom(e.nativeEvent.layout.height)}
          style={[styles.composerWrap, { marginTop: -bottom, paddingBottom: insets.bottom }]}
          {...KEEP_KEYBOARD}
        >
          {layout.composerStyle === 'flat' && bar ? (
            <GlassSurface color={chat.composerBg || colors.surfaceMuted} style={FILL} pointerEvents="none" />
          ) : null}
          {bar}
        </View>
      </KeyboardLift>
    </View>
  );
}

/** About a screen up: before that, the newest is a flick away. */
const FAR_UP = 600;

const own = StyleSheet.create({
  latest: {
    position: 'absolute',
    right: Spacing.md,
    width: Sizes.hitTarget,
    height: Sizes.hitTarget,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  wide: { paddingHorizontal: WIDE_MARGIN },
  unseen: { position: 'absolute', top: -8, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  unseenText: { ...Typography.micro, fontWeight: '700' },
});

const FILL = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;
