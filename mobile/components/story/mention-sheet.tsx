import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import { Text } from '@/components/ui/text';
import { PanelGlass, usePanel, usePanelStyles, type PanelColors } from '@/components/story/story-panel';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { Story } from '@/data/mock';
import { mentionWhereKey } from '@/data/story-reshare-policy';
import { t } from '@/i18n';

/**
 * "You were mentioned…" on a story that names you (#655): who did it and
 * where, and, when the author allows it, the way to add the story to your
 * own status.
 */
export function MentionSheet({
  visible,
  story,
  busy,
  onReshare,
  onClose,
}: {
  visible: boolean;
  story: Story;
  /** The story's file is being fetched for the editor. */
  busy: boolean;
  onReshare: () => void;
  onClose: () => void;
}) {
  const c = usePanel();
  const styles = usePanelStyles(make);
  const name = story.user || story.username;
  const fromComment = story.mentionKind === 'comment';
  // Only a mention by the author lets you reshare; one in a comment is not
  // theirs to give, so the sheet does not suggest it was refused.
  const refused = !fromComment && !story.canReshare && (story.kind === 'image' || story.kind === 'video');

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" />
      <ScreenSafeArea edges={['bottom']} style={styles.sheet}>
        <PanelGlass />
        <Pressable
          onPress={onClose}
          hitSlop={10}
          style={styles.close}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        >
          <Ionicons name="close" size={22} color={c.text} />
        </Pressable>

        <View style={styles.hero}>
          {fromComment ? (
            <View style={[styles.badge, { backgroundColor: c.main }]}>
              <Ionicons name="chatbubble-outline" size={40} color={c.mainInk} />
            </View>
          ) : (
            <Avatar uri={story.avatarUri} id={story.authorId} username={story.username} size={88} />
          )}
          <View style={[styles.at, { backgroundColor: c.main }]}>
            <Ionicons name="at" size={16} color={c.mainInk} />
          </View>
        </View>

        <Text style={styles.title}>{t('stories.mention_sheet_title')}</Text>
        <Text style={styles.body}>{t(mentionWhereKey(story.mentionKind), { name })}</Text>
        {refused ? <Text style={styles.hint}>{t('stories.reshare_off_hint', { name })}</Text> : null}

        {story.canReshare ? (
          <Pressable
            onPress={onReshare}
            disabled={busy}
            style={({ pressed }) => [
              styles.primary,
              { backgroundColor: c.main },
              pressed && { opacity: 0.9 },
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: busy }}
          >
            {busy ? (
              <ActivityIndicator color={c.mainInk} />
            ) : (
              <View style={styles.primaryRow}>
                <Ionicons name="add-circle-outline" size={18} color={c.mainInk} />
                <Text style={[styles.primaryText, { color: c.mainInk }]}>{t('stories.reshare_add')}</Text>
              </View>
            )}
          </Pressable>
        ) : null}
        <Pressable onPress={onClose} style={styles.secondary} accessibilityRole="button">
          <Text style={styles.secondaryText}>{t('common.close')}</Text>
        </Pressable>
      </ScreenSafeArea>
    </Modal>
  );
}

const make = (c: PanelColors) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    overflow: 'hidden',
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.lg,
  },
  close: {
    position: 'absolute',
    top: Spacing.lg,
    right: Spacing.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: c.quiet,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  hero: { alignSelf: 'center', marginTop: Spacing.md },
  badge: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
  at: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: c.sheet,
  },
  title: { ...Typography.h2, color: c.text, textAlign: 'center', marginTop: Spacing.lg },
  body: { ...Typography.body, color: c.soft, textAlign: 'center', marginTop: Spacing.sm },
  hint: { ...Typography.caption, color: c.soft, textAlign: 'center', marginTop: Spacing.sm },
  primary: {
    marginTop: Spacing.xl,
    height: 52,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  primaryRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  primaryText: { ...Typography.bodyStrong },
  secondary: { alignItems: 'center', paddingVertical: Spacing.md },
  secondaryText: { ...Typography.bodyStrong, color: c.soft },
});
