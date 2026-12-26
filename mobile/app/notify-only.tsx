import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SourceFace, sourceName } from '@/components/notifications/source-face';
import { SourcePicker } from '@/components/notifications/source-picker';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import {
  getNotifPrefs,
  patchNotifPrefs,
  putNotifOnly,
  type NotifCategory,
  type NotifPrefs,
  type NotifSource,
} from '@/data/api/notifications';
import { getCurrentUser } from '@/data/auth-store';
import { appAlert } from '@/data/dialog-store';
import {
  CATEGORIES,
  CHOOSABLE,
  chosenIn,
  noteNotifChoices,
  reachOf,
  stillOpen,
  useNotifChoices,
  withKind,
  type Reach,
} from '@/data/notif-only';
import { registerPushWithServer } from '@/data/push';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const ICONS: Record<NotifCategory, keyof typeof Ionicons.glyphMap> = {
  messages: 'chatbubble-outline',
  groups: 'people-outline',
  calls: 'call-outline',
  stories: 'images-outline',
  lives: 'radio-outline',
  channels: 'megaphone-outline',
  games: 'game-controller-outline',
};

const REACHES: readonly Reach[] = ['all', 'only', 'none'];

/** "Everyone", "No one", or the names of who was chosen, as many as say it. */
function reachText(prefs: NotifPrefs, category: NotifCategory): string {
  const reach = reachOf(prefs, category);
  if (reach !== 'only') return t(`notify_only.reach_${reach}`);
  const names = chosenIn(prefs, category).map(sourceName);
  return names.length > 2
    ? t('notify_only.names_more', { names: names.slice(0, 2).join(', '), count: names.length - 2 })
    : names.join(', ');
}

/**
 * Who and what may send a notification (Settings › Notifications): all, only
 * those chosen, or none, for each kind. A person, a group, a channel or a game.
 */
