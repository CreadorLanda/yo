import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';

import {
  audienceLabel,
  AudiencePicker,
  CommentToggles,
  ShareDivider,
  ShareSection,
  ToggleRow,
  useReachesSomeone,
  type CommentRules,
  type SharedWith,
} from '@/components/camera/audience-picker';
import { LensStill } from '@/components/lens/lens-still';
import { SlideThumb } from '@/components/post/slide-thumb';
import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import { PanelGround, usePanel, usePanelStyles, type PanelColors } from '@/components/story/story-panel';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { isBare, type Wear } from '@/data/lens/look';
import type { MomentVisibility } from '@/data/api/stories';
import { momentAudiences, momentReach, momentRequest, type MomentAudience } from '@/data/moment-audience';
import { inkOn } from '@/data/ink-on';
import { t } from '@/i18n';

/**
 * Everything about who sees a story and for how long, chosen on a step of its
 * own after the editor, the way WhatsApp's status flow does it. On the editor
 * these filled half the canvas.
 */
export type StoryShareOptions = SharedWith & CommentRules & {
  ttlHours: number;
  anonymous: boolean;
  /** Keep it on the profile as a moment after it expires. */
  keepMoment: boolean;
  /** What was picked; momentReach says who that is on this story. */
  momentAudience: MomentVisibility;
  /** The people the story mentions may add it to their own status (#655). */
  allowMentionReshare: boolean;
};

