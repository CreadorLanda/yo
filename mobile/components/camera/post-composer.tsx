import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import {
  AudiencePicker,
  CommentToggles,
  isForFew,
  ShareDivider,
  ShareSection,
  ToggleRow,
  useReachesSomeone,
  type SharedWith,
} from '@/components/camera/audience-picker';
import { DurationPicker } from '@/components/camera/duration-picker';
import { EffectStage } from '@/components/camera/effect-stage';
import { LoopingVideo } from '@/components/camera/looping-video';
import { PartsVideo } from '@/components/camera/parts-video';
import { AlsoTo, useAlsoTo } from '@/components/connections/also-to';
import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import { LensPhoto } from '@/components/lens/lens-photo';
import { LensPicker } from '@/components/lens/lens-picker';
import { LensStill } from '@/components/lens/lens-still';
import { LensVideo, useCanWearVideo } from '@/components/lens/lens-video';
import { SlideThumb } from '@/components/post/slide-thumb';
import { Text, TextInput } from '@/components/ui/text';
import { PanelGround, usePanel, usePanelStyles, type PanelColors } from '@/components/story/story-panel';
import { CameraColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import type { PostKind } from '@/data/api/posts';
import { POST_CAPTION_MAX, POST_MAX_ITEMS, type CapturedItem } from '@/data/camera-modes';
import type { EffectTake } from '@/data/effect-decks';
import { BARE, isBare, type Wear } from '@/data/lens/look';
import { queuePostPublish, STORIES_HOURS, type PostPolicy } from '@/data/post-store';
import { useProfile } from '@/data/profile-store';
import { t } from '@/i18n';

/**
 * The last step for a post or a reel: look at what was captured, write a
 * caption, choose who sees it and what they may do, share.
 *
 * Unlike a story there is nothing to draw on, so this is a form under the
 * pictures rather than an editor over them. Sharing closes the camera at
 * once; the upload carries on behind the profile grid.
 */
export function PostComposer({
  kind,
  items,
  onRemove,
  onWear,
  onBack,
}: {
  kind: PostKind;
  items: CapturedItem[];
  onRemove: (index: number) => void;
  /** The filter of one of them. It goes into the file as it is sent. */
  onWear: (index: number, wear: Wear) => void;
  /** Back to the camera, keeping what was captured. */
  onBack: () => void;
}) {
  const c = usePanel();
  const styles = usePanelStyles(make);
  const profile = useProfile();
  const { width: W } = useWindowDimensions();
  const [caption, setCaption] = useState('');
  const [people, setPeople] = useState<SharedWith>({ audience: 'contacts', onlyShareWith: [], hideFrom: [] });
  const [policy, setPolicy] = useState<PostPolicy>({
    allowComments: true,
    allowAnonReplies: false,
    commentsPrivate: false,
    allowReactions: kind !== 'reel',
  });
  const [storiesHours, setStoriesHours] = useState(STORIES_HOURS);
  const change = (patch: Partial<PostPolicy>) => setPolicy((cur) => ({ ...cur, ...patch }));
  const canShare = useReachesSomeone(people);
  const [page, setPage] = useState(0);
  const publishLock = useRef(false);
  const videos = items.filter((it) => it.kind === 'video').length;
  const to = useAlsoTo('posts', { kind, photos: items.length - videos, videos }, isForFew(people));

  const at = Math.min(page, items.length - 1);
  const seen = items[at];
  const wear = seen?.wear ?? BARE;
  const canWearVideo = useCanWearVideo();
  // Each part of a reel was filmed with its own.
  const canWear = !seen?.parts && (seen?.kind === 'image' || (seen?.kind === 'video' && (canWearVideo || !isBare(wear))));
  const [filters, setFilters] = useState(false);

  // A post is framed 4:5, as the camera showed it. A reel is tall, so it is
  // shown smaller to leave the caption on screen.
  const slideW = kind === 'reel' ? Math.round(W * 0.5) : W;
  const slideH = kind === 'reel' ? Math.round((slideW * 16) / 9) : Math.round((W * 5) / 4);
  const left = POST_CAPTION_MAX - caption.length;

  const share = () => {
    if (publishLock.current || items.length === 0 || !canShare) return;
    publishLock.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    queuePostPublish({
      kind,
      caption: caption.trim(),
      visibility: people.audience,
      onlyShareWith: people.onlyShareWith.map((p) => p.id),
      hideFrom: people.hideFrom.map((p) => p.id),
      storiesHours,
      policy,
      items,
      authorName: profile.name,
      authorUsername: profile.username,
      authorAvatar: profile.avatarUri,
      shareOut: to.chosen.length > 0 ? { apps: to.chosen } : undefined,
    });
    // Leave at once: the toast and the grid tile report how it goes.
    router.back();
  };

  return (
    <View style={styles.root}>
      <PanelGround />
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <ScreenSafeArea style={styles.safe} edges={['top', 'bottom']} extraTop={Spacing.sm}>
        <View style={styles.header}>
          <Pressable
            onPress={onBack}
            hitSlop={10}
            style={styles.headerBtn}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
          >
            <Ionicons name="chevron-back" size={26} color={c.text} />
          </Pressable>
          <Text style={styles.heading}>{t(kind === 'reel' ? 'posts.new_reel' : 'posts.new_post')}</Text>
          <View style={styles.headerBtn} />
        </View>

        <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardDismissMode={DRAG_AWAY} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            <View style={kind === 'reel' ? styles.reelStage : undefined}>
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                style={{ width: slideW, height: slideH }}
                onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / slideW))}
              >
                {items.map((item, index) => (
                  <View key={item.uri} style={{ width: slideW, height: slideH }}>
                    <Slide item={item} seen={index === at} onWornOff={() => onWear(index, BARE)} style={[styles.slide, kind === 'reel' && styles.slideReel]} />
                    {item.kind === 'video' ? (
                      <View style={styles.videoMark}>
                        <Ionicons name="videocam" size={14} color={CameraColors.onStage} />
                      </View>
                    ) : null}
                    {items.length > 1 ? (
                      <Pressable
                        onPress={() => {
                          onRemove(index);
                          setPage((p) => Math.max(0, Math.min(p, items.length - 2)));
                        }}
                        style={styles.remove}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={t('camera.remove_item', { n: index + 1 })}
                      >
                        <Ionicons name="trash-outline" size={18} color={CameraColors.onStage} />
                      </Pressable>
                    ) : null}
                    {index === at && canWear ? (
                      <Pressable
                        onPress={() => setFilters((open) => !open)}
                        style={[styles.wear, (filters || !isBare(wear)) && styles.wearOn]}
                        accessibilityRole="button"
                        aria-expanded={filters}
                        accessibilityLabel={t('lens.title')}
                      >
                        <Ionicons name="color-filter-outline" size={20} color={CameraColors.onStage} />
                      </Pressable>
                    ) : null}
                  </View>
                ))}
              </ScrollView>
            </View>

            {filters && canWear ? (
              <View style={styles.filters}>
                <LensPicker ground="page" uri={seen.uri} kind={seen.kind === 'video' ? 'video' : 'image'} wear={wear} onChange={(next) => onWear(at, next)} />
              </View>
            ) : null}

            {kind === 'post' ? (
              <View style={styles.pager}>
                <View style={styles.dots}>
                  {items.length > 1
                    ? items.map((item, index) => (
                        <View key={item.uri} style={[styles.dot, index === page && styles.dotOn]} />
                      ))
                    : null}
                </View>
                {items.length < POST_MAX_ITEMS ? (
                  <Pressable onPress={onBack} hitSlop={8} style={styles.addMore} accessibilityRole="button">
                    <Ionicons name="add" size={18} color={c.text} />
                    <Text style={styles.addMoreText}>
                      {t('posts.add_more')} {items.length}/{POST_MAX_ITEMS}
                    </Text>
                  </Pressable>
                ) : (
                  <Text style={styles.addMoreText}>
                    {items.length}/{POST_MAX_ITEMS}
                  </Text>
                )}
              </View>
            ) : null}

            <View style={styles.form}>
              <TextInput
                value={caption}
                onChangeText={setCaption}
                placeholder={t('posts.caption_placeholder')}
                placeholderTextColor={c.soft}
                multiline
                maxLength={POST_CAPTION_MAX}
                style={styles.caption}
              />
              {/* Only once it matters: a counter that is always there is noise. */}
              {left <= 200 ? <Text style={styles.counter}>{left}</Text> : null}

              <View style={styles.choices}>
                <AudiencePicker title={t('posts.audience_label')} value={people} onChange={setPeople} />
                <DurationPicker title={t('posts.stories_label')} hours={storiesHours} onChange={setStoriesHours} />
                {kind === 'reel' ? (
                  <ShareSection title={t('stories.comments')}>
                    <ToggleRow
                      icon="chatbubbles-outline"
                      title={t('stories.allow_comments')}
                      hint={t('posts.allow_comments_hint')}
                      value={policy.allowComments}
                      onChange={(allowComments) => change({ allowComments })}
                    />
                  </ShareSection>
                ) : (
                  <ShareSection title={t('posts.interaction')}>
                    <CommentToggles hint={t('posts.allow_comments_hint')} value={policy} onChange={change} />
                    <ShareDivider />
                    <ToggleRow
                      icon="heart-outline"
                      title={t('posts.allow_reactions')}
                      hint={t('posts.allow_reactions_hint')}
                      value={policy.allowReactions}
                      onChange={(v) => change({ allowReactions: v })}
                    />
                  </ShareSection>
                )}
                <AlsoTo to={to} notes={[people.audience !== 'public' && t('connections.also_everyone')]} />
              </View>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={share}
              disabled={!canShare}
              style={({ pressed }) => [
                styles.share,
                !canShare && styles.shareOff,
                pressed && styles.sharePressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canShare }}
            >
              <Text style={styles.shareText}>{t('posts.share')}</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </ScreenSafeArea>
    </View>
  );
}

