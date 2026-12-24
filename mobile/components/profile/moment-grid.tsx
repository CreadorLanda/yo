import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { SlideThumb } from '@/components/post/slide-thumb';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { Story } from '@/data/mock';
import { momentReach, type MomentAudience } from '@/data/moment-audience';
import { refreshMoments, useMoments } from '@/data/moment-store';
import { useZoomFrom } from '@/hooks/use-zoom-from';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const COLUMNS = 3;
const GAP = 2;

const AUDIENCE_ICON: Record<MomentAudience, keyof typeof Ionicons.glyphMap> = {
  public: 'globe-outline',
  contacts: 'people-outline',
  same: 'people-circle-outline',
  private: 'lock-closed',
};

/**
 * A profile's moments, three across: stories kept there after they expire.
 *
 * `author` is `me` on my own profile, or another person's id, who then sees
 * only the moments the author let them see. Someone else's empty grid is not
 * drawn at all: "no moments" and "none you may see" must look the same.
 */
export function MomentGrid({ author }: { author: string }) {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  // The grid's own width, not the window's: it sits inside padded content
  // (contact info, profile), and tiles sized from the window made three
  // columns overflow into two with a gap on the right (#653).
  const [width, setWidth] = useState<number | null>(null);
  const { moments, loading, loaded, error } = useMoments(author);
  const mine = author === 'me';

  useEffect(() => {
    void refreshMoments(author);
  }, [author]);

  if (!mine && moments.length === 0) return null;

  const tile = Math.floor(((width ?? windowWidth) - GAP * (COLUMNS - 1)) / COLUMNS);

  return (
    <View
      style={styles.root}
      onLayout={(e) => {
        const next = Math.floor(e.nativeEvent.layout.width);
        if (next > 0 && next !== width) setWidth(next);
      }}
    >
      <View style={styles.heading}>
        <Text style={[styles.title, { color: colors.text }]}>{t('moments.title')}</Text>
        {mine ? (
          <Pressable
            onPress={() => router.push('/camera')}
            hitSlop={8}
            style={({ pressed }) => [
              styles.add,
              { borderColor: colors.border },
              pressed && { backgroundColor: colors.surfaceMuted },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t('moments.new_story')}
          >
            <Ionicons name="add" size={18} color={colors.text} />
            <Text style={[styles.addText, { color: colors.text }]}>{t('moments.new')}</Text>
          </Pressable>
        ) : null}
      </View>

      {moments.length === 0 ? (
        <View style={styles.empty}>
          {!loaded && loading ? (
            <ActivityIndicator color={colors.textMuted} />
          ) : error ? (
            <>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{t('moments.load_failed')}</Text>
              <Pressable onPress={() => void refreshMoments(author)} hitSlop={8} accessibilityRole="button">
                <Text style={[styles.retry, { color: colors.primary }]}>{t('moments.retry')}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Ionicons name="albums-outline" size={28} color={colors.textMuted} />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{t('moments.empty')}</Text>
            </>
          )}
        </View>
      ) : (
        <View style={styles.grid}>
          {moments.map((m) => (
            <Tile key={m.id} moment={m} size={tile} author={author} showAudience={mine} />
          ))}
        </View>
      )}
    </View>
  );
}

function Tile({
  moment,
  size,
  author,
  showAudience,
}: {
  moment: Story;
  size: number;
  author: string;
  showAudience: boolean;
}) {
  const { colors } = useTheme();
  const media = moment.coverUri && (moment.kind === 'image' || moment.kind === 'video' || moment.kind === 'text');
  const text = moment.composition?.displayCaption ?? moment.caption;
  const { ref, open } = useZoomFrom(moment.id, 0);

  return (
    <Pressable
      ref={ref}
      onPress={() => void open('/story/[id]', { id: moment.id, moments: author })}
      style={[styles.tile, { width: size, height: Math.round((size * 16) / 9), backgroundColor: moment.accent || colors.surfaceMuted }]}
      accessibilityRole="button"
      accessibilityLabel={t('moments.open')}
    >
      {media ? (
        <SlideThumb uri={moment.coverUri} kind={moment.kind === 'video' ? 'video' : 'image'} style={styles.tileImage} />
      ) : null}
      {moment.kind !== 'image' && moment.kind !== 'video' && text ? (
        <View style={[styles.textWrap, media && styles.textOnImage]}>
          <Text style={styles.text} numberOfLines={4}>
            {text}
          </Text>
        </View>
      ) : null}
      {moment.kind === 'video' || moment.kind === 'audio' ? (
        <View style={[styles.badge, styles.badgeRight]}>
          <Ionicons name={moment.kind === 'video' ? 'play' : 'mic'} size={13} color={CameraColors.onStage} />
        </View>
      ) : null}
      {showAudience && moment.momentVisibility ? (
        <View style={[styles.badge, styles.badgeLeft]}>
          <Ionicons name={AUDIENCE_ICON[momentReach(moment.visibility ?? 'contacts', moment.momentVisibility)]} size={12} color={CameraColors.onStage} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: Spacing.xl },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  title: { ...Typography.h3 },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 34,
    paddingLeft: Spacing.sm,
    paddingRight: Spacing.md,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  addText: { ...Typography.label },
  empty: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xxl, paddingHorizontal: Spacing.xl },
  emptyText: { ...Typography.callout, textAlign: 'center' },
  retry: { ...Typography.label },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: { overflow: 'hidden', justifyContent: 'center' },
  tileImage: { ...StyleSheet.absoluteFillObject },
  textWrap: { paddingHorizontal: Spacing.sm },
  textOnImage: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', backgroundColor: CameraColors.scrim },
  text: { ...Typography.caption, color: CameraColors.onStage, fontWeight: '700', textAlign: 'center' },
  badge: {
    position: 'absolute',
    top: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: CameraColors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRight: { right: 6 },
  badgeLeft: { left: 6 },
});
