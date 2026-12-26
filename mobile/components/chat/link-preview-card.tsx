import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { CachedImage } from '@/components/ui/cached-image';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { prepareLink } from '@/data/browser';
import { bubbleInk } from '@/data/bubble-ink';
import { cardWaitLeft, type LinkPreview } from '@/data/link-preview';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** The colours and the corners of a card in a bubble. */
function useCardLook(mine: boolean) {
  const { colors, chat, layout } = useTheme();
  return { ink: bubbleInk(colors, chat, mine), radius: Math.max(6, layout.bubbleRadius - 9) };
}

/**
 * The card under a message's text (#353). Everything on it came sealed with
 * the message: the thumbnail is a data URI, so drawing it fetches nothing. A
 * channel's card has its picture on our server, like the rest of its pictures.
 */
export function LinkPreviewCard({
  preview,
  mine,
  onOpen,
  style,
}: {
  preview: LinkPreview;
  mine: boolean;
  onOpen: (url: string) => void;
  style?: ViewStyle;
}) {
  const { ink, radius } = useCardLook(mine);
  return (
    <Pressable
      onPressIn={() => prepareLink(preview.url)}
      onPress={() => onOpen(preview.url)}
      accessibilityRole="link"
      accessibilityLabel={`${preview.title}, ${preview.site}`}
      style={({ pressed }) => [
        styles.card,
        style,
        { backgroundColor: ink.fill, borderRadius: radius, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      {preview.image?.startsWith('data:') ? (
        <Image source={{ uri: preview.image }} style={styles.image} contentFit="cover" />
      ) : preview.image ? (
        <CachedImage url={preview.image} style={styles.image} contentFit="cover" />
      ) : null}
      <View style={styles.body}>
        <Text style={[styles.site, { color: ink.accent }]} numberOfLines={1}>
          {preview.site}
        </Text>
        <Text style={[styles.title, { color: ink.text }]} numberOfLines={2}>
          {preview.title}
        </Text>
        {preview.description ? (
          <Text style={[styles.description, { color: ink.soft }]} numberOfLines={3}>
            {preview.description}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * The place of a card that is still being made (#353): the message went, and
 * the card follows. It goes away on its own when none came in a reasonable
 * time, since the page may have none or the sender's phone lost its network.
 */
export function LinkPreviewWait({ since, mine, style }: { since?: string; mine: boolean; style?: ViewStyle }) {
  const { ink, radius } = useCardLook(mine);
  const [over, setOver] = useState(() => cardWaitLeft(since) <= 0);
  useEffect(() => {
    const timer = setTimeout(() => setOver(true), cardWaitLeft(since));
    return () => clearTimeout(timer);
  }, [since]);
  // Stays still when the phone asks for less motion.
  const glow = useSharedValue(0.35);
  useEffect(() => {
    glow.value = withRepeat(withTiming(0.8, { duration: 800 }), -1, true);
  }, [glow]);
  const pulse = useAnimatedStyle(() => ({ opacity: glow.value }));
  if (over) return null;
  const bar = { backgroundColor: ink.soft, opacity: 0.35 };
  return (
    <View
      style={[styles.card, style, { backgroundColor: ink.fill, borderRadius: radius }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('chat.link_preview_loading')}
    >
      <Animated.View style={pulse}>
        <View style={[styles.image, bar]} />
        <View style={[styles.body, styles.waitBody]}>
          <View style={[styles.waitLine, bar, { width: '35%' }]} />
          <View style={[styles.waitLine, styles.waitTitle, bar, { width: '90%' }]} />
          <View style={[styles.waitLine, bar, { width: '70%' }]} />
        </View>
      </Animated.View>
    </View>
  );
}

/**
 * The card above the composer while a message with a link is being written.
 * Loading, then the card, with an X that sends the message without it.
 */
export function DraftLinkPreview({
  preview,
  loading,
  onDismiss,
}: {
  preview: LinkPreview | null;
  loading: boolean;
  onDismiss: () => void;
}) {
  const { colors } = useTheme();
  if (!loading && !preview) return null;
  return (
    <View style={[styles.draft, { backgroundColor: colors.surface, borderTopColor: colors.divider }]}>
      <View style={[styles.draftStripe, { backgroundColor: colors.primary }]} />
      {loading || !preview ? (
        <View style={styles.draftLoading}>
          <ActivityIndicator size="small" color={colors.textMuted} />
          <Text style={[styles.draftHint, { color: colors.textMuted }]}>{t('chat.link_preview_loading')}</Text>
        </View>
      ) : (
        <>
          {preview.image ? (
            <Image source={{ uri: preview.image }} style={styles.draftImage} contentFit="cover" />
          ) : (
            <Ionicons name="link-outline" size={20} color={colors.primary} />
          )}
          <View style={styles.draftText}>
            <Text style={[styles.draftTitle, { color: colors.text }]} numberOfLines={1}>
              {preview.title}
            </Text>
            <Text style={[styles.draftHint, { color: colors.textSecondary }]} numberOfLines={1}>
              {preview.description || preview.site}
            </Text>
          </View>
        </>
      )}
      <Pressable
        onPress={onDismiss}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={t('chat.link_preview_remove')}
      >
        <Ionicons name="close" size={18} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  // As wide as a quote is: a little past the text on both sides.
  card: { overflow: 'hidden', marginTop: 7, marginBottom: 2, marginHorizontal: -5 },
  body: { paddingHorizontal: 10, paddingVertical: Spacing.sm, gap: Spacing.xxs },
  image: { width: '100%', aspectRatio: 1.91 },
  // As wide as the bubble may get, so the words do not set the size of the card.
  waitBody: { width: 290, maxWidth: '100%', gap: Spacing.sm },
  waitLine: { height: 9, borderRadius: Radii.pill },
  waitTitle: { height: 13 },
  site: { ...Typography.label },
  title: { ...Typography.bodyStrong, fontSize: 15, lineHeight: 20 },
  description: { ...Typography.caption },
  draft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  draftStripe: { width: 3, height: 34, borderRadius: Radii.pill },
  draftLoading: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  draftImage: { width: 40, height: 40, borderRadius: Radii.sm },
  draftText: { flex: 1, gap: 2 },
  draftTitle: { ...Typography.label },
  draftHint: { ...Typography.caption },
});
