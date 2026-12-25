import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';

import { reach } from '@/components/chat/dock-pages';
import { Text } from '@/components/ui/text';
import { Springs } from '@/constants/motion';
import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { emojiRows, groupAt, rowTops, tonesOf, type EmojiGroupId, type EmojiRow } from '@/data/composer-emoji';
import { loadEmojiRecents, noteEmoji, recentEmojis } from '@/data/emoji-recents';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

export type Tray = 'emojis' | 'gifs' | 'stickers';
const TRAYS: { id: Tray; label: string }[] = [
  { id: 'emojis', label: 'emoji.title' },
  { id: 'gifs', label: 'gifs.title' },
  { id: 'stickers', label: 'stickers.title' },
];

/** Held down, the first goes at once, and after a moment one after another. */
const HELD_MS = 380;
const EACH_MS = 70;

/** How tall the strip is: the pages under it start there. */
const TRAYS_TALL = 36;
/** Where each is, from the left. */
const placeOf = (tray: Tray) => TRAYS.findIndex((one) => one.id === tray);

/** The strip the panel is held by: emojis, GIFs or stickers, and taking the last emoji away. */
export function TrayHead({ tray, onTray, onErase }: { tray: Tray; onTray: (tray: Tray) => void; onErase: () => void }) {
  const { colors } = useTheme();
  const at = placeOf(tray);
  const [part, setPart] = useState(0);
  const x = useSharedValue(at);
  useEffect(() => {
    x.value = withSpring(at, Springs.settle);
  }, [at, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * part }] }));

  const held = useRef<ReturnType<typeof setTimeout>>(undefined);
  const letGo = () => clearTimeout(held.current);
  useEffect(() => () => clearTimeout(held.current), []);
  // What it takes away changes with each one: always the latest.
  const erase = useStableCallback(onErase);
  const again = (wait: number) => {
    held.current = setTimeout(() => {
      erase();
      again(EACH_MS);
    }, wait);
  };

  return (
    <View style={styles.head}>
      <View style={styles.side} />
      <View
        style={[styles.trays, { backgroundColor: colors.surfaceMuted }]}
        onLayout={(e) => setPart((e.nativeEvent.layout.width - 2 * EDGE) / TRAYS.length)}
      >
        <Animated.View style={[styles.thumb, { width: part, backgroundColor: colors.surfaceElevated }, thumb]} />
        {TRAYS.map((one) => (
          <Pressable
            key={one.id}
            onPress={() => {
              if (one.id === tray) return;
              Haptics.selectionAsync().catch(() => {});
              onTray(one.id);
            }}
            style={styles.trayName}
            accessibilityRole="tab"
            accessibilityState={{ selected: one.id === tray }}
            accessibilityLabel={t(one.label)}
          >
            <Text style={[styles.trayText, { color: one.id === tray ? colors.text : colors.textSecondary }]} numberOfLines={1}>
              {t(one.label)}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.side}>
        {tray === 'emojis' ? (
          <Pressable
            onPressIn={() => {
              Haptics.selectionAsync().catch(() => {});
              erase();
              again(HELD_MS);
            }}
            onPressOut={letGo}
            // A screen reader does not press: it only says what it wants done.
            accessibilityActions={[{ name: 'activate' }]}
            onAccessibilityAction={erase}
            hitSlop={4}
            style={({ pressed }) => [styles.erase, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={t('emoji.erase')}
          >
            <Ionicons name="backspace-outline" size={24} color={colors.text} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** Emojis, GIFs and stickers side by side: one slides out as the other comes in. */
export function TrayPages({ tray, ...pages }: { tray: Tray } & Record<Tray, ReactNode>) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(placeOf(tray));
  useEffect(() => {
    x.value = withSpring(placeOf(tray), Springs.settle);
  }, [tray, x]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: -x.value * width }] }));
  // Each is made the first time it is seen, and kept.
  const [made, setMade] = useState<Tray[]>([tray]);
  if (!made.includes(tray)) setMade([...made, tray]);
  return (
    <Animated.View style={[styles.pages, { width: width * TRAYS.length }, moved]}>
      {TRAYS.map(({ id }, i) => (
        <TrayPage key={id} at={i} front={tray === id} x={x} width={width}>
          {made.includes(id) ? pages[id] : null}
        </TrayPage>
      ))}
    </Animated.View>
  );
}

function TrayPage({ at, front, x, width, children }: { at: number; front: boolean; x: SharedValue<number>; width: number; children: ReactNode }) {
  const reached = useAnimatedStyle(() => reach(Math.abs(x.value - at) < 1));
  return (
    <Animated.View
      style={[{ width }, reached]}
      accessibilityElementsHidden={!front}
      importantForAccessibility={front ? 'auto' : 'no-hide-descendants'}
    >
      {children}
    </Animated.View>
  );
}

/** A finger's room for each. */
const CELL = 46;
const ROW = 46;
const HEAD = 30;
const TONES = 52;
const EDGE = 3;
const ICONS: Record<EmojiGroupId | 'recent', keyof typeof Ionicons.glyphMap> = {
  recent: 'time-outline',
  faces: 'happy-outline',
  people: 'hand-left-outline',
  nature: 'leaf-outline',
  food: 'fast-food-outline',
  travel: 'car-outline',
  activities: 'football-outline',
  objects: 'bulb-outline',
  symbols: 'heart-outline',
  flags: 'flag-outline',
};

/** Every emoji, one tap from being written. Held, the ones that have skin tones offer them. */
export const EmojiPage = memo(function EmojiPage({ shown, below, onPick }: { shown: boolean; below: number; onPick: (emoji: string) => void }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const inner = width - 2 * Spacing.sm;
  const columns = Math.max(1, Math.floor(inner / CELL));
  const cell = inner / columns;

  // The last ones used are put in order when it opens, and not while they are
  // being picked: the next one would no longer be under the finger.
  const [recent, setRecent] = useState(recentEmojis);
  const [tones, setTones] = useState<{ all: string[]; top: number; left: number } | null>(null);
  useEffect(() => {
    if (!shown) {
      setTones(null);
      return;
    }
    setRecent(recentEmojis());
    let here = true;
    void loadEmojiRecents().then(() => {
      if (here) setRecent((was) => (was.length ? was : recentEmojis()));
    });
    return () => {
      here = false;
    };
  }, [shown]);

  const { rows, starts, tops } = useMemo(() => {
    const made = emojiRows(columns, recent);
    return { ...made, tops: rowTops(made.rows, HEAD, ROW) };
  }, [columns, recent]);

  const listRef = useRef<FlatList<EmojiRow>>(null);
  const y = useRef(0);
  const going = useRef(0);
  const [group, setGroup] = useState<EmojiGroupId | 'recent'>(starts[0].id);
  useEffect(() => setGroup(groupAt(starts, tops, y.current + HEAD)), [starts, tops]);
  const pick = useStableCallback((emoji: string) => {
    Haptics.selectionAsync().catch(() => {});
    noteEmoji(emoji);
    setTones(null);
    onPick(emoji);
  });
  const hold = useStableCallback((emoji: string, row: number, column: number) => {
    const others = tonesOf(emoji);
    if (!others.length) return pick(emoji);
    Haptics.selectionAsync().catch(() => {});
    const all = [emoji, ...others];
    const wide = Math.min(inner, all.length * cell + 2 * EDGE);
    setTones({
      all,
      top: Math.max(0, STRIP + tops[row] - y.current - TONES),
      left: Spacing.sm + Math.min(inner - wide, Math.max(0, (column + 0.5) * cell - wide / 2)),
    });
  });
  const goTo = (id: EmojiGroupId | 'recent') => {
    const to = tops[starts.find((s) => s.id === id)?.row ?? 0];
    setTones(null);
    setGroup(id);
    going.current = Date.now() + 500;
    // A long way would run through rows that are not drawn yet.
    listRef.current?.scrollToOffset({ offset: to, animated: Math.abs(to - y.current) < 1200 });
  };
  const renderItem = useCallback(
    ({ item, index }: { item: EmojiRow; index: number }) =>
      item.head ? (
        <Text style={[styles.groupName, { color: colors.textSecondary }]}>{t(`emoji.${item.head}`)}</Text>
      ) : (
        <Line emojis={item.emojis} row={index} cell={cell} onPick={pick} onHold={hold} />
      ),
    [cell, colors.textSecondary, pick, hold],
  );

  return (
    <View style={styles.page}>
      <View style={styles.strip}>
        {starts.map(({ id }) => (
          <Pressable
            key={id}
            onPress={() => goTo(id)}
            style={[styles.groupKey, id === group && { backgroundColor: colors.surfaceMuted }]}
            accessibilityRole="button"
            accessibilityState={{ selected: id === group }}
            accessibilityLabel={t(`emoji.${id}`)}
          >
            <Ionicons name={ICONS[id]} size={20} color={id === group ? colors.primary : colors.textSecondary} />
          </Pressable>
        ))}
      </View>
      <FlatList
        ref={listRef}
        data={rows}
        keyExtractor={(row, i) => row.head ?? `${i}${row.emojis?.[0]}`}
        getItemLayout={(_, i) => ({ length: tops[i + 1] - tops[i], offset: tops[i], index: i })}
        // What is seen of it at first, and then a few at a time: each row is
        // eight things to touch, and a big batch holds everything else.
        initialNumToRender={6}
        maxToRenderPerBatch={4}
        updateCellsBatchingPeriod={30}
        windowSize={5}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: below + Spacing.sm }}
        scrollEventThrottle={32}
        onScroll={(e) => {
          y.current = e.nativeEvent.contentOffset.y;
          if (Date.now() < going.current) return;
          const now = groupAt(starts, tops, y.current + HEAD);
          if (now !== group) setGroup(now);
          if (tones) setTones(null);
        }}
        renderItem={renderItem}
      />
      {tones ? (
        <>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setTones(null)}
            accessibilityRole="button"
            accessibilityLabel={t('emoji.tones_close')}
          />
          <Tones {...tones} cell={cell} most={inner} onPick={pick} />
        </>
      ) : null}
    </View>
  );
});

