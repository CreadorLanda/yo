import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import { Text } from '@/components/ui/text';
import { PanelGlass, usePanel, usePanelStyles, type PanelColors } from '@/components/story/story-panel';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { tune } from '@/data/color-math';
import { refreshCloseFriends, saveCloseFriends, useCloseFriends } from '@/data/close-friends-store';
import type { Story } from '@/data/mock';
import { showToast } from '@/data/toast-store';
import { inkOn } from '@/data/ink-on';
import { t } from '@/i18n';

/**
 * What the close-friends badge on a story means, after WhatsApp.
 *
 * On your own story: who it went to, with a way to the list. On someone
 * else's: they put you on their list, and you can put them on yours from here
 * in one tap.
 *
 * A reshare of a mention (#655) opens it too, from the "Reshared from a
 * mention" line: then it has two rows, the audience and where the story came
 * from, which opens the original while it can still be watched.
 */
export function CloseBadgeSheet({
  visible,
  story,
  onEditList,
  onOpenOriginal,
  onClose,
}: {
  visible: boolean;
  story: Story;
  /** Own story only: open the list editor. */
  onEditList: () => void;
  /** On a reshare: open the original story. */
  onOpenOriginal?: (storyId: string) => void;
  onClose: () => void;
}) {
  const c = usePanel();
  const styles = usePanelStyles(make);
  const mine = useCloseFriends();
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (visible && !story.isOwn) void refreshCloseFriends();
  }, [visible, story.isOwn]);

  const ring = story.closeColor ?? c.main;
  // The ring's colour as words: a list may be yellow, and the sheet white.
  const ringText = tune(ring, [c.sheet], 4.5);
  const ringInk = inkOn(ring);
  const label = story.closeName || t('stories.privacy_close');
  const name = story.user || story.username;
  const authorId = story.authorId;
  const onMyList = !!authorId && !!mine?.friends.some((f) => f.id === authorId);

  const addAuthor = async () => {
    if (!authorId || !mine || onMyList) return;
    setAdding(true);
    try {
      // The store was read on opening, so this keeps everyone already there.
      await saveCloseFriends([
        ...mine.friends,
        { id: authorId, name: story.user, username: story.username, avatarUri: story.avatarUri },
      ]);
      showToast(t('stories.close_badge_added', { name }), 'success');
    } catch {
      showToast(t('stories.close_save_failed'), 'error');
    }
    setAdding(false);
  };

  if (story.resharedFrom) {
    const from = story.resharedFrom;
    const originalId = from.storyId;
    const fromName = from.name || (from.username ? `@${from.username.replace(/^@/, '')}` : '');
    return (
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" />
        <ScreenSafeArea edges={['bottom']} style={styles.sheet}>
          <PanelGlass />
          <Pressable onPress={onClose} hitSlop={10} style={styles.close} accessibilityRole="button" accessibilityLabel={t('common.close')}>
            <Ionicons name="close" size={22} color={c.text} />
          </Pressable>

          <View style={styles.hero}>
            <View style={[styles.ring, { borderColor: ring }]}>
              <Avatar uri={from.avatarUri} id={from.authorId} username={from.username} size={104} />
            </View>
            <View style={[styles.chip, { borderColor: ring }]}>
              <Ionicons name="repeat" size={14} color={ringText} />
              <Text style={styles.chipLabel} numberOfLines={1}>
                {t('stories.reshare_mark')}
              </Text>
            </View>
          </View>

          <Text style={styles.title}>
            {story.isOwn ? t('stories.reshare_sheet_own_title') : t('stories.reshare_sheet_other_title', { name })}
          </Text>
          {fromName ? <Text style={styles.body}>{t('stories.reshare_sheet_body', { name: fromName })}</Text> : null}

          <View style={styles.rows}>
            {story.closeColor ? (
              <>
                <Pressable
                  onPress={story.isOwn ? onEditList : undefined}
                  disabled={!story.isOwn}
                  style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                  accessibilityRole={story.isOwn ? 'button' : undefined}
                >
                  {story.closeEmoji ? (
                    <Text style={styles.chipEmoji}>{story.closeEmoji}</Text>
                  ) : (
                    <Ionicons name="star" size={16} color={ringText} />
                  )}
                  <Text style={[styles.rowText, styles.rowGrow, { color: ringText }]} numberOfLines={1}>
                    {label}
                  </Text>
                  {story.isOwn ? <Ionicons name="chevron-forward" size={18} color={c.soft} /> : null}
                </Pressable>
                <View style={styles.rowDivider} />
              </>
            ) : null}
            <Pressable
              onPress={originalId && onOpenOriginal ? () => onOpenOriginal(originalId) : undefined}
              disabled={!originalId || !onOpenOriginal}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              accessibilityRole={originalId ? 'button' : undefined}
            >
              <Ionicons name="repeat" size={18} color={c.text} />
              <View style={styles.rowTextCol}>
                <Text style={styles.rowText} numberOfLines={1}>
                  {story.isOwn || !fromName ? t('stories.reshare_mark') : t('stories.reshare_of', { name: fromName })}
                </Text>
                {originalId ? null : (
                  <Text style={styles.rowHint} numberOfLines={1}>
                    {t('stories.reshare_original_gone')}
                  </Text>
                )}
              </View>
              {originalId ? <Ionicons name="chevron-forward" size={18} color={c.soft} /> : null}
            </Pressable>
          </View>

          <Pressable
            onPress={onClose}
            style={[styles.primary, { backgroundColor: ring }]}
            accessibilityRole="button"
          >
            <Text style={[styles.primaryText, { color: ringInk }]}>{t('common.ok')}</Text>
          </Pressable>
        </ScreenSafeArea>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" />
      <ScreenSafeArea edges={['bottom']} style={styles.sheet}>
        <PanelGlass />
        <Pressable onPress={onClose} hitSlop={10} style={styles.close} accessibilityRole="button" accessibilityLabel={t('common.close')}>
          <Ionicons name="close" size={22} color={c.text} />
        </Pressable>

        <View style={styles.hero}>
          <View style={[styles.ring, { borderColor: ring }]}>
            <Avatar uri={story.avatarUri} id={authorId} username={story.username} size={104} />
          </View>
          <View style={[styles.chip, { borderColor: ring }]}>
            {story.closeEmoji ? (
              <Text style={styles.chipEmoji}>{story.closeEmoji}</Text>
            ) : (
              <Ionicons name="star" size={14} color={ringText} />
            )}
            <Text style={styles.chipLabel} numberOfLines={1}>
              {label}
            </Text>
          </View>
        </View>

        <Text style={styles.title}>
          {story.isOwn ? t('stories.close_badge_own_title') : t('stories.close_badge_other_title', { name })}
        </Text>
        <Text style={styles.body}>
          {story.isOwn
            ? t('stories.close_badge_own_body', { list: label })
            : t('stories.close_badge_other_body', { name })}
        </Text>

        {story.isOwn ? (
          <>
            <Pressable
              onPress={onClose}
              style={[styles.primary, { backgroundColor: ring }]}
              accessibilityRole="button"
            >
              <Text style={[styles.primaryText, { color: ringInk }]}>{t('common.ok')}</Text>
            </Pressable>
            <Pressable onPress={onEditList} style={styles.secondary} accessibilityRole="button">
              <Text style={[styles.secondaryText, { color: ringText }]}>{t('stories.close_edit')}</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Pressable
              onPress={addAuthor}
              disabled={!mine || onMyList || adding || !authorId}
              style={[
                styles.primary,
                { backgroundColor: onMyList ? c.quiet : ring },
                !mine && { opacity: 0.5 },
              ]}
              accessibilityRole="button"
              accessibilityState={{ disabled: !mine || onMyList || adding }}
            >
              {adding || !mine ? (
                <ActivityIndicator color={ringInk} />
              ) : (
                <View style={styles.primaryRow}>
                  <Ionicons name={onMyList ? 'checkmark' : 'star'} size={17} color={onMyList ? c.text : ringInk} />
                  <Text style={[styles.primaryText, { color: onMyList ? c.text : ringInk }]} numberOfLines={1}>
                    {onMyList
                      ? t('stories.close_badge_already', { name })
                      : t('stories.close_badge_add', { name })}
                  </Text>
                </View>
              )}
            </Pressable>
            <Pressable onPress={onClose} style={styles.secondary} accessibilityRole="button">
              <Text style={styles.secondaryText}>{t('common.close')}</Text>
            </Pressable>
          </>
        )}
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
  hero: { alignItems: 'center', marginTop: Spacing.md },
  ring: { padding: 4, borderRadius: 999, borderWidth: 3 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: -14,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    backgroundColor: c.sheet,
    maxWidth: 260,
  },
  chipEmoji: { fontSize: 16 },
  chipLabel: { ...Typography.bodyStrong, color: c.text },
  title: { ...Typography.h2, color: c.text, textAlign: 'center', marginTop: Spacing.lg },
  body: { ...Typography.body, color: c.soft, textAlign: 'center', marginTop: Spacing.sm },
  primary: {
    marginTop: Spacing.xl,
    height: 52,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  primaryRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, maxWidth: '100%' },
  primaryText: { ...Typography.bodyStrong, flexShrink: 1 },
  secondary: { alignItems: 'center', paddingVertical: Spacing.md },
  rows: {
    marginTop: Spacing.xl,
    borderRadius: Radii.xl,
    backgroundColor: c.quiet,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    minHeight: 52,
  },
  rowPressed: { opacity: 0.7 },
  rowTextCol: { flex: 1, gap: 2 },
  rowGrow: { flex: 1 },
  rowText: { ...Typography.bodyStrong, color: c.text, flexShrink: 1 },
  rowHint: { ...Typography.caption, color: c.soft },
  rowDivider: { height: StyleSheet.hairlineWidth, backgroundColor: c.line, marginLeft: Spacing.lg },
  secondaryText: { ...Typography.bodyStrong, color: c.soft },
});
