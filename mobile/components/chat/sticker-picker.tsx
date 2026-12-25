import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { Dimensions, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { CustomEmojiPickerItem } from '@/components/chat/custom-emoji-picker-item';
import { Palette, Radii, Spacing, Typography } from '@/constants/theme';
import { CachedImage } from '@/components/ui/cached-image';
import { StickerSoundSheet } from '@/components/chat/sticker-sound-sheet';
import type { StickerDTO } from '@/data/api/stickers';
import { CUSTOM_WINKS_CAP, isVideoWink, type SavedWink } from '@/data/custom-wink';
import { deleteWink, useSavedWinks, winkFileUri } from '@/data/custom-wink-store';
import { appAlert } from '@/data/dialog-store';
import { WINKS, type WinkId } from '@/data/msn-fun';
import { buildStickerPickerSections, openingPage } from '@/data/sticker-picker-sections';
import { bootstrapStickers, useRecentStickers, useStickerPacks } from '@/data/sticker-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const COLUMNS = 4;
const RECENTS_TAB = '__recents__';
const FAVORITES_TAB = '__favorites__';
const CUSTOM_TAB = '__custom_emojis__';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Sticker tray for the composer.
 *
 * Layout follows the convention people already know: a grid of stickers
 * with a row of pack tabs pinned to the bottom, recents first. Animated
 * stickers play in the grid — expo-image decodes animated WebP natively,
 * so no extra runtime is needed.
 */
export const StickerPicker = memo(function StickerPicker({
  visible,
  onPick,
  height,
  docked,
  onWink,
  onCustomWink,
  onNudge,
}: {
  visible: boolean;
  onPick: (sticker: StickerDTO) => void;
  /** How tall it is, where it stands by itself. */
  height?: number;
  /** In the panel under a composer, which it fills: how much of it, at the end, is under the edge of the screen. */
  docked?: number;
  /** Send a wink (#126). Without it the winks tab is not shown. */
  onWink?: (wink: WinkId) => void;
  /** Send one of the person's own winks (#680). Without it they are not offered. */
  onCustomWink?: (wink: SavedWink) => void;
  /** Send a nudge. Absent where a nudge cannot go (groups, requests). */
  onNudge?: () => void;
}) {
  const { colors } = useTheme();
  // The winks tab sits beside the sticker tabs but is not a sticker page:
  // it replaces the pager while it is open, and any sticker tab brings the
  // pager back.
  const [funOpen, setFunOpen] = useState(false);
  const { packs, loaded } = useStickerPacks();
  const recents = useRecentStickers();
  const [chosenTab, setActiveTab] = useState<string | null>(null);
  const pagerRef = useRef<FlatList>(null);
  // The sticker whose sound is being added, listened to or removed (#462).
  const [soundFor, setSoundFor] = useState<StickerDTO | null>(null);

  useEffect(() => {
    if (visible) void bootstrapStickers();
  }, [visible]);

  /** Recent, favorite and custom emoji stay in named sections. */
  const pages = useMemo(
    () => buildStickerPickerSections(packs, recents, {
      recent: t('stickers.recent'),
      favorites: t('stickers.favorites'),
      custom: t('stickers.custom_emojis'),
    }),
    [packs, recents],
  );

  const activeTab = chosenTab ?? openingPage(pages);
  const index = Math.max(0, pages.findIndex((p) => p.id === activeTab));
  const width = Dimensions.get('window').width;
  const size = (width - Spacing.md * 2) / COLUMNS;

  // Keep the pager in step when a tab is tapped.
  useEffect(() => {
    if (!visible || funOpen) return;
    pagerRef.current?.scrollToIndex({ index, animated: true });
  }, [index, visible, funOpen]);

  const pick = (sticker: StickerDTO) => {
    // It is recent from now on, and the page does not change under the finger.
    setActiveTab(activeTab);
    onPick(sticker);
  };
  const pickTab = (tab: string) => {
    setFunOpen(false);
    setActiveTab(tab);
  };

  if (!visible) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(140)}
      style={docked === undefined ? [styles.sheet, { height, backgroundColor: colors.surfaceElevated }] : styles.docked}
    >
      {funOpen && onWink ? (
        <FunPanel onWink={onWink} onCustomWink={onCustomWink} onNudge={onNudge} below={docked} />
      ) : pages.every((p) => p.stickers.length === 0) ? (
        // Until they are read, "you have none" would not be true.
        <EmptyTray hasPacks={packs.length > 0} loaded={loaded} below={docked} />
      ) : (
        <FlatList
          ref={pagerRef}
          data={pages}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(p) => p.id}
          initialScrollIndex={index}
          getItemLayout={(_d, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={(e) => {
            const next = Math.round(e.nativeEvent.contentOffset.x / width);
            const page = pages[next];
            if (page && page.id !== activeTab) setActiveTab(page.id);
          }}
          renderItem={({ item: page }) => (
            <View style={{ width, flex: 1 }}>
              <Text style={docked === undefined ? [styles.sectionTitle, { color: colors.text }] : [styles.dockedTitle, { color: colors.textSecondary }]}>{page.label}</Text>
              {page.stickers.length === 0 ? (
                <EmptyTray
                  below={docked}
                  hasPacks={packs.length > 0}
                  loaded={loaded}
                  message={page.id === CUSTOM_TAB ? t('stickers.custom_empty') : page.id === FAVORITES_TAB ? t('stickers.favorites_empty') : undefined}
                  actionLabel={page.id === CUSTOM_TAB ? t('stickers.add_custom_emoji') : undefined}
                />
              ) : (
                <FlatList
                  data={page.stickers}
                  numColumns={COLUMNS}
                  keyExtractor={(s) => `${page.id}:${s.id}`}
                  contentContainerStyle={[styles.grid, { paddingBottom: Spacing.sm + (docked ?? 0) }]}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  renderItem={({ item }) => (
                    <StickerCell sticker={item} size={size} onPick={pick} onSound={setSoundFor} />
                  )}
                />
              )}
            </View>
          )}
        />
      )}

      {/* Pack tabs */}
      <View style={docked === undefined ? [styles.tabs, { borderTopColor: colors.divider, backgroundColor: colors.surface }] : styles.tabsOver}>
        {onWink ? (
          <TabButton
            active={funOpen}
            onPress={() => setFunOpen(true)}
            colors={colors}
            label={t('chat.wink_picker_title')}
          >
            <Ionicons name="sparkles-outline" size={20} color={funOpen ? colors.primary : colors.textMuted} />
          </TabButton>
        ) : null}
        <TabButton
          active={!funOpen && activeTab === RECENTS_TAB}
          onPress={() => pickTab(RECENTS_TAB)}
          colors={colors}
          label={t('stickers.recent')}
        >
          <Ionicons
            name="time-outline"
            size={20}
            color={!funOpen && activeTab === RECENTS_TAB ? colors.primary : colors.textMuted}
          />
        </TabButton>

        <TabButton
          active={!funOpen && activeTab === FAVORITES_TAB}
          onPress={() => pickTab(FAVORITES_TAB)}
          colors={colors}
          label={t('stickers.favorites')}
        >
          <Ionicons name="star-outline" size={20} color={!funOpen && activeTab === FAVORITES_TAB ? colors.primary : colors.textMuted} />
        </TabButton>

        <TabButton
          active={!funOpen && activeTab === CUSTOM_TAB}
          onPress={() => pickTab(CUSTOM_TAB)}
          colors={colors}
          label={t('stickers.custom_emojis')}
        >
          <Ionicons name="happy-outline" size={20} color={!funOpen && activeTab === CUSTOM_TAB ? colors.primary : colors.textMuted} />
        </TabButton>

        <FlatList
          data={packs.filter((p) => !p.is_favorites && !p.is_custom_emojis)}
          horizontal
          keyExtractor={(p) => p.id}
          showsHorizontalScrollIndicator={false}
          style={styles.tabList}
          renderItem={({ item }) => {
            const active = !funOpen && activeTab === item.id;
            const icon = item.tray_url ?? item.stickers?.[0]?.url;
            return (
              <TabButton active={active} onPress={() => pickTab(item.id)} colors={colors} label={item.name}>
                {icon ? (
                  <CachedImage
                    url={icon}
                    style={styles.tabIcon}
                    contentFit="contain"
                    transition={80}
                  />
                ) : (
                  <Ionicons
                    name="happy-outline"
                    size={20}
                    color={active ? colors.primary : colors.textMuted}
                  />
                )}
              </TabButton>
            );
          }}
        />

        <Pressable
          onPress={() => router.push('/stickers')}
          hitSlop={8}
          style={styles.tabAdd}
          accessibilityRole="button"
          accessibilityLabel={t('stickers.manage')}
        >
          <Ionicons name="add" size={22} color={colors.textSecondary} />
        </Pressable>
      </View>
      <StickerSoundSheet sticker={soundFor} onClose={() => setSoundFor(null)} />
    </Animated.View>
  );
});