/** The one that is looked at follows a finger on the sliders, and the others are still. One with an effect plays, with its filter under it. */
function Slide({ item, seen, onWornOff, style }: { item: CapturedItem; seen: boolean; onWornOff: () => void; style: StyleProp<ImageStyle & ViewStyle> }) {
  const kind = item.kind === 'video' ? 'video' : 'image';
  if (item.parts) return <View style={[style, CLIPPED]}><PartsVideo parts={item.parts} muted={false} /></View>;
  if (item.effect) return <EffectSlide item={item} take={item.effect} onWornOff={onWornOff} style={style} />;
  if (!item.wear || isBare(item.wear)) return <SlideThumb uri={item.uri} kind={kind} style={style} />;
  if (kind === 'image' && seen) return <LensPhoto uri={item.uri} wear={item.wear} turnedOff={onWornOff} style={[style, CLIPPED]} />;
  return <LensStill uri={item.uri} kind={kind} wear={item.wear} style={[style, CLIPPED]} />;
}

function EffectSlide({ item, take, onWornOff, style }: { item: CapturedItem; take: EffectTake; onWornOff: () => void; style: StyleProp<ViewStyle> }) {
  const clock = useSharedValue(0);
  return (
    <View style={[style, CLIPPED]}>
      <EffectStage take={take} clock={clock}>
        <LensVideo uri={item.uri} wear={item.wear ?? BARE} turnedOff={onWornOff} playing muted clock={clock} style={StyleSheet.absoluteFill}>
          <LoopingVideo uri={item.uri} playing muted clock={clock} />
        </LensVideo>
      </EffectStage>
    </View>
  );
}