const Line = memo(function Line({
  emojis,
  row,
  cell,
  onPick,
  onHold,
}: {
  emojis: readonly string[];
  row: number;
  cell: number;
  onPick: (emoji: string) => void;
  onHold: (emoji: string, row: number, column: number) => void;
}) {
  return (
    <View style={styles.line}>
      {emojis.map((emoji, i) => (
        <Pressable
          key={emoji}
          onPress={() => onPick(emoji)}
          onLongPress={() => onHold(emoji, row, i)}
          delayLongPress={260}
          style={({ pressed }) => [styles.cell, { width: cell }, pressed && styles.grown]}
          accessibilityRole="button"
          accessibilityLabel={emoji}
        >
          <Text style={styles.emoji} allowFontScaling={false}>
            {emoji}
          </Text>
        </Pressable>
      ))}
    </View>
  );
});

/** The same one in other skin tones, over the one that is held. */
function Tones({
  all,
  top,
  left,
  cell,
  most,
  onPick,
}: {
  all: string[];
  top: number;
  left: number;
  cell: number;
  most: number;
  onPick: (emoji: string) => void;
}) {
  const { colors } = useTheme();
  const up = useSharedValue(0);
  useEffect(() => {
    up.value = withSpring(1, Springs.pop);
  }, [up]);
  const rising = useAnimatedStyle(() => ({ opacity: Math.min(1, up.value * 2), transform: [{ translateY: (1 - up.value) * 16 }, { scale: 0.6 + 0.4 * up.value }] }));
  return (
    <Animated.View style={[styles.tones, { top, left, maxWidth: most, backgroundColor: colors.surfaceElevated, borderColor: colors.border }, rising]}>
      <FlatList
        horizontal
        data={all}
        keyExtractor={(emoji) => emoji}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        renderItem={({ item }) => (
          <Pressable
            onPress={() => onPick(item)}
            style={({ pressed }) => [styles.cell, { width: cell }, pressed && styles.grown]}
            accessibilityRole="button"
            accessibilityLabel={item}
          >
            <Text style={styles.emoji} allowFontScaling={false}>
              {item}
            </Text>
          </Pressable>
        )}
      />
    </Animated.View>
  );
}