/**
 * The winks tab (#126): the six winks as a grid, one tap sends, and the nudge
 * beside the title where a nudge can go. Below them, the winks the person
 * made (#680), with a tile to make one. Lives in the tray because a wink is
 * picked like a sticker is.
 */
function FunPanel({
  onWink,
  onCustomWink,
  onNudge,
  below = 0,
}: {
  onWink: (wink: WinkId) => void;
  onCustomWink?: (wink: SavedWink) => void;
  onNudge?: () => void;
  below?: number;
}) {
  const { colors } = useTheme();
  return (
    <ScrollView style={styles.fun} contentContainerStyle={[styles.funContent, { paddingBottom: Spacing.md + below }]} showsVerticalScrollIndicator={false}>
      <View style={styles.funHead}>
        <Text style={[styles.funTitle, { color: colors.text }]}>{t('chat.wink_picker_title')}</Text>
        {onNudge ? (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onNudge();
            }}
            style={({ pressed }) => [styles.nudgePill, { backgroundColor: colors.surfaceMuted }, pressed && { opacity: 0.6 }]}
            accessibilityRole="button"
            accessibilityLabel={t('chat.attach_nudge')}
          >
            <Ionicons name="pulse" size={16} color={colors.primary} />
            <Text style={[styles.nudgeText, { color: colors.text }]}>{t('chat.attach_nudge')}</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.funGrid}>
        {WINKS.map((wink) => {
          const name = t(`chat.wink_${wink.id}`);
          return (
            <Pressable
              key={wink.id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onWink(wink.id);
              }}
              style={({ pressed }) => [styles.funItem, pressed && { transform: [{ scale: 0.94 }], opacity: 0.85 }]}
              accessibilityRole="button"
              accessibilityLabel={`${t('chat.wink_label')}: ${name}`}
            >
              <View style={[styles.funTile, { backgroundColor: `${Palette.accent[wink.accent]}33` }]}>
                <Text style={styles.funEmoji}>{wink.emoji}</Text>
              </View>
              <Text style={[styles.funName, { color: colors.textSecondary }]} numberOfLines={1}>
                {name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {onCustomWink ? <MyWinks onSend={onCustomWink} /> : null}
    </ScrollView>
  );
}

/**
 * The person's own winks (#680), newest first, and the tile that makes one.
 * A tap sends; a long press offers to delete it from this phone.
 */
function MyWinks({ onSend }: { onSend: (wink: SavedWink) => void }) {
  const { colors } = useTheme();
  const winks = useSavedWinks();
  const full = winks.length >= CUSTOM_WINKS_CAP;

  const confirmDelete = (wink: SavedWink) => {
    Haptics.selectionAsync().catch(() => {});
    appAlert(t('winks.delete_title'), t('winks.delete_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('winks.delete'), style: 'destructive', onPress: () => deleteWink(wink.id) },
    ]);
  };

  return (
    <View style={styles.myWinks}>
      <Text style={[styles.funTitle, { color: colors.text }]}>{t('winks.mine')}</Text>
      <View style={styles.funGrid}>
        <Pressable
          onPress={() => (full ? appAlert(t('winks.full_title'), t('winks.full_body', { count: CUSTOM_WINKS_CAP })) : router.push('/winks/new'))}
          style={({ pressed }) => [styles.funItem, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel={t('winks.create')}
        >
          <View style={[styles.funTile, styles.addTile, { borderColor: colors.border }]}>
            <Ionicons name="add" size={26} color={colors.primary} />
          </View>
          <Text style={[styles.funName, { color: colors.textSecondary }]} numberOfLines={1}>
            {t('winks.create')}
          </Text>
        </Pressable>
        {winks.map((wink) => {
          const thumb = winkFileUri(wink, isVideoWink(wink.mime) ? 'thumb' : 'file');
          const label = wink.name || t('winks.untitled');
          return (
            <Pressable
              key={wink.id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onSend(wink);
              }}
              onLongPress={() => confirmDelete(wink)}
              style={({ pressed }) => [styles.funItem, pressed && { transform: [{ scale: 0.94 }], opacity: 0.85 }]}
              accessibilityRole="button"
              accessibilityLabel={`${t('chat.wink_label')}: ${label}`}
              accessibilityHint={t('winks.delete_hint')}
            >
              <View style={[styles.funTile, { backgroundColor: colors.surfaceMuted }]}>
                {thumb ? (
                  <Image source={{ uri: thumb }} style={styles.winkThumb} contentFit="cover" autoplay={false} />
                ) : (
                  <Ionicons name="videocam" size={22} color={colors.textMuted} />
                )}
                {isVideoWink(wink.mime) ? (
                  <View style={[styles.winkBadge, { backgroundColor: colors.surface }]}>
                    <Ionicons name="play" size={10} color={colors.text} />
                  </View>
                ) : null}
              </View>
              <Text style={[styles.funName, { color: colors.textSecondary }]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** One sticker. Springs down on press so a tap feels like it landed. */
function StickerCell({
  sticker,
  size,
  onPick,
  onSound,
}: {
  sticker: StickerDTO;
  size: number;
  onPick: (s: StickerDTO) => void;
  onSound: (s: StickerDTO) => void;
}) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  if (sticker.name) return <CustomEmojiPickerItem sticker={sticker} size={size} onPick={onPick} />;

  return (
    <AnimatedPressable
      onPressIn={() => {
        scale.value = withSpring(0.82, { damping: 14, stiffness: 320 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 12, stiffness: 260 });
      }}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPick(sticker);
      }}
      onLongPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onSound(sticker);
      }}
      style={[{ width: size, height: size, padding: Spacing.xs }, style]}
      accessibilityRole="button"
      accessibilityLabel={sticker.name || sticker.emojis || t('stickers.sticker')}
    >
      <CachedImage
        url={sticker.url}
        style={styles.sticker}
        contentFit="contain"
        transition={100}
      />
    </AnimatedPressable>
  );
}

function TabButton({
  active,
  onPress,
  colors,
  children,
  label,
}: {
  active: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useTheme>['colors'];
  children: React.ReactNode;
  label: string;
}) {
  const bg = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    bg.value = withTiming(active ? 1 : 0, { duration: 140 });
  }, [active, bg]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.55 + bg.value * 0.45,
  }));

  return (
    <AnimatedPressable
      onPress={onPress}
      style={[
        styles.tabBtn,
        active && { backgroundColor: colors.surfaceMuted },
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {children}
    </AnimatedPressable>
  );
}

function EmptyTray({ hasPacks, loaded, message, actionLabel, below = 0 }: { hasPacks: boolean; loaded: boolean; message?: string; actionLabel?: string; below?: number }) {
  const { colors } = useTheme();
  if (!loaded) return <View style={styles.empty} />;
  return (
    <View style={[styles.empty, { paddingBottom: below }]}>
      <Ionicons name="happy-outline" size={40} color={colors.textMuted} />
      <Text style={[styles.emptyTitle, { color: colors.text }]}>
        {message ?? (hasPacks ? t('stickers.empty_recents') : t('stickers.empty_title'))}
      </Text>
      {actionLabel || !hasPacks ? (
        <Pressable onPress={() => router.push('/stickers')} hitSlop={8}>
          <Text style={[styles.emptyCta, { color: colors.primary }]}>
            {actionLabel ?? t('stickers.import_cta')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    borderTopLeftRadius: Radii.lg,
    borderTopRightRadius: Radii.lg,
    overflow: 'hidden',
  },
  // Upside down: the panel can be taken up, and what is at its end is under the
  // edge of the screen, so the tabs are at the top.
  docked: { flex: 1, flexDirection: 'column-reverse' },
  tabsOver: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.xs, height: 44 },
  grid: {
    padding: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  // As the names of the emoji groups beside it.
  dockedTitle: { ...Typography.caption, height: 30, lineHeight: 30, paddingHorizontal: Spacing.lg },
  sectionTitle: { ...Typography.bodyStrong, paddingHorizontal: Spacing.md, paddingTop: Spacing.sm },
  sticker: {
    width: '100%',
    height: '100%',
  },
  tabs: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.xs,
    height: 52,
  },
  tabList: {
    flex: 1,
  },
  tabBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 2,
  },
  tabIcon: {
    width: 26,
    height: 26,
  },
  tabAdd: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fun: { flex: 1 },
  funContent: { paddingHorizontal: Spacing.md, paddingTop: Spacing.sm, paddingBottom: Spacing.md },
  myWinks: { paddingTop: Spacing.sm },
  addTile: { borderWidth: StyleSheet.hairlineWidth, borderStyle: 'dashed' },
  winkThumb: { width: '100%', height: '100%', borderRadius: Radii.pill },
  winkBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  funHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  funTitle: { ...Typography.bodyStrong },
  nudgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
  },
  nudgeText: { ...Typography.label },
  funGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: Spacing.sm },
  funItem: { width: '33.333%', alignItems: 'center', gap: Spacing.xs, paddingVertical: Spacing.sm },
  funTile: { width: 56, height: 56, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  funEmoji: { fontSize: 30, lineHeight: 38 },
  funName: { ...Typography.micro },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  emptyTitle: {
    ...Typography.bodyStrong,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
  },
  emptyCta: {
    ...Typography.body,
    fontWeight: '600',
  },
});