const CLIPPED = { overflow: 'hidden' } as const;

const make = (c: PanelColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.ground },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
    height: 52,
  },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heading: { ...Typography.h3, color: c.text },
  body: { paddingBottom: Spacing.xl },

  reelStage: { alignItems: 'center', paddingVertical: Spacing.md },
  slide: { width: '100%', height: '100%', backgroundColor: c.quiet },
  slideReel: { borderRadius: Radii.lg },
  videoMark: {
    position: 'absolute',
    left: Spacing.md,
    bottom: Spacing.md,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: CameraColors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  remove: {
    position: 'absolute',
    right: Spacing.md,
    top: Spacing.md,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: CameraColors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },

  wear: {
    position: 'absolute',
    right: Spacing.md,
    bottom: Spacing.md,
    width: Sizes.hitTarget,
    height: Sizes.hitTarget,
    borderRadius: Sizes.hitTarget / 2,
    backgroundColor: CameraColors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wearOn: { backgroundColor: c.main },
  filters: { paddingTop: Spacing.md },

  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    minHeight: 36,
  },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.line },
  dotOn: { backgroundColor: c.text },
  addMore: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addMoreText: { ...Typography.label, color: c.soft, fontVariant: ['tabular-nums'] },

  form: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg },
  caption: {
    ...Typography.body,
    color: c.text,
    minHeight: 72,
    textAlignVertical: 'top',
    paddingVertical: 0,
  },
  counter: { ...Typography.micro, color: c.soft, textAlign: 'right' },
  choices: { marginTop: Spacing.xl, gap: Spacing.xl },

  footer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.sm },
  share: { minHeight: Sizes.control, borderRadius: Radii.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: c.main },
  shareOff: { opacity: 0.4 },
  sharePressed: { opacity: 0.88 },
  shareText: { ...Typography.bodyStrong, color: c.mainInk },
});
