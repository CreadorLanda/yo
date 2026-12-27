import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { BubbleColors, CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { formatBytes } from '@/data/media-cache';
import { documentName, kindOf, tooBig } from '@/data/share-in';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import type { SharedFile } from '@/modules/shared-files';

/** What came from the other app, so that it can be seen before it is sent. */
export function SharedPreview({ files, receiving }: { files: readonly SharedFile[]; receiving?: boolean }) {
  const { colors } = useTheme();
  if (receiving) {
    return (
      <View style={[styles.receiving, { backgroundColor: colors.surfaceMuted }]}>
        <ActivityIndicator color={colors.primary} />
        <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('share_in.receiving')}</Text>
      </View>
    );
  }
  if (files.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={styles.stripIn}
      keyboardShouldPersistTaps="handled"
    >
      {files.map((file, i) =>
        kindOf(file) === 'document' ? (
          <DocumentTile key={`${i}-${file.uri}`} file={file} />
        ) : (
          <MediaTile key={`${i}-${file.uri}`} file={file} />
        ),
      )}
    </ScrollView>
  );
}

function MediaTile({ file }: { file: SharedFile }) {
  const { colors } = useTheme();
  const video = kindOf(file) === 'video';
  const [still, setStill] = useState<string | null>(video ? null : file.uri);
  useEffect(() => {
    if (!video) return;
    let alive = true;
    VideoThumbnails.getThumbnailAsync(file.uri, { time: 300 })
      .then((made) => alive && setStill(made.uri))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [video, file.uri]);
  return (
    <View
      style={[styles.tile, { backgroundColor: colors.surfaceMuted }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${t(video ? 'share_in.video' : 'share_in.photo')}, ${file.name}`}
    >
      {still ? <Image source={{ uri: still }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      {video ? (
        <View style={[styles.play, { backgroundColor: CameraColors.scrim }]}>
          <Ionicons name="play" size={16} color={BubbleColors.onMedia} />
        </View>
      ) : null}
    </View>
  );
}

function DocumentTile({ file }: { file: SharedFile }) {
  const { colors } = useTheme();
  const heavy = tooBig(file);
  return (
    <View style={[styles.document, { backgroundColor: colors.surfaceMuted }]} accessible>
      <Ionicons
        name={heavy ? 'alert-circle-outline' : 'document-text-outline'}
        size={24}
        color={heavy ? colors.danger : colors.primary}
      />
      <View style={styles.documentText}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1} ellipsizeMode="middle">
          {documentName(file)}
        </Text>
        <Text style={[styles.hint, { color: heavy ? colors.danger : colors.textSecondary }]} numberOfLines={1}>
          {heavy ? t('share_in.too_big', { size: formatBytes(file.size) }) : file.size > 0 ? formatBytes(file.size) : ''}
        </Text>
      </View>
    </View>
  );
}

const TILE = 76;

const styles = StyleSheet.create({
  receiving: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    height: TILE,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  // A row, no taller than what is in it, that runs to both edges.
  strip: { flexGrow: 0, marginBottom: Spacing.md, marginHorizontal: -Spacing.lg },
  stripIn: { gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: Radii.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  play: { width: 30, height: 30, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  document: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    height: TILE,
    maxWidth: 280,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
  },
  documentText: { flexShrink: 1, gap: 2 },
  name: { ...Typography.body, fontSize: 15, fontWeight: '600' },
  hint: { ...Typography.caption },
});
