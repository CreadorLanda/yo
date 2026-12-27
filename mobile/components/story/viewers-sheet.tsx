import Ionicons from '@expo/vector-icons/Ionicons';
import { Avatar } from '@/components/ui/avatar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { PanelGlass, usePanel, usePanelStyles, type PanelColors } from '@/components/story/story-panel';
import { FlatList, ScrollView, SheetModal } from '@/components/ui/sheet';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { listPostReactors } from '@/data/api/posts';
import { storyViewers, type StoryViewer } from '@/data/api/stories';
import { emojisLeft, viewersToShow } from '@/data/story-viewers';
import { t } from '@/i18n';

type Person = Omit<StoryViewer, 'viewed_at'>;

/** Who has seen a story, and what each of them left on it. */
export function ViewersSheet({
  visible,
  storyId,
  totalViewers,
  pollOptions,
  onClose,
}: {
  visible: boolean;
  storyId: string;
  totalViewers: number;
  /** The options of each poll on the story, by sticker index, so each row can say what that viewer picked. */
  pollOptions?: Record<number, string[]>;
  onClose: () => void;
}) {
  const load = useCallback(() => storyViewers(storyId), [storyId]);
  return (
    <PeopleSheet
      visible={visible}
      load={load}
      icon="eye-outline"
      title={(count) => t('stories.views', { count: count ?? totalViewers })}
      empty={{ icon: 'eye-off-outline', text: t('stories.viewers_empty') }}
      pollOptions={pollOptions}
      onClose={onClose}
    />
  );
}

/** Who reacted to a post, for its author. */
export function ReactorsSheet({ visible, postId, onClose }: { visible: boolean; postId: string; onClose: () => void }) {
  const load = useCallback(() => listPostReactors(postId), [postId]);
  return (
    <PeopleSheet
      visible={visible}
      load={load}
      icon="heart-outline"
      title={() => t('stories.reactions')}
      empty={{ icon: 'heart-outline', text: t('posts.reactions_empty') }}
      onClose={onClose}
    />
  );
}

/**
 * People and the emoji they left. Whoever reacted comes first, and the emoji at
 * the top leave only the people who used that one.
 */
function PeopleSheet({
  visible,
  load,
  icon,
  title,
  empty,
  pollOptions,
  onClose,
}: {
  visible: boolean;
  /** Asked each time the sheet opens. */
  load: () => Promise<Person[]>;
  icon: keyof typeof Ionicons.glyphMap;
  /** For how many there are, once that is known. */
  title: (count?: number) => string;
  empty: { icon: keyof typeof Ionicons.glyphMap; text: string };
  pollOptions?: Record<number, string[]>;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const c = usePanel();
  const styles = usePanelStyles(make);
  const [viewers, setViewers] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [only, setOnly] = useState<string | null>(null);
  const emojis = useMemo(() => emojisLeft(viewers ?? []), [viewers]);
  const shown = useMemo(() => viewersToShow(viewers ?? [], only), [viewers, only]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    setViewers(null);
    setOnly(null);
    setFailed(false);
    load()
      .then((list) => {
        if (!cancelled) setViewers(list ?? []);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, load]);

  return (
    <SheetModal visible={visible} onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.lg }]} onPress={() => {}}>
          <PanelGlass />
          <View style={styles.grabber} />

          <View style={styles.header}>
            <Ionicons name={icon} size={18} color={c.text} />
            <Text style={styles.title}>{title(viewers?.length)}</Text>
          </View>

          {emojis.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filters}
              contentContainerStyle={styles.filterRow}
            >
              {[null, ...emojis].map((e) => (
                <Pressable
                  key={e?.emoji ?? 'all'}
                  onPress={() => setOnly(e?.emoji ?? null)}
                  style={[styles.filter, only === (e?.emoji ?? null) && styles.filterOn]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: only === (e?.emoji ?? null) }}
                  accessibilityLabel={e ? t('stories.viewers_with', { emoji: e.emoji }) : t('stories.viewers_all')}
                >
                  <Text style={styles.filterText}>{e ? `${e.emoji} ${e.count}` : t('stories.viewers_all')}</Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}

          {viewers === null && !failed ? (
            <View style={styles.center}>
              <ActivityIndicator color={c.text} />
            </View>
          ) : failed ? (
            <View style={styles.center}>
              <Text style={styles.muted}>{t('stories.viewers_failed')}</Text>
            </View>
          ) : (viewers?.length ?? 0) === 0 ? (
            <View style={styles.center}>
              <Ionicons name={empty.icon} size={32} color={c.soft} />
              <Text style={styles.muted}>{empty.text}</Text>
            </View>
          ) : (
            <FlatList
              data={shown}
              keyExtractor={(v) => v.user_id}
              contentContainerStyle={styles.list}
              renderItem={({ item }) => {
                // Every emoji they left, not just the first: with several
                // allowed, showing one hides the rest from the only person
                // who can see this list. `emojis` is absent on a server that
                // predates them, so fall back to `emoji`.
                const left = item.emojis ?? (item.emoji ? [item.emoji] : []);
                // Every poll they answered; an older server sends one vote,
                // on the story's first poll.
                const votes =
                  item.poll_votes ??
                  (item.poll_vote != null
                    ? [{ sticker: Number(Object.keys(pollOptions ?? {})[0] ?? 0), option: item.poll_vote }]
                    : []);
                const picked = votes
                  .map((v) => pollOptions?.[v.sticker]?.[v.option])
                  .filter((o): o is string => !!o)
                  .join(' · ');
                return (
                  <View style={styles.row}>
                    <Avatar uri={item.avatar_uri} id={item.user_id} username={item.username} size={44} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name} numberOfLines={1}>
                        {item.display_name || item.username}
                      </Text>
                      <Text style={styles.handle} numberOfLines={1}>
                        @{item.username}
                      </Text>
                      {picked ? (
                        <Text style={styles.handle} numberOfLines={1}>
                          {t('stories.poll_voted', { option: picked })}
                        </Text>
                      ) : null}
                    </View>
                    {left.length > 0 ? (
                      <Text style={styles.emoji} numberOfLines={1}>
                        {left.join(' ')}
                      </Text>
                    ) : null}
                  </View>
                );
              }}
            />
          )}
        </Pressable>
      </Pressable>
    </SheetModal>
  );
}

const make = (c: PanelColors) => StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end' },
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
  filters: { flexGrow: 0, flexShrink: 0 },
  filterRow: { gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.sm },
  filter: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: c.quiet,
  },
  filterOn: { borderColor: c.focus },
  filterText: { ...Typography.label, color: c.text },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, padding: Spacing.xl },
  muted: { ...Typography.body, color: c.soft, textAlign: 'center' },
  list: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm },
  name: { ...Typography.body, color: c.text },
  handle: { ...Typography.caption, color: c.soft },
  emoji: { fontSize: 22 },
});
