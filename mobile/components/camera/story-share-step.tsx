import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';

import { SlideThumb } from '@/components/post/slide-thumb';
import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import { CloseFriendsSheet } from '@/components/story/close-friends-sheet';
import { PeoplePicker, type PickablePerson } from '@/components/ui/people-picker';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { MomentVisibility } from '@/data/api/stories';
import { momentAudiences, momentReach, momentRequest, type MomentAudience } from '@/data/moment-audience';
import { refreshCloseFriends, useCloseFriends } from '@/data/close-friends-store';
import type { StoryVisibility } from '@/data/mock';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Everything about who sees a story and for how long, chosen on a step of its
 * own after the editor, the way WhatsApp's status flow does it. On the editor
 * these filled half the canvas.
 */
export type StoryShareOptions = {
  audience: StoryVisibility;
  ttlHours: number;
  anonymous: boolean;
  allowComments: boolean;
  allowAnonReplies: boolean;
  /** Only you read the comments. */
  commentsPrivate: boolean;
  /** Keep it on the profile as a moment after it expires. */
  keepMoment: boolean;
  /** What was picked; momentReach says who that is on this story. */
  momentAudience: MomentVisibility;
  /** With audience custom, the only people who get the story. */
  onlyShareWith: PickablePerson[];
  /** Never get the story, whatever the audience, nor see it as a moment. */
  hideFrom: PickablePerson[];
  /** The people the story mentions may add it to their own status (#655). */
  allowMentionReshare: boolean;
};

/** Must stay inside the server's 1..72 bound (StoryTTLMinHours..Max). */
export const TTL_CHOICES = [1, 3, 6, 12, 24, 36, 48, 72] as const;

/**
 * One choice of who sees the story. "Except" is My contacts with a hide list:
 * one filter at a time, as in WhatsApp, so the two lists never mix.
 */
type AudienceChoice = StoryVisibility | 'except';

const AUDIENCES: { id: AudienceChoice; icon: keyof typeof Ionicons.glyphMap; title: string; hint: string }[] = [
  { id: 'contacts', icon: 'people', title: 'stories.privacy_contacts', hint: 'stories.privacy_contacts_hint' },
  { id: 'except', icon: 'eye-off-outline', title: 'stories.privacy_except', hint: 'stories.privacy_except_hint' },
  { id: 'custom', icon: 'person-add-outline', title: 'stories.privacy_custom', hint: 'stories.privacy_custom_hint' },
  { id: 'public', icon: 'globe-outline', title: 'stories.privacy_public', hint: 'stories.privacy_public_hint' },
  { id: 'close', icon: 'star', title: 'stories.privacy_close', hint: 'stories.privacy_close_hint' },
];

function choiceOf(o: Pick<StoryShareOptions, 'audience' | 'hideFrom'>): AudienceChoice {
  return o.audience === 'contacts' && o.hideFrom.length > 0 ? 'except' : o.audience;
}

export function audienceIcon(o: Pick<StoryShareOptions, 'audience' | 'hideFrom'>): keyof typeof Ionicons.glyphMap {
  const id = choiceOf(o);
  return (AUDIENCES.find((x) => x.id === id) ?? AUDIENCES[0]).icon;
}

/** "Ana, Rui and 3 more": who is on a list, short enough for one line. */
function namesOf(people: PickablePerson[]): string {
  if (people.length === 0) return '';
  const shown = people.slice(0, 2).map((p) => p.name || p.username);
  const rest = people.length - shown.length;
  return rest > 0 ? t('stories.audience_names_more', { names: shown.join(', '), count: rest }) : shown.join(', ');
}

const MOMENT_AUDIENCES: Record<MomentAudience, { icon: keyof typeof Ionicons.glyphMap; label: string }> = {
  public: { icon: 'globe-outline', label: 'stories.moments_audience_public' },
  contacts: { icon: 'people-outline', label: 'stories.moments_audience_contacts' },
  same: { icon: 'people-circle-outline', label: 'stories.moments_audience_same' },
  private: { icon: 'lock-closed-outline', label: 'stories.moments_audience_private' },
};

export function ttlLabel(h: number): string {
  if (h === 1) return t('stories.duration_1h');
  if (h === 72) return t('stories.duration_max');
  return t('stories.duration_hours', { count: h });
}

