import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { LiquidBackdrop } from '@/components/ui/liquid-backdrop';
import { Text } from '@/components/ui/text';
import { Radii } from '@/constants/theme';
import { isLiquidLayout, withAlpha, type ThemeLayout } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** What two people say, the last one at the bottom, as in any chat. */
const SAID = [
  { mine: false, key: 'gallery.scene_1', at: '18:02' },
  { mine: true, key: 'gallery.scene_2', at: '18:03' },
  { mine: false, key: 'gallery.scene_3', at: '18:04' },
  { mine: true, key: 'gallery.scene_4', at: '18:06' },
  { mine: false, key: 'gallery.scene_5', at: '18:07' },
  { mine: true, key: 'gallery.scene_6', at: '18:07' },
] as const;

/** How wide the chat is drawn before it is brought to its size: a phone, a little nearer. */
const ACROSS = 300;
const HEADER = 50;
const COMPOSER = 52;

function corners(layout: ThemeLayout, right: boolean): ViewStyle {
  const r = { square: 5, pill: 22, rounded: layout.bubbleRadius, tail: layout.bubbleRadius }[layout.bubbleShape] ?? layout.bubbleRadius;
  const foot = layout.bubbleShape === 'tail' && layout.showTails ? 4 : r;
  return { borderRadius: r, ...(right ? { borderBottomRightRadius: foot } : { borderBottomLeftRadius: foot }) };
}

/**
 * A chat as it looks in the theme around it: its paper, its bubbles, its bars
 * and its letters. It is drawn `across` points wide and brought to `w`, so that
 * a small one is a small picture of a chat and not a chat in small letters.
 */
export function ChatScene({ w, h, across = ACROSS, flows = false, scheme }: { w: number; h: number; across?: number; flows?: boolean; /** By day or by night, whatever it is now. */ scheme?: 'light' | 'dark' }) {
  const { colors, chat, layout, isDark } = useTheme(scheme);
  const k = w / across;
  const plain = layout.headerStyle === 'minimal';
  const bar = plain ? (isLiquidLayout(layout) ? withAlpha(colors.surface, 0.55) : colors.surface) : chat.headerBg;
  const onBar = plain ? colors.text : chat.headerFg;
  const right = (mine: boolean) => mine === (layout.myBubbleSide === 'right');
  const size = Math.min(19, 15.5 * layout.fontScale);
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[styles.scene, { width: w, height: h, backgroundColor: chat.wallpaper }]}>
      {flows && isLiquidLayout(layout) ? <LiquidBackdrop tint={colors.primary} accent={colors.info} base={colors.background} dark={isDark} /> : null}
      {chat.wallpaperImage ? (
        <>
          <Image source={chat.wallpaperImage} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={160} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: layout.wallpaperDim / 100 }]} />
        </>
      ) : null}
      <View style={[styles.drawn, { width: across, height: h / k, transform: [{ scale: k }] }]}>
        {/* In the middle: on a page of its own the app's buttons are at the two ends. */}
        <View style={[styles.header, { backgroundColor: bar }]}>
          <View style={[styles.face, { backgroundColor: withAlpha(plain ? colors.primary : onBar, plain ? 0.2 : 0.3) }]}>
            <Text style={[styles.initial, { color: plain ? colors.primary : onBar }]} allowFontScaling={false}>N</Text>
          </View>
          <Text style={[styles.name, { color: onBar }]} allowFontScaling={false}>Nzinga</Text>
        </View>
        <View style={styles.thread}>
          {SAID.map(({ mine, key, at }) => (
            <View
              key={key}
              style={[
                styles.bubble,
                corners(layout, right(mine)),
                { backgroundColor: mine ? chat.bubbleMine : chat.bubbleTheirs, alignSelf: right(mine) ? 'flex-end' : 'flex-start' },
              ]}
            >
              <Text style={{ fontSize: size, lineHeight: size * 1.3, color: mine ? chat.textMine : chat.textTheirs, ...(mine && layout.boldOutgoing ? { fontWeight: '700' as const } : {}) }} allowFontScaling={false}>
                {t(key)}
              </Text>
              <Text style={[styles.at, { color: mine ? chat.metaMine : chat.metaTheirs }]} allowFontScaling={false}>{at}</Text>
            </View>
          ))}
        </View>
        <View style={[styles.composer, { backgroundColor: isLiquidLayout(layout) ? 'transparent' : chat.composerBg }]}>
          <View style={[styles.input, { backgroundColor: chat.inputBg, borderRadius: Math.min(18, layout.inputRadius) }]}>
            <Text style={[styles.hint, { color: colors.textMuted }]} allowFontScaling={false}>{t('gallery.scene_write')}</Text>
          </View>
          <View style={[styles.send, { backgroundColor: chat.sendBtnBg }]}>
            <Ionicons name="arrow-up" size={18} color={chat.textMine} />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { overflow: 'hidden' },
  drawn: { transformOrigin: 'top left' },
  header: { height: HEADER, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  face: { width: 28, height: 28, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 14, fontWeight: '700' },
  name: { fontSize: 15, fontWeight: '600' },
  thread: { flex: 1, justifyContent: 'flex-end', gap: 7, paddingHorizontal: 10, paddingBottom: 8, overflow: 'hidden' },
  bubble: { maxWidth: '80%', paddingHorizontal: 12, paddingTop: 7, paddingBottom: 6, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 8, justifyContent: 'flex-end' },
  at: { fontSize: 10.5, lineHeight: 14 },
  composer: { height: COMPOSER, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10 },
  input: { flex: 1, height: 36, justifyContent: 'center', paddingHorizontal: 12 },
  hint: { fontSize: 14 },
  send: { width: 36, height: 36, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
});
