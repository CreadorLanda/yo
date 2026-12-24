import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { PanelGlass, usePanel, usePanelStyles, type PanelColors } from '@/components/story/story-panel';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { storyAnswers, type StoryAnswer } from '@/data/api/stories';
import { t } from '@/i18n';

/**
 * The answers to the questions on one of your stories.
 *
 * They used to arrive as private messages, one chat each, so there was no
 * place to read them together or to pick one to show. Each answer can be
 * shared on your story from here.
 */
export function AnswersSheet({
  visible,
  storyId,
  onShare,
  onClose,
}: {
  visible: boolean;
  storyId: string;
  /** Put this answer on a new story of your own. */
  onShare: (answer: StoryAnswer) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const c = usePanel();
  const styles = usePanelStyles(make);
  const [answers, setAnswers] = useState<StoryAnswer[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    setAnswers(null);
    setFailed(false);
    storyAnswers(storyId)
      .then((list) => {
        if (!cancelled) setAnswers(list);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, storyId]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.lg }]} onPress={() => {}}>
          <PanelGlass />
          <View style={styles.grabber} />
          <View style={styles.header}>
            <Ionicons name="chatbubbles-outline" size={18} color={c.text} />
            <Text style={styles.title}>{t('stories.answers_title', { count: answers?.length ?? 0 })}</Text>
          </View>

          {answers === null && !failed ? (
            <View style={styles.center}>
              <ActivityIndicator color={c.text} />
            </View>
          ) : failed ? (
            <View style={styles.center}>
              <Text style={styles.muted}>{t('stories.answers_failed')}</Text>
            </View>
          ) : (answers?.length ?? 0) === 0 ? (
            <View style={styles.center}>
              <Ionicons name="help-circle-outline" size={32} color={c.soft} />
              <Text style={styles.muted}>{t('stories.answers_empty')}</Text>
            </View>
          ) : (
            <FlatList
              data={answers}
              keyExtractor={(a) => String(a.id)}
              contentContainerStyle={styles.list}
              renderItem={({ item }) => (
                <View style={styles.row}>
                  <Avatar uri={item.avatar_uri} id={item.user_id} username={item.username} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name} numberOfLines={1}>
                      {item.display_name || item.username}
                    </Text>
                    {item.question ? (
                      <Text style={styles.question} numberOfLines={1}>
                        {item.question}
                      </Text>
                    ) : null}
                    <Text style={styles.body}>{item.body}</Text>
                  </View>
                  <Pressable
                    onPress={() => onShare(item)}
                    hitSlop={8}
                    style={styles.share}
                    accessibilityRole="button"
                    accessibilityLabel={t('stories.answer_share')}
                  >
                    <Ionicons name="arrow-redo-outline" size={16} color={c.text} />
                    <Text style={styles.shareText}>{t('stories.answer_share')}</Text>
                  </Pressable>
                </View>
              )}
            />
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const make = (c: PanelColors) => StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: {
    overflow: 'hidden',
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    paddingTop: Spacing.sm,
    maxHeight: '70%',
    minHeight: 220,
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: c.line,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  title: { ...Typography.bodyStrong, color: c.text },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, padding: Spacing.xl },
  muted: { ...Typography.body, color: c.soft, textAlign: 'center' },
  list: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm },
  name: { ...Typography.caption, color: c.soft },
  question: { ...Typography.caption, color: c.soft },
  body: { ...Typography.body, color: c.text },
  share: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    backgroundColor: c.quiet,
  },
  shareText: { ...Typography.label, color: c.text },
});
