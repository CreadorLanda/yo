import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { CloseFriendsSheet } from '@/components/story/close-friends-sheet';
import { usePanel, usePanelStyles, type PanelColors } from '@/components/story/story-panel';
import { PeoplePicker, type PickablePerson } from '@/components/ui/people-picker';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import { refreshCloseFriends, useCloseFriends } from '@/data/close-friends-store';
import { inkOn } from '@/data/ink-on';
import type { StoryVisibility } from '@/data/mock';
import { t } from '@/i18n';

/** Who gets a story, a post or a reel. The two lists never mix. */
export type SharedWith = {
  audience: StoryVisibility;
  /** With audience custom, the only people who get it. */
  onlyShareWith: PickablePerson[];
  /** Never get it, whatever the audience. */
  hideFrom: PickablePerson[];
};

/** What people may write under it. */
export type CommentRules = {
  allowComments: boolean;
  allowAnonReplies: boolean;
  /** Only you read the comments. */
  commentsPrivate: boolean;
};

type Icon = keyof typeof Ionicons.glyphMap;

/**
 * One choice of who sees it. "Except" is My contacts with a hide list: one
 * filter at a time, as in WhatsApp.
 */
type AudienceChoice = StoryVisibility | 'except';

const AUDIENCES: { id: AudienceChoice; icon: Icon; title: string; hint: string }[] = [
  { id: 'contacts', icon: 'people', title: 'stories.privacy_contacts', hint: 'stories.privacy_contacts_hint' },
  { id: 'except', icon: 'eye-off-outline', title: 'stories.privacy_except', hint: 'stories.privacy_except_hint' },
  { id: 'custom', icon: 'person-add-outline', title: 'stories.privacy_custom', hint: 'stories.privacy_custom_hint' },
  { id: 'public', icon: 'globe-outline', title: 'stories.privacy_public', hint: 'stories.privacy_public_hint' },
  { id: 'close', icon: 'star', title: 'stories.privacy_close', hint: 'stories.privacy_close_hint' },
];

function choiceOf(o: Pick<SharedWith, 'audience' | 'hideFrom'>): AudienceChoice {
  return o.audience === 'contacts' && o.hideFrom.length > 0 ? 'except' : o.audience;
}

const audienceOf = (o: Pick<SharedWith, 'audience' | 'hideFrom'>) =>
  AUDIENCES.find((a) => a.id === choiceOf(o)) ?? AUDIENCES[0];

export function audienceIcon(o: Pick<SharedWith, 'audience' | 'hideFrom'>): Icon {
  return audienceOf(o).icon;
}

/** "Contacts except 2", "Only Ana": who it is for, on one line. */
export function audienceLabel(o: SharedWith): string {
  const who = audienceOf(o);
  if (who.id === 'except') return t('stories.audience_except_count', { count: o.hideFrom.length });
  if (who.id !== 'custom') return t(who.title);
  return o.onlyShareWith.length === 1
    ? t('stories.audience_custom_one', { name: o.onlyShareWith[0].name || o.onlyShareWith[0].username })
    : t('stories.audience_custom_count', { count: o.onlyShareWith.length });
}

/** The same of something already published, where only how many is known. */
export function publishedTo(visibility: StoryVisibility, only: number, hidden: number): { icon: Icon; label: string } {
  const except = visibility === 'contacts' && hidden > 0;
  return {
    icon: AUDIENCES.find((a) => a.id === (except ? 'except' : visibility))?.icon ?? 'people',
    label: except
      ? t('stories.audience_except_count', { count: hidden })
      : visibility === 'custom' && only > 1
        ? t('stories.audience_custom_count', { count: only })
        : t(`stories.visibility_${visibility}`),
  };
}

/** It is for a few people the author chose, so it never leaves the app by itself. */
export function isForFew(o: SharedWith): boolean {
  return o.audience === 'close' || o.audience === 'custom' || o.hideFrom.length > 0;
}

/**
 * Whether it is for anybody at all: "only share with" and close friends with
 * nobody on the list are not.
 */
export function useReachesSomeone(o: SharedWith): boolean {
  const closeCount = useCloseFriends()?.friends.length;
  return (o.audience !== 'custom' || o.onlyShareWith.length > 0) && (o.audience !== 'close' || closeCount !== 0);
}

/** "Ana, Rui and 3 more": who is on a list, short enough for one line. */
function namesOf(people: PickablePerson[]): string {
  if (people.length === 0) return '';
  const shown = people.slice(0, 2).map((p) => p.name || p.username);
  const rest = people.length - shown.length;
  return rest > 0 ? t('stories.audience_names_more', { names: shown.join(', '), count: rest }) : shown.join(', ');
}

