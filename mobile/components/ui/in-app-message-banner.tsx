import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InboxPerson } from '@/components/inbox/person';
import { Avatar } from '@/components/ui/avatar';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { getCachedChat } from '@/data/chat-store';
import {
  dismissBanner,
  holdBanner,
  openMiniChat,
  scheduleHide,
  useMessageBanner,
  type Banner,
} from '@/data/in-app-banner';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** How far a drag goes before it counts: up closes, down opens. */
const DRAG = 36;

/** It settles into place and stops there: no overshoot, no bounce. */
const EASE = { duration: 320, easing: Easing.bezier(0.22, 1, 0.36, 1) };
function settleIn() {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: -28 }] },
    animations: { opacity: withTiming(1, { duration: 200 }), transform: [{ translateY: withTiming(0, EASE) }] },
  };
}
function liftOut() {
  'worklet';
  const go = { duration: 200, easing: Easing.in(Easing.quad) };
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
    animations: { opacity: withTiming(0, go), transform: [{ translateY: withTiming(-28, go) }] },
  };
}

/**
 * The app's own banner for a message from another conversation, with the
 * app open (#656). It settles in under the status bar, closes by itself or
 * when pushed up, and opens the mini chat when tapped or pulled down: the
 * screen underneath stays where it was.
 */
export function InAppMessageBanner() {
  const banner = useMessageBanner();
  if (!banner) return null;
  // Keyed on the conversation: another one slides in afresh, more from the
  // same one updates in place.
  return <BannerCard key={banner.id} banner={banner} />;
}

function open(banner: Banner) {
  if (banner.notice.app) {
    dismissBanner();
    router.push({ pathname: '/inbox/[id]', params: { id: banner.notice.chatId } });
    return;
  }
  const chat = getCachedChat(banner.notice.chatId);
  const isGroup = chat?.type === 'group';
  openMiniChat({
    chatId: banner.notice.chatId,
    name: isGroup ? chat?.title || banner.notice.groupTitle || banner.notice.senderName : chat?.title || banner.notice.senderName,
    avatarUri: isGroup ? chat?.avatar_url : banner.notice.senderAvatar || chat?.avatar_url,
    isGroup,
    peerUserId: chat?.peer_user_id ?? (isGroup ? undefined : banner.notice.senderId),
  });
}

function BannerCard({ banner }: { banner: Banner }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const y = useSharedValue(0);
  const { notice, count } = banner;
  const group = notice.groupTitle;

  const pan = Gesture.Pan()
    .onBegin(() => {
      runOnJS(holdBanner)();
    })
    .onUpdate((e) => {
      // Up follows the finger; down resists, it only has to hint at opening.
      y.value = e.translationY < 0 ? e.translationY : e.translationY * 0.35;
    })
    .onEnd((e) => {
      if (e.translationY < -DRAG || e.velocityY < -600) {
        runOnJS(dismissBanner)();
      } else if (e.translationY > DRAG || e.velocityY > 600) {
        runOnJS(open)(banner);
      } else {
        y.value = withTiming(0, EASE);
        runOnJS(scheduleHide)();
      }
    });
  const tap = Gesture.Tap().onEnd(() => {
    runOnJS(open)(banner);
  });
  const gesture = Gesture.Exclusive(pan, tap);

  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  return (
    <Animated.View
      entering={settleIn}
      exiting={liftOut}
      pointerEvents="box-none"
      style={[styles.wrap, { top: insets.top + Spacing.xs }]}
    >
      <GestureDetector gesture={gesture}>
        <Animated.View
          style={[styles.card, { borderColor: colors.border }, moved]}
          accessibilityRole="button"
          accessibilityLabel={`${notice.title}: ${notice.body}`}
          accessibilityHint={t('mini_chat.banner_hint')}
        >
          <SheetGlass color={colors.surface} />
          <View style={styles.row}>
            {notice.app ? (
              <InboxPerson id={notice.chatId} name={notice.senderName} app={notice.app} size={40} />
            ) : (
              <Avatar uri={notice.senderAvatar} id={notice.senderId ?? notice.chatId} username={notice.senderName} size={40} />
            )}
            <View style={styles.text}>
              <View style={styles.titleRow}>
                <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                  {group ? t('mini_chat.in_group', { name: notice.senderName, group }) : notice.title}
                </Text>
                {count > 1 ? (
                  <View style={[styles.count, { backgroundColor: colors.primary }]}>
                    <Text style={[styles.countText, { color: colors.onPrimary }]}>{count > 99 ? '99+' : count}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.body, { color: colors.textSecondary }]} numberOfLines={1}>
                {notice.body}
              </Text>
            </View>
          </View>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    zIndex: 10000,
    elevation: 24,
  },
  card: {
    borderRadius: Radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xs,
    gap: Spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  text: { flex: 1, gap: Spacing.xxs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  title: { ...Typography.bodyStrong, flex: 1 },
  body: { ...Typography.callout },
  count: { minWidth: 20, height: 20, borderRadius: Radii.pill, paddingHorizontal: Spacing.xs, alignItems: 'center', justifyContent: 'center' },
  countText: { ...Typography.micro, fontWeight: '700' },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: Radii.pill },
});