/** "Os meus contactos · 24h", for the pill on the editor. */
export function shareSummary(o: StoryShareOptions): string {
  const choice = choiceOf(o);
  const who = AUDIENCES.find((a) => a.id === choice) ?? AUDIENCES[0];
  const label =
    choice === 'except'
      ? t('stories.audience_except_count', { count: o.hideFrom.length })
      : choice !== 'custom'
        ? t(who.title)
        : o.onlyShareWith.length === 1
          ? t('stories.audience_custom_one', { name: o.onlyShareWith[0].name || o.onlyShareWith[0].username })
          : t('stories.audience_custom_count', { count: o.onlyShareWith.length });
  return `${label} · ${ttlLabel(o.ttlHours)}`;
}

/** A moment would name the author of an anonymous story; the server refuses it. */
export function keepsMoment(o: StoryShareOptions): boolean {
  return o.keepMoment && !o.anonymous;
}

export function StoryShareStep({
  options,
  onChange,
  onBack,
  onShare,
  onSaveDraft,
  reshareOf,
  namesAuthor,
  previewUri,
  previewKind = 'image',
  previewAccent,
}: {
  options: StoryShareOptions;
  onChange: (next: StoryShareOptions) => void;
  onBack: () => void;
  onShare: () => void;
  /** Keep the story on this device and post it later. */
  onSaveDraft?: () => void;
  /**
   * Set on a reshare of a mention (#655): whose story it is. Such a story is
   * neither anonymous nor a moment, so those choices are not offered.
   */
  reshareOf?: string;
  /** Something on the story says whose it is, so it cannot be anonymous. */
  namesAuthor?: boolean;
  /** The photo or video frame being shared; absent for a plain text story. */
  previewUri?: string | null;
  /** A video's thumbnail is its first frame, taken on the device. */
  previewKind?: 'image' | 'video';
  previewAccent: string;
}) {
  const { colors } = useTheme();
  const set = (patch: Partial<StoryShareOptions>) => onChange({ ...options, ...patch });
  const moment = keepsMoment(options);
  const momentChoices = momentAudiences(options.audience).map((who) => ({ id: momentRequest(who), ...MOMENT_AUDIENCES[who] }));
  const momentPicked = momentRequest(momentReach(options.audience, options.momentAudience));
  // Which list the people picker is editing, if it is open.
  const [picking, setPicking] = useState<'only' | 'hide' | null>(null);
  const [editingClose, setEditingClose] = useState(false);
  const closeFriends = useCloseFriends();
  useEffect(() => {
    void refreshCloseFriends();
  }, []);
  const closeCount = closeFriends?.friends.length;
  // "Only share with" or a close-friends list with nobody on it would share
  // with no one.
  const canShare =
    (options.audience !== 'custom' || options.onlyShareWith.length > 0) &&
    (options.audience !== 'close' || closeCount !== 0);
  const choice = choiceOf(options);

  return (
    <Animated.View entering={SlideInRight.duration(240)} exiting={SlideOutRight.duration(200)} style={styles.root}>
      <ScreenSafeArea style={styles.safe} edges={['top', 'bottom']} extraTop={Spacing.sm}>
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel={t('auth.back')}>
            <Ionicons name="chevron-back" size={26} color={CameraColors.onStage} />
          </Pressable>
          <Text style={styles.title}>{t('stories.share_step_title')}</Text>
          <View style={styles.back} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.preview}>
            <View style={[styles.thumb, { backgroundColor: previewAccent }]}>
              {previewUri ? <SlideThumb uri={previewUri} kind={previewKind} style={StyleSheet.absoluteFill} /> : null}
            </View>
            <View style={styles.previewText}>
              <Text style={styles.previewTitle}>{t('stories.share_step_preview')}</Text>
              <Text style={styles.previewHint}>{shareSummary(options)}</Text>
            </View>
          </View>

          <Section title={t('stories.who_sees')}>
            {AUDIENCES.map((a, i) => {
              const active = choice === a.id;
              const people = a.id === 'custom' ? options.onlyShareWith : a.id === 'except' ? options.hideFrom : [];
              return (
                <View key={a.id}>
                  {i > 0 ? <View style={styles.divider} /> : null}
                  <Pressable
                    onPress={() => {
                      // The two lists are choosing people: the picker opens,
                      // and the audience changes once someone is on the list.
                      if (a.id === 'custom') setPicking('only');
                      else if (a.id === 'except') setPicking('hide');
                      else {
                        set({ audience: a.id, onlyShareWith: [], hideFrom: [] });
                        // Close friends opens the list when it is already
                        // chosen, or when there is nobody on it yet.
                        if (a.id === 'close' && (active || closeCount === 0)) setEditingClose(true);
                      }
                    }}
                    style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                  >
                    <View
                      style={[
                        styles.rowIcon,
                        active && {
                          backgroundColor:
                            a.id === 'close' && closeFriends ? closeFriends.color : colors.primary,
                        },
                      ]}
                    >
                      <Ionicons name={a.icon} size={17} color={CameraColors.onStage} />
                    </View>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>{t(a.title)}</Text>
                      <Text style={styles.rowHint} numberOfLines={1}>
                        {active && people.length > 0
                          ? namesOf(people)
                          : a.id === 'close' && closeCount != null
                            ? closeCount === 1
                              ? t('stories.close_count_one')
                              : t('stories.close_count', { count: closeCount })
                            : t(a.hint)}
                      </Text>
                    </View>
                    <Ionicons
                      name={active ? 'radio-button-on' : 'radio-button-off'}
                      size={22}
                      color={active ? colors.primary : CameraColors.onStageFaint}
                    />
                  </Pressable>
                </View>
              );
            })}
          </Section>

          {reshareOf != null ? (
            <View style={styles.reshareNote}>
              <Ionicons name="repeat" size={18} color={CameraColors.onStageMuted} />
              <Text style={styles.reshareNoteText} numberOfLines={2}>
                {reshareOf
                  ? t('stories.reshare_of', { name: reshareOf })
                  : t('stories.reshare_mark')}
              </Text>
            </View>
          ) : null}

          {reshareOf != null ? null : (
          <Section title={t('stories.moments_section')}>
            <ToggleRow
              icon="albums-outline"
              title={t('stories.moments_keep')}
              hint={options.anonymous ? t('stories.moments_anon_hint') : t('stories.moments_keep_hint')}
              value={moment}
              disabled={options.anonymous}
              onChange={(v) => set({ keepMoment: v })}
            />
            {moment ? (
              <View style={styles.segment}>
                {momentChoices.map((m) => {
                  const active = momentPicked === m.id;
                  return (
                    <Pressable
                      key={m.id}
                      onPress={() => set({ momentAudience: m.id })}
                      style={[styles.segmentItem, active && { backgroundColor: colors.primary }]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                    >
                      <Ionicons
                        name={m.icon}
                        size={15}
                        color={active ? colors.onPrimary : CameraColors.onStageMuted}
                      />
                      <Text style={[styles.segmentText, { color: active ? colors.onPrimary : CameraColors.onStageMuted }]}>
                        {t(m.label)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </Section>
          )}

          <Section title={t('stories.duration_label')}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ttlRow}>
              {TTL_CHOICES.map((h) => {
                const active = options.ttlHours === h;
                return (
                  <Pressable
                    key={h}
                    onPress={() => set({ ttlHours: h })}
                    style={[
                      styles.ttlChip,
                      active && { backgroundColor: colors.primary, borderColor: colors.primary },
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.ttlText, { color: active ? colors.onPrimary : CameraColors.onStageMuted }]}>
                      {ttlLabel(h)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Section>

          <Section title={t('stories.more_options')}>
            {reshareOf != null ? null : (
              <>
                <ToggleRow
                  icon="eye-off-outline"
                  title={t('stories.post_anonymous')}
                  hint={t(namesAuthor ? 'play.rank_not_anonymous' : 'stories.post_anonymous_hint')}
                  value={options.anonymous}
                  disabled={namesAuthor}
                  onChange={(v) => set({ anonymous: v })}
                />
                <View style={styles.divider} />
                {/* An anonymous story is never reshared: it would say whose it is. */}
                {options.anonymous ? null : (
                  <>
                    <ToggleRow
                      icon="repeat"
                      title={t('stories.allow_mention_reshare')}
                      hint={t('stories.allow_mention_reshare_hint')}
                      value={options.allowMentionReshare}
                      onChange={(v) => set({ allowMentionReshare: v })}
                    />
                    <View style={styles.divider} />
                  </>
                )}
              </>
            )}
            <ToggleRow
              icon="chatbubbles-outline"
              title={t('stories.allow_comments')}
              hint={t('stories.allow_comments_hint')}
              value={options.allowComments}
              onChange={(v) => set({ allowComments: v })}
            />
            {options.allowComments ? (
              <>
                <View style={styles.divider} />
                <ToggleRow
                  icon="person-outline"
                  title={t('stories.allow_anon_replies')}
                  hint={t('stories.allow_anon_replies_hint')}
                  value={options.allowAnonReplies}
                  onChange={(v) => set({ allowAnonReplies: v })}
                />
                <View style={styles.divider} />
                <ToggleRow
                  icon="lock-closed-outline"
                  title={t('stories.private_comments')}
                  hint={t('stories.private_comments_hint')}
                  value={options.commentsPrivate}
                  onChange={(v) => set({ commentsPrivate: v })}
                />
              </>
            ) : null}
          </Section>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={onShare}
            disabled={!canShare}
            style={({ pressed }) => [
              styles.shareBtn,
              { backgroundColor: colors.primary },
              !canShare && { opacity: 0.4 },
              pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 },
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canShare }}
          >
            <Ionicons name="paper-plane" size={18} color={colors.onPrimary} />
            <Text style={[styles.shareText, { color: colors.onPrimary }]}>{t('stories.share_story')}</Text>
          </Pressable>
          {onSaveDraft ? (
            <Pressable
              onPress={onSaveDraft}
              style={({ pressed }) => [styles.draftBtn, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
            >
              <Ionicons name="download-outline" size={17} color={colors.text} />
              <Text style={[styles.draftText, { color: colors.text }]}>{t('stories.save_draft')}</Text>
            </Pressable>
          ) : null}
        </View>
      </ScreenSafeArea>

      <CloseFriendsSheet visible={editingClose} onClose={() => setEditingClose(false)} />

      <PeoplePicker
        visible={picking != null}
        title={picking === 'hide' ? t('stories.privacy_except') : t('stories.privacy_custom')}
        confirmLabel={t('common.done')}
        initialPicked={picking === 'hide' ? options.hideFrom : options.onlyShareWith}
        onClose={() => setPicking(null)}
        onConfirm={(people) => {
          // Picking one list empties the other: only one filter at a time.
          if (people.length > 0) {
            if (picking === 'hide') set({ audience: 'contacts', hideFrom: people, onlyShareWith: [] });
            else set({ audience: 'custom', onlyShareWith: people, hideFrom: [] });
          }
          setPicking(null);
        }}
      />
    </Animated.View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function ToggleRow({
  icon,
  title,
  hint,
  value,
  disabled,
  onChange,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  hint: string;
  value: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => !disabled && onChange(!value)}
      style={({ pressed }) => [styles.row, pressed && !disabled && styles.rowPressed, disabled && styles.rowDisabled]}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
    >
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={17} color={CameraColors.onStage} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowHint}>{hint}</Text>
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ false: CameraColors.hairline, true: colors.primary }}
        thumbColor={CameraColors.onStage}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, backgroundColor: CameraColors.stage },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.h3, color: CameraColors.onStage },
  scroll: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl, gap: Spacing.xl },
  preview: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingTop: Spacing.sm },
  thumb: { width: 54, height: 92, borderRadius: Radii.md, overflow: 'hidden' },
  previewText: { flex: 1, gap: 2 },
  previewTitle: { ...Typography.bodyStrong, color: CameraColors.onStage },
  previewHint: { ...Typography.caption, color: CameraColors.onStageMuted },
  section: { gap: Spacing.sm },
  sectionTitle: {
    ...Typography.micro,
    color: CameraColors.onStageFaint,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    paddingHorizontal: Spacing.xs,
  },
  card: {
    borderRadius: Radii.xl,
    backgroundColor: CameraColors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: CameraColors.hairline,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  rowPressed: { backgroundColor: CameraColors.controlActive },
  rowDisabled: { opacity: 0.5 },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.controlActive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...Typography.bodyStrong, color: CameraColors.onStage },
  rowHint: { ...Typography.caption, color: CameraColors.onStageMuted },
  reshareNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.xl,
    backgroundColor: CameraColors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: CameraColors.hairline,
  },
  reshareNoteText: { ...Typography.caption, color: CameraColors.onStageMuted, flex: 1 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: CameraColors.hairline, marginLeft: 34 + Spacing.md * 2 },
  segment: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.md,
    padding: Spacing.xs,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.control,
  },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
  },
  segmentText: { ...Typography.caption, fontWeight: '700' },
  ttlRow: { gap: Spacing.sm, padding: Spacing.md },
  ttlChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: CameraColors.hairline,
  },
  ttlText: { ...Typography.caption, fontWeight: '700' },
  footer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.sm },
  shareBtn: {
    minHeight: 54,
    borderRadius: Radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  shareText: { ...Typography.bodyStrong, fontSize: 16 },
  draftBtn: {
    minHeight: 44,
    marginTop: Spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  draftText: { ...Typography.bodyStrong },
});