const STRIP = 44;
const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.sm, paddingBottom: Spacing.sm },
  side: { width: 48, alignItems: 'center' },
  trays: { flex: 1, height: TRAYS_TALL, flexDirection: 'row', padding: EDGE, borderRadius: Radii.pill },
  thumb: { position: 'absolute', top: EDGE, bottom: EDGE, left: EDGE, borderRadius: Radii.pill },
  trayName: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  trayText: { ...Typography.label },
  erase: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  pages: { flex: 1, flexDirection: 'row', paddingTop: TRAYS_TALL + Spacing.sm },
  page: { flex: 1 },
  strip: { height: STRIP, flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.sm },
  groupKey: { flex: 1, height: 36, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  groupName: { ...Typography.caption, height: HEAD, lineHeight: HEAD, paddingHorizontal: Spacing.lg },
  line: { height: ROW, flexDirection: 'row', paddingHorizontal: Spacing.sm },
  cell: { height: ROW, alignItems: 'center', justifyContent: 'center' },
  grown: { transform: [{ scale: 1.3 }] },
  emoji: { fontSize: 28, lineHeight: 36 },
  tones: { ...Shadows.md, position: 'absolute', height: TONES, paddingHorizontal: EDGE, justifyContent: 'center', borderRadius: Radii.pill, borderWidth: StyleSheet.hairlineWidth },
});
