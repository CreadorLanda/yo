import Ionicons from '@expo/vector-icons/Ionicons';
import {
  createMaterialTopTabNavigator,
  type MaterialTopTabBarProps,
} from '@react-navigation/material-top-tabs';
import { router, withLayoutContext, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Animated, AppState, Platform, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useEffect, useState } from 'react';
import Reanimated, { useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { badgeKind, VerificationBadge } from '@/components/ui/verification-badge';
import { AppIcon } from '@/components/ui/app-icon';
import { AppleGlass, appleGlass } from '@/components/ui/apple-glass';
import { GlassSurface } from '@/components/ui/glass-surface';
import { LiquidBackdrop } from '@/components/ui/liquid-backdrop';
import { SystemTabBar, useTabPictures } from '@/components/ui/system-tab-bar';
import { pressTab } from '@/components/ui/tab-press';
import { tabTrack } from '@/components/ui/tab-track';
import { Text } from '@/components/ui/text';
import { Radii, Shadows, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTitleGone } from '@/data/tab-scroll';
import type { IconSlot } from '@/data/theme-icons';
import { isLiquidLayout, SCREEN_VEIL, withAlpha } from '@/data/theme-model';
import { refreshActivity, useActivity } from '@/data/activity-store';
import { refreshOwnBadge, useProfile } from '@/data/profile-store';
import { refreshMissedCalls, useUnreadMissedCalls } from '@/data/call-missed-store';
import { useCurrentUser } from '@/data/auth-store';
import { subscribeToCallEnded } from '@/data/incoming-call';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const { Navigator } = createMaterialTopTabNavigator();
const MaterialTopTabs = withLayoutContext(Navigator);

export default function TabLayout() {
  const { colors, isDark, layout } = useTheme();
  const profile = useProfile();
  const user = useCurrentUser();
  const unreadMissedCalls = useUnreadMissedCalls();

  useEffect(() => {
    if (!user?.id) return;
    void refreshMissedCalls(user.id);
    // The activity tab's badge has to be right before anyone opens it (#547).
    void refreshActivity();
    void refreshOwnBadge();
    const unsubscribeFromCallEnded = subscribeToCallEnded(() => {
      void refreshMissedCalls(user.id);
    });
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshMissedCalls(user.id);
        void refreshActivity();
        void refreshOwnBadge();
      }
    });
    return () => {
      sub.remove();
      unsubscribeFromCallEnded();
    };
  }, [user?.id]);

  // Liquid overrides the header style: the flow has to run behind the header
  // as well as the list, or the screen reads as a lid on a lava lamp.
  const liquid = isLiquidLayout(layout);

  // headerStyle from theme packs (GB-style): brand | minimal | colored
  const headerBg = liquid
    ? 'transparent'
    : layout.headerStyle === 'minimal'
      ? colors.background
      : layout.headerStyle === 'colored'
        ? colors.primary
        : isDark
          ? colors.surface
          : colors.primary;
  const headerFg =
    liquid || layout.headerStyle === 'minimal'
      ? colors.text
      : layout.headerStyle === 'colored' || !isDark
        ? colors.onPrimary
        : colors.text;
  const headerMuted =
    liquid || layout.headerStyle === 'minimal'
      ? colors.textMuted
      : layout.headerStyle === 'colored' || !isDark
        ? 'rgba(255,255,255,0.65)'
        : colors.textMuted;
  const indicatorColor =
    liquid || layout.headerStyle === 'minimal' || isDark ? colors.primary : colors.onPrimary;

  // Where the switcher sits, and what it shows. Both were theme knobs the
  // creator has always offered and nothing ever read — a person could set the
  // tab bar to the bottom and watch it stay exactly where it was.
  const tabsAtBottom = layout.tabBarPosition === 'bottom';
  const showLabels = layout.tabBarLabels !== 'icons';
  const showIcons = layout.tabBarLabels !== 'labels';

  // The status bar follows the header, not the scheme: a minimal header in
  // light mode is pale, and white status icons on it disappear.
  const statusStyle = headerFg === colors.text ? (isDark ? 'light' : 'dark') : 'light';

  const [tab, setTab] = useState<string>('index');
  const onPage = headerFg === colors.text;

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: liquid ? colors.background : headerBg }]}
      // The bottom bar pads itself for the home indicator, so its own
      // surface runs to the edge instead of stopping above a strip of header
      // colour.
      edges={['top']}
    >
      <StatusBar style={statusStyle} />
      {liquid ? (
        <LiquidBackdrop
          tint={colors.primary}
          accent={colors.info}
          base={colors.background}
          dark={isDark}
        />
      ) : null}
      {/* The colours of the ground stay, and give way to what is written over them. */}
      {liquid ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colors.background, SCREEN_VEIL) }]} /> : null}

      <View style={[styles.header, { backgroundColor: headerBg }]}>
        <View style={styles.brandRow}>
          <Pressable
            onPress={() => router.push('/profile')}
            hitSlop={8}
            accessibilityLabel={t('profile.title')}
          >
            <Avatar
              uri={profile.avatarUri}
              username={profile.username}
              size={Sizes.headerAvatar}
              style={[
                styles.headerAvatar,
                {
                  borderColor:
                    headerFg === colors.text ? colors.border : 'rgba(255,255,255,0.35)',
                },
              ]}
            />
          </Pressable>
          {/* Everybody sees it beside their name, and here it is for them. */}
          <VerificationBadge kind={badgeKind(profile)} name={profile.name} size={20} style={styles.ownBadge} />
          <SmallTitle tab={tab} color={headerFg} />
        </View>
        <View style={styles.headerActions}>
          {/* The chats have a field for it. */}
          {tab === 'index' ? null : (
            <HeaderButton onPage={onPage} to="/search" label={t('common.search')}>
              <AppIcon slot="search" size={21} color={headerFg} />
            </HeaderButton>
          )}
          <HeaderButton onPage={onPage} to="/play" label={t('play.title')}>
            <Ionicons name="game-controller-outline" size={23} color={headerFg} />
          </HeaderButton>
          <HeaderButton
            onPage={onPage}
            to="/calls"
            count={unreadMissedCalls}
            label={
              unreadMissedCalls > 0
                ? t(unreadMissedCalls === 1 ? 'calls.unread_indicator_one' : 'calls.unread_indicator', {
                    count: unreadMissedCalls,
                  })
                : t('calls.title')
            }
          >
            <AppIcon slot="calls" size={22} color={headerFg} />
          </HeaderButton>
          <HeaderButton onPage={onPage} to="/settings" label={t('settings.title')}>
            <AppIcon slot="settings" size={21} color={headerFg} />
          </HeaderButton>
        </View>
      </View>

      <MaterialTopTabs
        screenListeners={{ state: (e) => { const s = (e.data as { state: { index: number; routes: { name: string }[] } }).state; setTab(s.routes[s.index].name); } }}
        tabBarPosition={tabsAtBottom ? 'bottom' : 'top'}
        // At the bottom the strip becomes a navigation bar: the swipeable
        // pager stays, but an underline in the gesture area is not how
        // anybody expects bottom navigation to look.
        tabBar={
          tabsAtBottom
            ? (props: MaterialTopTabBarProps) => (
                liquid ? (
                  <LiquidBar {...props} showLabels={showLabels} showIcons={showIcons} />
                ) : (
                  <BottomNavBar {...props} showLabels={showLabels} showIcons={showIcons} />
                )
              )
            : undefined
        }
        screenOptions={{
          sceneStyle: { backgroundColor: liquid ? 'transparent' : colors.background },
          tabBarStyle: [
            styles.tabBar,
            {
              backgroundColor: headerBg,
              borderBottomWidth: liquid ? 0 : StyleSheet.hairlineWidth,
              borderBottomColor: colors.divider,
            },
          ],
          tabBarIndicatorStyle: [styles.indicator, { backgroundColor: indicatorColor }],
          tabBarLabelStyle: styles.tabLabel,
          tabBarActiveTintColor: headerFg,
          tabBarInactiveTintColor: headerMuted,
          tabBarPressColor:
            headerFg === colors.text ? withAlpha(colors.text, 0.06) : 'rgba(255,255,255,0.12)',
          tabBarShowLabel: showLabels,
          tabBarShowIcon: showIcons,
          swipeEnabled: true,
          animationEnabled: true,
          lazy: false,
          lazyPreloadDistance: 2,
        }}
      >
        <MaterialTopTabs.Screen
          name="index"
          options={{
            title: t('tabs.chats'),
            tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => <AppIcon slot="chats" size={23} color={color} full={focused} />,
          }}
        />
        <MaterialTopTabs.Screen
          name="stories"
          options={{
            title: t('tabs.stories'),
            tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => <AppIcon slot="stories" size={23} color={color} full={focused} />,
          }}
        />
        <MaterialTopTabs.Screen
          name="explore"
          options={{
            title: t('tabs.discover'),
            tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => <AppIcon slot="discover" size={23} color={color} full={focused} />,
          }}
        />
        <MaterialTopTabs.Screen
          name="activity"
          options={{
            title: t('tabs.activity'),
            tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => <ActivityTabIcon color={color} full={focused} />,
          }}
        />
      </MaterialTopTabs>
    </SafeAreaView>
  );
}

