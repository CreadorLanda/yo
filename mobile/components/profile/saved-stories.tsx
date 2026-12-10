import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { appAlert } from '@/data/dialog-store';
import {
  bootstrapStoryDrafts,
  discardStoryDraft,
  draftPreviewUri,
  postStoryDraft,
  usePublishingDrafts,
  useStoryDrafts,
} from '@/data/story-drafts';
import type { StoryDraft } from '@/data/story-drafts-model';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Stories saved on this device, shown on the profile under Edit profile and
 * Share profile. Drawn only when there is something saved.
 */
export function SavedStories() {
  const { colors } = useTheme();
  const drafts = useStoryDrafts();
  const publishing = usePublishingDrafts();

  useEffect(() => {
    void bootstrapStoryDrafts();
  }, []);

  if (drafts.length === 0) return null;

  return (
    <View style={styles.root}>
      <Text style={[styles.title, { color: colors.text }]}>{t('stories.drafts_title')}</Text>
      <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('stories.drafts_hint')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {drafts.map((d) => (
          <Draft key={d.id} draft={d} posting={publishing.has(d.id)} />
        ))}
      </ScrollView>
    </View>
  );
}

function Draft({ draft, posting }: { draft: StoryDraft; posting: boolean }) {
  const { colors } = useTheme();
  const { input } = draft;
  // The saved file is encrypted: draw a decrypted copy from the cache.
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    if (input.localMediaUri && (input.kind === 'image' || input.kind === 'text')) {
      void draftPreviewUri(draft).then((u) => live && setPreview(u));
    }
    return () => {
      live = false;
    };
  }, [draft, input.localMediaUri, input.kind]);
  const confirmDelete = () =>
    appAlert(t('stories.draft_delete_title'), t('stories.draft_delete_body'), [
      { text: t('profile.cancel'), style: 'cancel' },
      { text: t('stories.draft_delete'), style: 'destructive', onPress: () => discardStoryDraft(draft.id) },
    ]);

  return (
    <View style={[styles.card, { backgroundColor: input.accent || colors.surfaceMuted }]}>
      {preview ? <Image source={{ uri: preview }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <View style={styles.cardBottom}>
        <Pressable
          onPress={() =>
            void postStoryDraft(draft.id).then((r) => {
              if (r === 'unreadable') {
                appAlert(t('stories.draft_post_unreadable_title'), t('stories.draft_post_unreadable_body'));
              }
            })
          }
          disabled={posting}
          style={[styles.post, { backgroundColor: colors.primary }, posting && { opacity: 0.5 }]}
          accessibilityRole="button"
          accessibilityLabel={t('stories.draft_post')}
        >
          <Text style={[styles.postText, { color: colors.onPrimary }]}>
            {posting ? t('stories.draft_posting') : t('stories.draft_post')}
          </Text>
        </Pressable>
        <Pressable
          onPress={confirmDelete}
          hitSlop={8}
          style={styles.trash}
          accessibilityRole="button"
          accessibilityLabel={t('stories.draft_delete')}
        >
          <Ionicons name="trash-outline" size={16} color={CameraColors.onStage} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingTop: Spacing.lg, gap: Spacing.xs },
  title: { ...Typography.h3, paddingHorizontal: Spacing.lg },
  hint: { ...Typography.caption, paddingHorizontal: Spacing.lg },
  row: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, gap: Spacing.sm },
  card: { width: 104, height: 184, borderRadius: Radii.lg, overflow: 'hidden', justifyContent: 'flex-end' },
  cardBottom: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, padding: Spacing.xs },
  post: { flex: 1, minHeight: 32, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  postText: { ...Typography.caption, fontWeight: '700' },
  trash: {
    width: 32,
    height: 32,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.control,
  },
});