/** Must stay inside the server's 1..72 bound (StoryTTLMinHours..Max). */
export const TTL_CHOICES = [1, 3, 6, 12, 24, 36, 48, 72] as const;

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
  return `${audienceLabel(o)} · ${ttlLabel(o.ttlHours)}`;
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
  alsoTo,
  previewUri,
  previewKind = 'image',
  previewWear,
  previewAccent,
  previewWords,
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
  /** Where else it goes. An anonymous story goes nowhere: it would say whose it is. */
  alsoTo?: React.ReactNode;
  /** The photo or video frame being shared; absent for a plain text story. */
  previewUri?: string | null;
  /** A video's thumbnail is its first frame, taken on the device. */
  previewKind?: 'image' | 'video';
  /** The filter that is still to be written into it. */
  previewWear?: Wear;
  previewAccent: string;
  /** The words of a story that is only text: its colour alone said nothing. */
  previewWords?: string;
}) {
  const c = usePanel();
  const styles = usePanelStyles(make);
  const set = (patch: Partial<StoryShareOptions>) => onChange({ ...options, ...patch });
  const moment = keepsMoment(options);
  const momentChoices = momentAudiences(options.audience).map((who) => ({ id: momentRequest(who), ...MOMENT_AUDIENCES[who] }));
  const momentPicked = momentRequest(momentReach(options.audience, options.momentAudience));
  const canShare = useReachesSomeone(options);

  return (
    <Animated.View entering={SlideInRight.duration(240)} exiting={SlideOutRight.duration(200)} style={styles.root}>
      <PanelGround />
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <ScreenSafeArea style={styles.safe} edges={['top', 'bottom']} extraTop={Spacing.sm}>
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel={t('auth.back')}>
            <Ionicons name="chevron-back" size={26} color={c.text} />
          </Pressable>
          <Text style={styles.title}>{t('stories.share_step_title')}</Text>
          <View style={styles.back} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.preview}>
            <View style={[styles.thumb, { backgroundColor: previewAccent }]}>
              {previewUri ? (
                previewWear && !isBare(previewWear) ? (
                  <LensStill uri={previewUri} kind={previewKind} wear={previewWear} style={StyleSheet.absoluteFill} />
                ) : (
                  <SlideThumb uri={previewUri} kind={previewKind} style={StyleSheet.absoluteFill} />
                )
              ) : previewWords ? (
                <Text style={[styles.thumbWords, { color: inkOn(previewAccent) }]} numberOfLines={5} maxFontSizeMultiplier={1}>
                  {previewWords}
                </Text>
              ) : null}
            </View>
            <View style={styles.previewText}>
              <Text style={styles.previewTitle}>{t('stories.share_step_preview')}</Text>
              <Text style={styles.previewHint}>{shareSummary(options)}</Text>
            </View>
          </View>

          <AudiencePicker title={t('stories.who_sees')} value={options} onChange={set} />

          {reshareOf != null ? (
            <View style={styles.reshareNote}>
              <Ionicons name="repeat" size={18} color={c.soft} />
              <Text style={styles.reshareNoteText} numberOfLines={2}>
                {reshareOf
                  ? t('stories.reshare_of', { name: reshareOf })
                  : t('stories.reshare_mark')}
              </Text>
            </View>
          ) : null}

          {options.anonymous ? null : alsoTo}

          {reshareOf != null ? null : (
          <ShareSection title={t('stories.moments_section')}>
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
                      style={[styles.segmentItem, active && styles.chosen]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                    >
                      <Ionicons
                        name={m.icon}
                        size={15}
                        color={active ? c.onInk : c.text}
                      />
                      <Text style={[styles.segmentText, active && styles.chosenText]} numberOfLines={1}>
                        {t(m.label)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </ShareSection>
          )}

          <ShareSection title={t('stories.duration_label')}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ttlRow}>
              {TTL_CHOICES.map((h) => {
                const active = options.ttlHours === h;
                return (
                  <Pressable
                    key={h}
                    onPress={() => set({ ttlHours: h })}
                    style={[styles.ttlChip, active && styles.chosen]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.ttlText, active && styles.chosenText]}>
                      {ttlLabel(h)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </ShareSection>

          <ShareSection title={t('stories.more_options')}>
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
                <ShareDivider />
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
                    <ShareDivider />
                  </>
                )}
              </>
            )}
            <CommentToggles hint={t('stories.allow_comments_hint')} value={options} onChange={set} />
          </ShareSection>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={onShare}
            disabled={!canShare}
            style={({ pressed }) => [
              styles.shareBtn,
              !canShare && { opacity: 0.4 },
              pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 },
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canShare }}
          >
            <Ionicons name="paper-plane" size={18} color={c.mainInk} />
            <Text style={styles.shareText}>{t('stories.share_story')}</Text>
          </Pressable>
          {onSaveDraft ? (
            <Pressable
              onPress={onSaveDraft}
              style={({ pressed }) => [styles.draftBtn, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
            >
              <Ionicons name="download-outline" size={17} color={c.text} />
              <Text style={styles.draftText}>{t('stories.save_draft')}</Text>
            </Pressable>
          ) : null}
        </View>
      </ScreenSafeArea>
    </Animated.View>
  );
}

const make = (c: PanelColors) => StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, backgroundColor: c.ground },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.h3, color: c.text },
  scroll: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl, gap: Spacing.xl },
  preview: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingTop: Spacing.sm },
  thumb: { width: 60, height: 104, borderRadius: Radii.lg, overflow: 'hidden', justifyContent: 'center', padding: Spacing.xs },
  thumbWords: { fontSize: 9, lineHeight: 11, fontWeight: '800', textAlign: 'center' },
  previewText: { flex: 1, gap: 2 },
  previewTitle: { ...Typography.h3, color: c.text },
  previewHint: { ...Typography.callout, color: c.soft },
  reshareNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.xl,
    backgroundColor: c.pane,
  },
  reshareNoteText: { ...Typography.caption, color: c.soft, flex: 1 },
  segment: {
    flexDirection: 'row',
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.md,
    padding: 3,
    borderRadius: Radii.lg,
    backgroundColor: c.quiet,
  },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: Sizes.iconButton,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radii.md,
  },
  segmentText: { ...Typography.label, color: c.text, flexShrink: 1 },
  chosen: { backgroundColor: c.on },
  chosenText: { color: c.onInk },
  ttlRow: { gap: Spacing.sm, padding: Spacing.md },
  ttlChip: {
    minHeight: Sizes.iconButton,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.md,
    backgroundColor: c.quiet,
  },
  ttlText: { ...Typography.label, color: c.text },
  footer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.sm },
  shareBtn: {
    minHeight: Sizes.control,
    borderRadius: Radii.lg,
    backgroundColor: c.main,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  shareText: { ...Typography.bodyStrong, color: c.mainInk },
  draftBtn: {
    minHeight: 44,
    marginTop: Spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  draftText: { ...Typography.bodyStrong, color: c.text },
});