/** The activity tab's bell, with how many entries are unread (#547). */
function ActivityTabIcon({ color, full }: { color: string; full: boolean }) {
  const { colors } = useTheme();
  const { unread } = useActivity();
  return (
    <View>
      <AppIcon slot="activity" size={23} color={color} full={full} />
      {unread > 0 ? (
        <View style={[styles.missedBadge, { backgroundColor: colors.danger, borderColor: colors.surface }]}>
          <Text style={[styles.missedBadgeText, { color: colors.onPrimary }]}>{unread > 9 ? '9+' : unread}</Text>
        </View>
      ) : null}
    </View>
  );
}

function BottomNavBar({
  state,
  descriptors,
  navigation,
  position,
  showLabels,
  showIcons,
}: MaterialTopTabBarProps & { showLabels: boolean; showIcons: boolean }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const itemW = width / state.routes.length;
  const track = showIcons ? tabTrack(state.routes.length, itemW, 1.25) : null;

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={[
        styles.bottomBar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.divider,
          paddingBottom: insets.bottom,
        },
      ]}
      accessibilityRole="tablist"
    >
      {/* One pill for the whole bar, on the pager's own position: it goes with
          the finger from tab to tab instead of appearing under the next. */}
      {track ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.bottomItem,
            styles.bottomMark,
            {
              width: itemW,
              transform: [{ translateX: position.interpolate({ inputRange: track.inputRange, outputRange: track.shift }) }],
            },
          ]}
        >
          <Animated.View
            style={[
              styles.bottomPill,
              {
                backgroundColor: withAlpha(colors.primary, 0.14),
                transform: [{ scaleX: position.interpolate({ inputRange: track.inputRange, outputRange: track.stretch }) }],
              },
            ]}
          />
          {/* Holds the room of a label, so the pill stands level with the icons. */}
          {showLabels ? <Text style={styles.bottomLabel}> </Text> : null}
        </Animated.View>
      ) : null}
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const { options } = descriptors[route.key];
        const label = typeof options.title === 'string' ? options.title : route.name;
        const color = focused ? colors.primary : colors.textSecondary;

        const onPress = () => pressTab(navigation as never, route, focused);

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            style={styles.bottomItem}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
          >
            {showIcons ? (
              <View
                style={[
                  styles.bottomPill,
                  // Until the bar is measured.
                  focused && !track && { backgroundColor: withAlpha(colors.primary, 0.14) },
                ]}
              >
                {options.tabBarIcon?.({ focused, color })}
              </View>
            ) : null}
            {showLabels ? (
              <Text
                style={[
                  styles.bottomLabel,
                  { color: colors.text },
                  focused && styles.bottomLabelActive,
                ]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.15}
              >
                {label}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * On the page itself (`onPage`) each button is a round of its own that stands off it: the glass of iOS 26 under
 * Liquid, a lifted face elsewhere. On a painted header it lies on the paint.
 */
function HeaderButton({ onPage, to, label, count = 0, children }: { onPage: boolean; to: Href; label: string; count?: number; children: React.ReactNode }) {
  const { colors, isDark, layout } = useTheme();
  const glass = appleGlass && isLiquidLayout(layout);
  const face = onPage && !glass && [Shadows.float, { backgroundColor: isDark ? colors.surfaceElevated : colors.surface }, isDark && { borderWidth: 1, borderColor: withAlpha(colors.text, 0.12) }];
  return (
    <Pressable hitSlop={4} style={[styles.iconBtn, face]} onPress={() => router.push(to)} accessibilityLabel={label}>
      {/* The icon lies in the glass, which feels the finger only on what it holds. */}
      {glass ? <AppleGlass isInteractive style={styles.iconBtn}>{children}</AppleGlass> : children}
      {/* The count reaches past the round, so it is not in the glass, which may cut it. */}
      {count > 0 ? (
        <View pointerEvents="none" style={[styles.missedBadge, styles.headerBadge, { backgroundColor: colors.danger, borderColor: colors.surface }]}>
          <Text style={[styles.missedBadgeText, { color: colors.onPrimary }]}>{count > 9 ? '9+' : count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** The name of the tab in small, once the large one has gone up with the list. */
function SmallTitle({ tab, color }: { tab: string; color: string }) {
  const gone = useTitleGone(tab);
  const name = { index: 'tabs.chats', stories: 'tabs.stories', explore: 'tabs.discover' }[tab];
  const seen = useDerivedValue(() => withTiming(gone ? 1 : 0, { duration: 180 }));
  const style = useAnimatedStyle(() => ({ opacity: seen.value, transform: [{ translateY: (1 - seen.value) * 8 }] }));
  return name ? (
    <Reanimated.View style={[styles.small, style]} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
      <Text style={[styles.smallText, { color }]} numberOfLines={1}>{t(name)}</Text>
    </Reanimated.View>
  ) : null;
}

const TAB_ICONS = { index: 'chats', stories: 'stories', explore: 'discover', activity: 'activity' } as const satisfies Record<string, IconSlot>;
const TAB_SLOTS = Object.values(TAB_ICONS);

/** Under Liquid: the bar of iOS 26 itself where the phone has it, whose glass goes with the finger, and ours elsewhere. */
function LiquidBar(props: MaterialTopTabBarProps & { showLabels: boolean; showIcons: boolean }) {
  const { state, descriptors, navigation, showLabels, showIcons } = props;
  const pictures = useTabPictures(TAB_SLOTS);
  const { unread } = useActivity();
  // Icons that are not of a set, or a bar of words alone, are drawn by us.
  if (!pictures || !showIcons) return <LiquidNavBar {...props} />;
  const items = state.routes.map((route) => {
    const slot = TAB_ICONS[route.name as keyof typeof TAB_ICONS];
    const { title = route.name } = descriptors[route.key].options;
    return {
      ...pictures[TAB_SLOTS.indexOf(slot)],
      name: title,
      title: showLabels ? title : '',
      ...(slot === 'activity' && unread > 0 ? { badge: unread > 9 ? '9+' : String(unread) } : {}),
    };
  });
  return <SystemTabBar items={items} selected={state.index} onPick={(index) => pressTab(navigation as never, state.routes[index], state.index === index)} />;
}

/**
 * The bottom bar as a floating sheet of glass.
 *
 * The selection is one shape that travels, driven by the pager's own
 * position, so it follows a swipe under the finger rather than jumping when
 * the swipe ends. Halfway between two tabs it stretches, the way a drop of
 * liquid elongates as it is pulled, and settles back to its width when it
 * arrives.
 */
function LiquidNavBar({
  state,
  descriptors,
  navigation,
  position,
  showLabels,
  showIcons,
}: MaterialTopTabBarProps & { showLabels: boolean; showIcons: boolean }) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);

  const count = state.routes.length;
  const itemW = width > 0 ? (width - CAPSULE_PAD * 2) / count : 0;

  const track = tabTrack(count, itemW, 1.32);

  return (
    <View
      style={[styles.liquidWrap, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}
      accessibilityRole="tablist"
      pointerEvents="box-none"
    >
      <Capsule>
        <View
          style={styles.capsuleRow}
          onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        >
          {track ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.liquidIndicator,
                {
                  width: itemW,
                  backgroundColor: withAlpha(colors.text, isDark ? 0.14 : 0.07),
                  transform: [
                    { translateX: position.interpolate({ inputRange: track.inputRange, outputRange: track.shift }) },
                    { scaleX: position.interpolate({ inputRange: track.inputRange, outputRange: track.stretch }) },
                  ],
                },
              ]}
            />
          ) : null}

          {state.routes.map((route, index) => {
            const focused = state.index === index;
            const { options } = descriptors[route.key];
            const label = typeof options.title === 'string' ? options.title : route.name;

            const onPress = () => pressTab(navigation as never, route, focused);

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                style={styles.liquidItem}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={label}
              >
                {showIcons
                  ? options.tabBarIcon?.({
                      focused,
                      color: focused ? colors.primary : colors.text,
                    })
                  : null}
                {showLabels ? (
                  <Text
                    style={[
                      styles.bottomLabel,
                      { color: colors.text },
                      focused && styles.bottomLabelActive,
                    ]}
                    numberOfLines={1}
                  maxFontSizeMultiplier={1.15}
                  >
                    {label}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </Capsule>
    </View>
  );
}

/** The glass of the bar: that of iOS 26 where the phone has it, and our own elsewhere. */
function Capsule({ children }: { children: React.ReactNode }) {
  const { colors, isDark } = useTheme();
  if (appleGlass) return <AppleGlass style={styles.capsule}>{children}</AppleGlass>;
  return (
    <View style={[styles.capsuleLift, Shadows.float]}>
      <GlassSurface
        color={isDark ? colors.surfaceElevated : colors.surface}
        // Android draws no blur here, so there the colour does the work.
        least={Platform.OS === 'android' ? 0.86 : 0.5}
        style={[styles.capsule, styles.capsuleEdge, { borderColor: withAlpha(colors.text, 0.08) }]}
      >
        {children}
        {/* The lit rim along the top edge, what makes a translucent panel
            read as a thickness of glass instead of a tinted hole. */}
        <View
          pointerEvents="none"
          style={[styles.capsuleRim, { backgroundColor: withAlpha('#FFFFFF', 0.28) }]}
        />
      </GlassSurface>
    </View>
  );
}

const CAPSULE_PAD = 6;

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  // Over the tabs, so that what its buttons cast is not cut where it ends.
  header: {
    zIndex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.lg,
    height: 60,
  },
  brandRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  headerAvatar: {
    width: Sizes.headerAvatar,
    height: Sizes.headerAvatar,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  // It goes with the picture, closer than the title does.
  ownBadge: { marginLeft: -Spacing.xs },
  small: { flexShrink: 1 },
  smallText: { ...Typography.name },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconBtn: {
    width: Sizes.hitTarget,
    height: Sizes.hitTarget,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missedBadge: {
    position: 'absolute',
    top: -7,
    right: -9,
    minWidth: 17,
    height: 17,
    borderRadius: Radii.pill,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  headerBadge: { top: 4, right: 2 },
  missedBadgeText: {
    ...Typography.micro,
    fontSize: 9,
    lineHeight: 11,
    fontWeight: '700',
  },
  tabBar: {
    elevation: 0,
    shadowOpacity: 0,
    borderBottomWidth: 0,
  },
  indicator: {
    height: 3,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  tabLabel: {
    ...Typography.label,
    fontSize: 14,
    textTransform: 'none',
  },

  bottomBar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bottomItem: {
    flex: 1,
    height: Sizes.tabBar,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  bottomMark: { position: 'absolute', left: 0, top: 0, flex: 0 },
  bottomPill: {
    width: 56,
    height: 30,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomLabel: {
    ...Typography.micro,
    fontWeight: '600',
  },
  bottomLabelActive: {
    fontWeight: '700',
  },

  // Over the list, which goes by under it.
  liquidWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.lg,
    backgroundColor: 'transparent',
  },
  capsuleLift: { borderRadius: Radii.pill },
  capsule: {
    height: Sizes.tabBar,
    borderRadius: Radii.pill,
  },
  capsuleEdge: { borderWidth: StyleSheet.hairlineWidth },
  capsuleRow: {
    flex: 1,
    flexDirection: 'row',
    padding: CAPSULE_PAD,
  },
  capsuleRim: {
    position: 'absolute',
    top: 0,
    left: Spacing.xl,
    right: Spacing.xl,
    height: StyleSheet.hairlineWidth,
  },
  liquidIndicator: {
    position: 'absolute',
    top: CAPSULE_PAD,
    bottom: CAPSULE_PAD,
    left: CAPSULE_PAD,
    borderRadius: Radii.pill,
  },
  liquidItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xxs,
  },
});