/** The five ways to choose who sees something, and the lists behind them. */
export function AudiencePicker({
  title,
  value,
  onChange,
}: {
  title: string;
  value: SharedWith;
  onChange: (next: SharedWith) => void;
}) {
  const c = usePanel();
  const styles = usePanelStyles(make);
  // Which list the people picker is editing, if it is open.
  const [picking, setPicking] = useState<'only' | 'hide' | null>(null);
  const [editingClose, setEditingClose] = useState(false);
  const closeFriends = useCloseFriends();
  useEffect(() => {
    void refreshCloseFriends();
  }, []);
  const closeCount = closeFriends?.friends.length;
  const choice = choiceOf(value);

  const choose = (id: AudienceChoice) => {
    // The two lists are choosing people: the picker opens, and the audience
    // changes once someone is on the list.
    if (id === 'custom') setPicking('only');
    else if (id === 'except') setPicking('hide');
    else {
      onChange({ audience: id, onlyShareWith: [], hideFrom: [] });
      // Close friends opens the list when it is already chosen, or when there
      // is nobody on it yet.
      if (id === 'close' && (choice === 'close' || closeCount === 0)) setEditingClose(true);
    }
  };

  const hintOf = (a: (typeof AUDIENCES)[number]) => {
    const people = a.id === 'custom' ? value.onlyShareWith : a.id === 'except' ? value.hideFrom : [];
    if (choice === a.id && people.length > 0) return namesOf(people);
    if (a.id !== 'close' || closeCount == null) return t(a.hint);
    return closeCount === 1 ? t('stories.close_count_one') : t('stories.close_count', { count: closeCount });
  };

  return (
    <>
      <ShareSection title={title}>
        {AUDIENCES.map((a, i) => {
          const active = choice === a.id;
          const closeColor = a.id === 'close' ? closeFriends?.color : undefined;
          return (
            <View key={a.id}>
              {i > 0 ? <ShareDivider /> : null}
              <Pressable
                onPress={() => choose(a.id)}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
              >
                <View style={[styles.rowIcon, active && { backgroundColor: closeColor ?? c.main }]}>
                  <Ionicons
                    name={a.icon}
                    size={17}
                    color={!active ? c.text : closeColor ? inkOn(closeColor, 3) : c.mainInk}
                  />
                </View>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{t(a.title)}</Text>
                  <Text style={styles.rowHint} numberOfLines={2}>
                    {hintOf(a)}
                  </Text>
                </View>
                <Ionicons
                  name={active ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={active ? c.focus : c.soft}
                />
              </Pressable>
            </View>
          );
        })}
      </ShareSection>

      <CloseFriendsSheet visible={editingClose} onClose={() => setEditingClose(false)} />

      <PeoplePicker
        visible={picking != null}
        title={picking === 'hide' ? t('stories.privacy_except') : t('stories.privacy_custom')}
        confirmLabel={t('common.done')}
        initialPicked={picking === 'hide' ? value.hideFrom : value.onlyShareWith}
        onClose={() => setPicking(null)}
        onConfirm={(people) => {
          // Picking one list empties the other: only one filter at a time.
          if (people.length > 0) {
            if (picking === 'hide') onChange({ audience: 'contacts', hideFrom: people, onlyShareWith: [] });
            else onChange({ audience: 'custom', onlyShareWith: people, hideFrom: [] });
          }
          setPicking(null);
        }}
      />
    </>
  );
}

/** Whether people may comment and, while they may, how. */
export function CommentToggles({
  hint,
  value,
  onChange,
}: {
  /** What allowing comments means here. */
  hint: string;
  value: CommentRules;
  onChange: (patch: Partial<CommentRules>) => void;
}) {
  return (
    <>
      <ToggleRow
        icon="chatbubbles-outline"
        title={t('stories.allow_comments')}
        hint={hint}
        value={value.allowComments}
        onChange={(v) => onChange({ allowComments: v })}
      />
      {value.allowComments ? (
        <>
          <ShareDivider />
          <ToggleRow
            icon="person-outline"
            title={t('stories.allow_anon_replies')}
            hint={t('stories.allow_anon_replies_hint')}
            value={value.allowAnonReplies}
            onChange={(v) => onChange({ allowAnonReplies: v })}
          />
          <ShareDivider />
          <ToggleRow
            icon="lock-closed-outline"
            title={t('stories.private_comments')}
            hint={t('stories.private_comments_hint')}
            value={value.commentsPrivate}
            onChange={(v) => onChange({ commentsPrivate: v })}
          />
        </>
      ) : null}
    </>
  );
}

export function ShareSection({ title, children }: { title: string; children: React.ReactNode }) {
  const styles = usePanelStyles(make);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

export function ShareDivider() {
  return <View style={usePanelStyles(make).divider} />;
}

export function ToggleRow({
  icon,
  title,
  hint,
  value,
  disabled,
  onChange,
}: {
  icon: Icon;
  title: string;
  hint: string;
  value: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  const c = usePanel();
  const styles = usePanelStyles(make);
  return (
    <Pressable
      onPress={() => !disabled && onChange(!value)}
      style={({ pressed }) => [styles.row, pressed && !disabled && styles.rowPressed, disabled && styles.rowDisabled]}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
    >
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={17} color={c.text} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowHint}>{hint}</Text>
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ false: c.line, true: c.main }}
        thumbColor={PlayColors.paper}
      />
    </Pressable>
  );
}

const make = (c: PanelColors) => StyleSheet.create({
  section: { gap: Spacing.sm },
  sectionTitle: {
    ...Typography.label,
    color: c.soft,
    paddingHorizontal: Spacing.xs,
  },
  card: {
    borderRadius: Radii.xl,
    backgroundColor: c.pane,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  rowPressed: { backgroundColor: c.quiet },
  rowDisabled: { opacity: 0.5 },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: Radii.pill,
    backgroundColor: c.quiet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...Typography.bodyStrong, color: c.text },
  rowHint: { ...Typography.caption, color: c.soft },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: c.line, marginLeft: 34 + Spacing.md * 2 },
});