export default function NotifyOnlyScreen() {
  const { colors, card, isDark } = useTheme();
  const prefs = useNotifChoices();
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<NotifCategory | null>(null);
  /** "Only" was touched and nobody is chosen yet: nothing has changed until somebody is. */
  const [choosing, setChoosing] = useState<NotifCategory | null>(null);
  const [picking, setPicking] = useState<{ category: NotifCategory; kind: NotifSource['kind'] } | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  const load = useCallback(() => {
    setFailed(false);
    const me = getCurrentUser()?.id;
    getNotifPrefs()
      .then((p) => noteNotifChoices(me, p))
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  const save = (change: () => Promise<NotifPrefs>) => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    const me = getCurrentUser()?.id;
    change()
      .then((p) => noteNotifChoices(me, p))
      .catch(() => {
        appAlert(t('settings.privacy_failed_title'), t('settings.privacy_failed_body'));
        // Some of it may have been saved: show what the server has.
        load();
      })
      .finally(() => {
        busy.current = false;
        setSaving(false);
      });
  };

  /** Turning something on is when a phone that never asked has to ask. */
  const wantPushes = () => void registerPushWithServer().catch(() => {});

  const setReach = (category: NotifCategory, next: Reach) => {
    if (!prefs || busy.current) return;
    const chosen = chosenIn(prefs, category);
    if (next === 'only' && chosen.length === 0) {
      setChoosing(category);
      const kinds = CHOOSABLE[category];
      if (kinds.length === 1) setPicking({ category, kind: kinds[0] });
      return;
    }
    setChoosing(null);
    if (next === reachOf(prefs, category)) return;
    if (next === 'none') {
      save(() => patchNotifPrefs({ [category]: false }));
      return;
    }
    wantPushes();
    if (next === 'only') {
      save(() => patchNotifPrefs({ [category]: true }));
      return;
    }
    save(async () => {
      if (chosen.length) await putNotifOnly(category, []);
      return patchNotifPrefs({ [category]: true });
    });
  };

  const choose = (category: NotifCategory, next: NotifSource[]) => {
    if (!prefs) return;
    const before = chosenIn(prefs, category);
    if (next.length === before.length && next.every((n, i) => n.kind === before[i].kind && n.id === before[i].id)) return;
    if (next.length) {
      setChoosing(null);
      wantPushes();
    }
    save(() => putNotifOnly(category, next));
  };

  const remove = (category: NotifCategory, s: NotifSource) => {
    if (!prefs) return;
    const left = chosenIn(prefs, category).filter((c) => c.kind !== s.kind || c.id !== s.id);
    if (left.length) {
      choose(category, left);
      return;
    }
    askEmpty(category);
  };

  /** With nobody chosen it would be everybody again, which nobody asked for. */
  const askEmpty = (category: NotifCategory) =>
    appAlert(t('notify_only.last_title'), t('notify_only.last_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('notify_only.last_none'), onPress: () => setReach(category, 'none') },
      { text: t('notify_only.last_all'), onPress: () => choose(category, []) },
    ]);

  const others = prefs ? stillOpen(prefs) : [];
  const onlyThese = () =>
    appAlert(
      t('notify_only.others_off_title'),
      t('notify_only.others_off_body', { list: others.map((c) => t(`notify_only.${c}`)).join(', ') }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('notify_only.others_off_confirm'),
          onPress: () => save(() => patchNotifPrefs(Object.fromEntries(others.map((c) => [c, false])))),
        },
      ],
    );

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t('auth.back')}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {t('notify_only.title')}
        </Text>
        {saving ? <ActivityIndicator color={colors.primary} /> : null}
      </View>

      {!prefs ? (
        <View style={styles.center}>
          {failed ? (
            <>
              <Text style={[styles.note, styles.centered, { color: colors.textSecondary }]}>{t('notify_only.load_failed')}</Text>
              <PrimaryButton label={t('sessions.retry')} onPress={load} />
            </>
          ) : (
            <ActivityIndicator color={colors.primary} />
          )}
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          <Text style={[styles.note, { color: colors.textSecondary }]}>{t('notify_only.explain')}</Text>

          <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
            {CATEGORIES.map((category, i) => {
              const shown = open === category;
              const reach = choosing === category ? 'only' : reachOf(prefs, category);
              const chosen = chosenIn(prefs, category);
              const narrowed = reachOf(prefs, category) === 'only';
              return (
                <View
                  key={category}
                  style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider }}
                >
                  <Pressable
                    onPress={() => {
                      setChoosing(null);
                      setOpen(shown ? null : category);
                    }}
                    style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
                    accessibilityRole="button"
                    aria-expanded={shown}
                  >
                    <Ionicons name={ICONS[category]} size={21} color={colors.textSecondary} />
                    <Text style={[styles.rowLabel, { color: colors.text }]} numberOfLines={1}>
                      {t(`notify_only.${category}`)}
                    </Text>
                    <Text
                      style={[styles.rowValue, { color: narrowed ? colors.primary : colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {reachText(prefs, category)}
                    </Text>
                    <Ionicons name={shown ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
                  </Pressable>

                  {shown ? (
                    <View style={styles.inside}>
                      <View
                        style={[styles.segment, { backgroundColor: colors.surfaceMuted }]}
                        accessibilityRole="radiogroup"
                      >
                        {REACHES.map((r) => {
                          const on = r === reach;
                          return (
                            <Pressable
                              key={r}
                              onPress={() => setReach(category, r)}
                              disabled={saving}
                              style={[
                                styles.segmentItem,
                                on && { backgroundColor: colors.surface, borderColor: colors.border },
                              ]}
                              accessibilityRole="radio"
                              aria-checked={on}
                            >
                              <Text
                                style={[styles.segmentText, { color: on ? colors.text : colors.textSecondary }]}
                                numberOfLines={1}
                              >
                                {t(`notify_only.reach_${r}`)}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      {reach === 'only' ? (
                        <>
                          {chosen.length === 0 ? (
                            <Text style={[styles.hint, { color: colors.textSecondary }]}>
                              {t(`notify_only.choose_${category}`)}
                            </Text>
                          ) : (
                            <View style={styles.chips}>
                              {chosen.map((s) => (
                                <View
                                  key={`${s.kind}:${s.id}`}
                                  style={[styles.chip, { backgroundColor: colors.surfaceMuted }]}
                                >
                                  <SourceFace source={s} size={26} />
                                  <Text style={[styles.chipText, { color: colors.text }]} numberOfLines={1}>
                                    {sourceName(s)}
                                  </Text>
                                  <Pressable
                                    onPress={() => remove(category, s)}
                                    disabled={saving}
                                    hitSlop={8}
                                    accessibilityRole="button"
                                    accessibilityLabel={t('notify_only.remove', { name: sourceName(s) })}
                                  >
                                    <Ionicons name="close" size={16} color={colors.textSecondary} />
                                  </Pressable>
                                </View>
                              ))}
                            </View>
                          )}
                          <View style={styles.adds}>
                            {CHOOSABLE[category].map((kind) => (
                              <Pressable
                                key={kind}
                                onPress={() => setPicking({ category, kind })}
                                disabled={saving}
                                style={({ pressed }) => [
                                  styles.add,
                                  { borderColor: colors.border },
                                  pressed && { backgroundColor: colors.surfaceMuted },
                                ]}
                                accessibilityRole="button"
                              >
                                <Ionicons name="add" size={17} color={colors.primary} />
                                <Text style={[styles.addText, { color: colors.primary }]}>
                                  {t(`notify_only.add_${kind}`)}
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                        </>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>

          {others.length ? (
            <PrimaryButton
              variant="secondary"
              label={t('notify_only.others_off')}
              onPress={onlyThese}
              disabled={saving}
            />
          ) : null}

          <Text style={[styles.note, { color: colors.textMuted }]}>{t('notify_only.footnote')}</Text>
        </ScrollView>
      )}

      <SourcePicker
        kind={picking?.kind ?? null}
        chosen={prefs && picking ? chosenIn(prefs, picking.category) : []}
        onClose={() => setPicking(null)}
        onConfirm={(kind, picked) => {
          if (!prefs || !picking) return;
          const before = chosenIn(prefs, picking.category);
          const next = withKind(before, kind, picked);
          if (before.length && !next.length) askEmpty(picking.category);
          else choose(picking.category, next);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  title: { ...Typography.h3, flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.lg, padding: Spacing.xl },
  centered: { textAlign: 'center' },
  body: { padding: Spacing.lg, paddingBottom: Spacing.xxxl, gap: Spacing.lg },
  note: { ...Typography.caption },
  card: { borderRadius: Radii.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: Sizes.control,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
  },
  rowLabel: { ...Typography.body },
  rowValue: { ...Typography.callout, flex: 1, textAlign: 'right' },
  inside: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg, gap: Spacing.md },
  segment: { flexDirection: 'row', borderRadius: Radii.md, padding: 3, gap: 3 },
  segmentItem: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
  },
  segmentText: { ...Typography.label },
  hint: { ...Typography.caption },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    maxWidth: '100%',
    paddingLeft: 5,
    paddingRight: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  chipText: { ...Typography.label, flexShrink: 1 },
  adds: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  addText: { ...Typography.label },
});
