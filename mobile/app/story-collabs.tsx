import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { PeoplePicker, type PickablePerson } from '@/components/ui/people-picker';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { StoryCollabDTO } from '@/data/api/stories';
import { getCurrentUser } from '@/data/auth-store';
import {
  acceptCollabInvite,
  endCollab,
  inviteToCollab,
  refreshCollabs,
  removeFromCollab,
  startCollab,
  useCollabs,
} from '@/data/collab-store';
import { appAlert } from '@/data/dialog-store';
import { collabNames } from '@/data/story-collab';
import { showToast } from '@/data/toast-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Collaborative stories: one story several contacts add to.
 *
 * Start one by picking people, add your own part from here, and manage who is
 * in it. The owner can invite and remove people and end the story; anyone else
 * can leave. Someone invited sees the invite here and accepts or declines it
 * before they can add to the story. Watching happens in the story viewer,
 * where the parts play as one.
 */
export default function StoryCollabsScreen() {
  const { colors, card } = useTheme();
  const collabs = useCollabs();
  const me = getCurrentUser()?.id;
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [picking, setPicking] = useState<'new' | StoryCollabDTO | null>(null);
  // Opened from a push or the activity tab (#654): scroll to that story and
  // mark it, or say why it is no longer here.
  const { collab: focusId, gone } = useLocalSearchParams<{ collab?: string; gone?: string }>();
  const scrollRef = useRef<ScrollView>(null);
  const cardY = useRef<Record<string, number>>({});
  const scrolled = useRef(false);

  useEffect(() => {
    refreshCollabs()
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const failed = () => appAlert(t('chats.action_failed_title'), t('stories.collab_failed'));

  const create = (people: PickablePerson[]) => {
    setPicking(null);
    startCollab(title, people.map((p) => p.id))
      .then((c) => {
        if (!c) return;
        setTitle('');
        showToast(t('stories.collab_created'), 'success', 2200);
        addYours(c);
      })
      .catch(failed);
  };

  const invite = (c: StoryCollabDTO, people: PickablePerson[]) => {
    setPicking(null);
    if (people.length === 0) return;
    inviteToCollab(c.id, people.map((p) => p.id)).catch(failed);
  };

  const addYours = (c: StoryCollabDTO) =>
    router.push({ pathname: '/camera', params: { collabId: c.id, collabTitle: c.title } });

  const confirmRemove = (c: StoryCollabDTO, userId: string, name: string) =>
    appAlert(t('stories.collab_remove', { name }), t('stories.collab_remove_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('stories.collab_remove', { name }),
        style: 'destructive',
        onPress: () => void removeFromCollab(c.id, userId, false).catch(failed),
      },
    ]);

  const accept = (c: StoryCollabDTO) =>
    acceptCollabInvite(c.id)
      .then((ok) => {
        if (ok) showToast(t('stories.collab_accepted'), 'success', 2200);
      })
      .catch(failed);

  const decline = (c: StoryCollabDTO) => me && void removeFromCollab(c.id, me, true).catch(failed);

  const confirmLeave = (c: StoryCollabDTO) =>
    appAlert(t('stories.collab_leave'), t('stories.collab_leave_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('stories.collab_leave'),
        style: 'destructive',
        onPress: () => me && void removeFromCollab(c.id, me, true).catch(failed),
      },
    ]);

  const confirmEnd = (c: StoryCollabDTO) =>
    appAlert(t('stories.collab_end'), t('stories.collab_end_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('stories.collab_end'), style: 'destructive', onPress: () => void endCollab(c.id).catch(failed) },
    ]);

  const pickingCollab = picking && picking !== 'new' ? picking : null;

  const focusMissing = !!focusId && !loading && !collabs.some((c) => c.id === focusId);
  const goneLine =
    gone === 'removed'
      ? t('stories.collab_gone_removed')
      : gone === 'ended'
        ? t('stories.collab_gone_ended')
        : t('stories.collab_gone');

  // Each card says where it sits; the one asked for is scrolled to once.
  const placeCard = (id: string, y: number) => {
    cardY.current[id] = y;
    if (id === focusId && !scrolled.current) {
      scrolled.current = true;
      requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: Math.max(0, y - Spacing.lg), animated: true }));
    }
  };
  const cardBorder = (id: string) => (id === focusId ? colors.primary : colors.border);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top']}>
      <ScreenBackdrop />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button">
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>{t('stories.collab_title')}</Text>
          <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('stories.collab_hint')}</Text>
        </View>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.body}>
        {focusMissing ? (
          <View style={[styles.notice, { backgroundColor: card, borderColor: colors.border }]}>
            <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
            <Text style={[styles.hint, styles.noticeText, { color: colors.textSecondary }]}>{goneLine}</Text>
          </View>
        ) : null}
        <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
          <TextInput
            value={title}
            onChangeText={setTitle}
            maxLength={60}
            placeholder={t('stories.collab_name_placeholder')}
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text, borderColor: colors.border }]}
          />
          <Pressable
            onPress={() => setPicking('new')}
            style={[styles.primary, { backgroundColor: colors.primary }]}
            accessibilityRole="button"
          >
            <Ionicons name="people-outline" size={18} color={colors.onPrimary} />
            <Text style={[styles.primaryText, { color: colors.onPrimary }]}>{t('stories.collab_new')}</Text>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: Spacing.xl }} />
        ) : collabs.length === 0 ? (
          <Text style={[styles.empty, { color: colors.textSecondary }]}>{t('stories.collab_empty')}</Text>
        ) : (
          collabs.map((c) => {
            const { shown, more } = collabNames({ collab: c });
            const names = shown.join(', ');
            if (c.invited) {
              const owner = c.contributors.find((p) => p.is_owner);
              const ownerName = owner ? owner.display_name || owner.username : '';
              return (
                <View
                  key={c.id}
                  onLayout={(e) => placeCard(c.id, e.nativeEvent.layout.y)}
                  style={[styles.card, { backgroundColor: card, borderColor: cardBorder(c.id) }, c.id === focusId && styles.focused]}
                >
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                    {c.title || t('stories.collab_title')}
                  </Text>
                  <Text style={[styles.hint, { color: colors.textSecondary }]} numberOfLines={2}>
                    {t('stories.collab_invited', { name: ownerName })}
                  </Text>
                  <View style={styles.actions}>
                    <Pressable
                      onPress={() => accept(c)}
                      style={[styles.primary, styles.grow, { backgroundColor: colors.primary }]}
                      accessibilityRole="button"
                    >
                      <Ionicons name="checkmark" size={18} color={colors.onPrimary} />
                      <Text style={[styles.primaryText, { color: colors.onPrimary }]}>{t('stories.collab_accept')}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => decline(c)}
                      style={[styles.ghost, { borderColor: colors.border }]}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.ghostText, { color: colors.text }]}>{t('stories.collab_decline')}</Text>
                    </Pressable>
                  </View>
                </View>
              );
            }
            return (
              <View
                  key={c.id}
                  onLayout={(e) => placeCard(c.id, e.nativeEvent.layout.y)}
                  style={[styles.card, { backgroundColor: card, borderColor: cardBorder(c.id) }, c.id === focusId && styles.focused]}
                >
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                  {c.title || t('stories.collab_title')}
                </Text>
                <Text style={[styles.hint, { color: colors.textSecondary }]} numberOfLines={2}>
                  {more > 0 ? t('stories.collab_with_more', { names, count: more }) : t('stories.collab_with', { names })}
                </Text>

                {c.contributors.map((p) => {
                  const label = p.display_name || p.username;
                  const canRemove = c.is_owner && !p.is_owner;
                  return (
                    <View key={p.user_id} style={styles.person}>
                      <Avatar uri={p.avatar_uri ?? ''} id={p.user_id} username={p.username} size={32} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.personName, { color: colors.text }]} numberOfLines={1}>
                          {label}
                        </Text>
                        <Text style={[styles.hint, { color: colors.textSecondary }]}>
                          {p.is_owner
                            ? t('stories.collab_owner')
                            : p.pending
                              ? t('stories.collab_pending')
                              : `@${p.username}`}
                        </Text>
                      </View>
                      {canRemove ? (
                        <Pressable
                          onPress={() => confirmRemove(c, p.user_id, label)}
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel={t('stories.collab_remove', { name: label })}
                        >
                          <Ionicons name="close-circle-outline" size={22} color={colors.danger} />
                        </Pressable>
                      ) : null}
                    </View>
                  );
                })}

                <View style={styles.actions}>
                  <Pressable
                    onPress={() => addYours(c)}
                    style={[styles.primary, styles.grow, { backgroundColor: colors.primary }]}
                    accessibilityRole="button"
                  >
                    <Ionicons name="add" size={18} color={colors.onPrimary} />
                    <Text style={[styles.primaryText, { color: colors.onPrimary }]}>{t('stories.collab_add')}</Text>
                  </Pressable>
                  {c.is_owner ? (
                    <>
                      <Pressable
                        onPress={() => setPicking(c)}
                        style={[styles.ghost, { borderColor: colors.border }]}
                        accessibilityRole="button"
                      >
                        <Text style={[styles.ghostText, { color: colors.text }]}>{t('stories.collab_invite')}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => confirmEnd(c)}
                        style={[styles.ghost, { borderColor: colors.danger }]}
                        accessibilityRole="button"
                      >
                        <Text style={[styles.ghostText, { color: colors.danger }]}>{t('stories.collab_end')}</Text>
                      </Pressable>
                    </>
                  ) : (
                    <Pressable
                      onPress={() => confirmLeave(c)}
                      style={[styles.ghost, { borderColor: colors.danger }]}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.ghostText, { color: colors.danger }]}>{t('stories.collab_leave')}</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <PeoplePicker
        visible={picking !== null}
        title={t('stories.collab_pick')}
        confirmLabel={pickingCollab ? t('stories.collab_invite') : t('stories.collab_create')}
        excludeIds={pickingCollab ? pickingCollab.contributors.map((p) => p.user_id) : me ? [me] : []}
        allowEmpty={!!pickingCollab}
        onClose={() => setPicking(null)}
        onConfirm={(people) => (pickingCollab ? invite(pickingCollab, people) : create(people))}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
  },
  title: { ...Typography.h3 },
  hint: { ...Typography.caption },
  body: { padding: Spacing.lg, gap: Spacing.lg },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: Spacing.md, gap: Spacing.sm },
  input: { ...Typography.body, borderWidth: 1, borderRadius: Radii.md, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
  },
  primaryText: { ...Typography.bodyStrong },
  name: { ...Typography.bodyStrong },
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  personName: { ...Typography.body },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.sm },
  grow: { flex: 1 },
  ghost: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radii.pill, borderWidth: 1 },
  ghostText: { ...Typography.caption, fontWeight: '600' },
  empty: { ...Typography.body, textAlign: 'center', marginTop: Spacing.xl },
  focused: { borderWidth: 2 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.md,
  },
  noticeText: { flex: 1 },
});
