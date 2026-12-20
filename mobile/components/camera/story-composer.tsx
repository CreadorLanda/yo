import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Dimensions, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeInDown,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { KeyboardAvoidingView, KeyboardStickyView, useKeyboardState } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DrawingCanvas } from '@/components/story/story-drawing';
import {
  DEFAULT_STORY_TEXT_FONT,
  type StoryTextFont,
} from '@/data/story-text-font';
import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import {
  STORY_DRAW_COLORS,
  STORY_DRAW_SIZES,
  blurStrokes,
  undoStroke,
  withDrawing,
  type StoryStroke,
} from '@/data/story-drawing';
import { RoundBtn, SideTool, Waveform } from '@/components/camera/camera-ui';
import { StoryCrop } from '@/components/camera/story-crop';
import { StoryTrim } from '@/components/camera/story-trim';
import { StoryMusicEditor } from '@/components/camera/story-music-editor';
import { StoryTextChoices, StoryTextToolbar, type StoryTextPanel } from '@/components/camera/story-text-tools';
import { StoryMusicChip, useMusicLoop } from '@/components/story/story-music';
import { FilterStrip } from '@/components/media/filter-strip';
import { FilteredPhoto } from '@/components/media/filtered-photo';
import { AnswerCard } from '@/components/story/answer-card';
import { StoryMentionSuggest } from '@/components/story/story-mention-suggest';
import {
  DEFAULT_STORY_TEXT_COLOR,
  storyText,
  storyTextBoxStyle,
  storyTextStyle,
  type StoryTextBg,
} from '@/components/story/story-text';
import { Text, TextInput, type ThemedTextInputProps } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { bakeFilter } from '@/data/bake-filter';
import { storyDurationSec, type CapturedItem } from '@/data/camera-modes';
import { appAlert } from '@/data/dialog-store';
import { MAX_TRIM_MS, autoCuts, isWholeClip, type TrimRange } from '@/data/story-trim';
import { trimVideoFile } from '@/data/story-trim-native';
import { showToast } from '@/data/toast-store';
import { filterById, type FilterId } from '@/data/photo-filters';
import { bakeBlur } from '@/data/bake-blur';
import { BLUR_WIDTH_FACTOR } from '@/data/blur-geometry';
import { BlurPreview } from '@/components/story/blur-preview';
import { useProfile } from '@/data/profile-store';
import {
  buildMentionCaption,
  buildPollCaption,
  buildQuestionCaption,
  buildStickersCaption,
  gestureRotationToDegrees,
  MAX_STORY_STICKERS,
  pollValidationError,
  storyPositionTranslation,
  type StoryPosition,
  type StoryStickerType,
  storyRotationToRadians,
  withForwarded,
  withTextStyle,
  withTextTransform,
} from '@/data/story-composition';
import { saveStoryDraft } from '@/data/story-drafts';
import {
  clampMusicStart,
  MUSIC_STILL_SEC,
  musicWindowMs,
  pickDeviceMusic,
  type StoryMusicDraft,
} from '@/data/story-music';
import { refreshCollabs } from '@/data/collab-store';
import { queueStoryPublish, type StoryPublishInput } from '@/data/story-store';
import { getStoryReshareDefault, loadStoryReshareDefault } from '@/data/story-reshare';
import { fitStoryOverlay } from '@/data/story-overlay-geometry';
import {
  audienceIcon,
  keepsMoment,
  shareSummary,
  StoryShareStep,
  type StoryShareOptions,
} from '@/components/camera/story-share-step';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * What happens to a story after the shutter: text, stickers, the filter, who
 * sees it and for how long, then publish.
 *
 * Socialize extras over the Instagram editor: audience (public / contacts /
 * close), anonymous post, comments on or off, anonymous replies, and a
 * lifetime the author picks.
 *
 * It is handed what the camera produced and nothing else. `item` is null for
 * a story that is only text.
 */

type EditTool = 'text' | 'sticker' | 'draw' | 'music' | 'filter' | null;
/** Where each new sticker starts, as a fraction of the screen height. */
const STICKER_SLOTS = [0.3, 0.62, 0.46, 0.22, 0.54, 0.38];

/** A sticker being placed on the story, before it is written into the caption. */
type DraftSticker = {
  key: string;
  type: StoryStickerType;
  question: string;
  options: string[];
  username: string;
  /** An answer sticker's answer; `question` is what it answers. */
  answer: string;
  position: StoryPosition;
  scale: number;
  rotation: number;
};

const { width: W, height: H } = Dimensions.get('window');
// The brand violet leads; the rest are the user's own choices, so blue
// stays available as one of them rather than as the product's colour.
const ACCENTS = ['#4F46E5', '#111827', '#10B981', '#FF6FB5', '#F59E0B', '#2D5BFF', '#EF4444', '#FFFFFF'];


export function StoryComposer({
  item,
  initialCaption = '',
  initialForwarded = false,
  initialFilter = 'none',
  initialAnswer,
  collab,
  reshare,
  onDiscard,
}: {
  item: CapturedItem | null;
  /** A forwarded message's text, or what was typed before going to the editor. */
  initialCaption?: string;
  /** Starts with the forwarded sign on; the person may take it off (#602). */
  initialForwarded?: boolean;
  /** The filter that was on the viewfinder when the photo was taken. */
  initialFilter?: FilterId;
  /** An answer to one of your questions, placed as a sticker to share. */
  initialAnswer?: { question: string; answer: string };
  /**
   * Adding to a collaborative story. It decides who sees this and until when,
   * so the share step is skipped and publishing goes straight from here.
   */
  collab?: { id: string; title: string };
  /**
   * Adding a story you were mentioned in to your own (#655): its id and its
   * author's name. It cannot be anonymous or kept as a moment.
   */
  reshare?: { storyId: string; name: string };
  /** Back to the camera, dropping what was captured. */
  onDiscard: () => void;
}) {
  const profile = useProfile();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  // A text story may carry a picture behind the words; it is still a text
  // story, so it never gets the photo tools (filter, caption tap zone).
  const [textBackgroundUri, setTextBackgroundUri] = useState<string | null>(null);
  // A photo cut or turned in the crop tool; the capture itself is kept for Reset.
  const [croppedUri, setCroppedUri] = useState<string | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  // A video cut to the stretch that becomes the story (#535). The capture is
  // kept, so the cut can be redone from the whole clip.
  const [trimmed, setTrimmed] = useState<{ uri: string; durationMs: number; range: TrimRange } | null>(null);
  const [trimOpen, setTrimOpen] = useState(false);
  const [trimBusy, setTrimBusy] = useState(false);
  const mediaUri =
    (item?.kind === 'image' ? croppedUri : null) ?? (item?.kind === 'video' ? trimmed?.uri : null) ?? item?.uri ?? textBackgroundUri;
  /** The length of what will be published: the cut when there is one. */
  const clipMs = item?.kind === 'video' ? (trimmed?.durationMs ?? item.durationMs) : item?.durationMs;
  const isVideo = item?.kind === 'video';
  const isAudio = item?.kind === 'audio';
  const audioSec = Math.round((item?.durationMs ?? 0) / 1000);
  const textOnly = !item;

  const [caption, setCaption] = useState(initialCaption);
  const [forwardedSign, setForwardedSign] = useState(initialForwarded);
  const [accent, setAccent] = useState(ACCENTS[0]);
  const [textColor, setTextColor] = useState<string>(DEFAULT_STORY_TEXT_COLOR);
  const [textBg, setTextBg] = useState<StoryTextBg | undefined>(undefined);
  const [textFont, setTextFont] = useState<StoryTextFont>(DEFAULT_STORY_TEXT_FONT);
  // The finger drawing, in the order it was drawn so undo takes the last back.
  const [strokes, setStrokes] = useState<StoryStroke[]>([]);
  const [drawColor, setDrawColor] = useState<string>(STORY_DRAW_COLORS[2]);
  const [drawSize, setDrawSize] = useState<number>(STORY_DRAW_SIZES[1]);
  // The blur brush (#559): photos only, the bake is a still-image pass.
  const [drawBlur, setDrawBlur] = useState(false);
  // The box the photo is shown `cover` in, which the bake maps strokes through.
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const [textPosition, setTextPosition] = useState<StoryPosition>({ x: 0.5, y: 0.5 });
  const [textScale, setTextScale] = useState(1);
  const [textRotation, setTextRotation] = useState(0);
  // The pill only shows once there are words: an empty one around the
  // placeholder read as a button.
  const textBox = caption.trim() ? storyTextBoxStyle(textColor, textBg) : undefined;
  // Who sees it and for how long, chosen on the share step. A moment is kept
  // on the profile for everyone unless the author says otherwise.
  const [share, setShare] = useState<StoryShareOptions>({
    audience: 'contacts',
    ttlHours: 24,
    anonymous: false,
    allowComments: true,
    allowAnonReplies: true,
    commentsPrivate: false,
    keepMoment: true,
    momentAudience: 'public',
    onlyShareWith: [],
    hideFrom: [],
    allowMentionReshare: getStoryReshareDefault(),
  });
  // The account default, sent only when the person changed it here: a
  // story published before the default is read still gets the right one.
  const reshareTouched = useRef(false);
  useEffect(() => {
    void loadStoryReshareDefault().then((on) => {
      if (!reshareTouched.current) setShare((cur) => ({ ...cur, allowMentionReshare: on }));
    });
  }, []);
  const changeShare = (next: StoryShareOptions) => {
    if (next.allowMentionReshare !== share.allowMentionReshare) reshareTouched.current = true;
    setShare(next);
  };
  const [step, setStep] = useState<'edit' | 'share'>('edit');

  // A song from this device under the story, and the part of it that plays.
  // It plays while the story is being made, so the person hears what their
  // viewers will; the share step is quiet.
  const [music, setMusic] = useState<StoryMusicDraft | null>(null);
  const [musicPaused, setMusicPaused] = useState(false);
  const musicWindow = musicWindowMs(isVideo ? 'video' : 'still', clipMs);
  const { status: musicStatus } = useMusicLoop(
    music?.uri ?? null,
    music?.startMs ?? 0,
    musicWindow,
    !!music && step === 'edit',
    musicPaused,
  );
  const trackMs = Math.round((musicStatus.duration || 0) * 1000);
  const chooseMusic = async () => {
    Keyboard.dismiss();
    const picked = await pickDeviceMusic();
    if (!picked.ok) {
      if (picked.reason === 'too_big') appAlert(t('stories.music'), t('stories.music_too_big'));
      else if (picked.reason === 'failed') showToast(t('stories.music_pick_failed'), 'error');
      return;
    }
    setMusic(picked.music);
    setMusicPaused(false);
    setActiveTool('music');
  };
  const openMusic = () => {
    if (!music) {
      void chooseMusic();
      return;
    }
    Keyboard.dismiss();
    setActiveTool((cur) => (cur === 'music' ? null : 'music'));
  };
  const [activeTool, setActiveTool] = useState<EditTool>(textOnly ? 'text' : null);
  // While the caption is being typed the move/pinch/rotate gesture stands
  // down: its long-press pan would take the hold iOS uses to place the cursor
  // and select (#543). With the keyboard down the text moves as before.
  const [captionEditing, setCaptionEditing] = useState(false);
  const [toolsExpanded, setToolsExpanded] = useState(false);
  // Several stickers, of any kinds, each placed on its own.
  const [stickers, setStickers] = useState<DraftSticker[]>(() =>
    initialAnswer
      ? [
          {
            key: 'answer-shared',
            type: 'answer',
            question: initialAnswer.question,
            answer: initialAnswer.answer,
            options: [],
            username: '',
            position: { x: 0.5, y: 0.46 },
            scale: 1,
            rotation: 0,
          },
        ]
      : [],
  );
  const hasAnswer = stickers.some((st) => st.type === 'answer');
  const hasPoll = stickers.some((st) => st.type === 'poll');
  const hasQuestion = stickers.some((st) => st.type === 'question');
  const addSticker = (type: StoryStickerType) =>
    setStickers((cur) => {
      if (cur.length >= MAX_STORY_STICKERS) return cur;
      // Each new one in its own place, far enough apart that a poll card
      // does not land on the sticker before it.
      const y = STICKER_SLOTS[cur.length] ?? 0.46;
      return [
        ...cur,
        {
          key: `${type}-${Date.now().toString(36)}`,
          type,
          question: '',
          options: type === 'poll' ? [t('stories.poll_yes'), t('stories.poll_no')] : [],
          username: '',
          answer: '',
          position: { x: 0.5, y },
          scale: 1,
          rotation: 0,
        },
      ];
    });
  const updateSticker = useCallback(
    (key: string, patch: Partial<DraftSticker>) =>
      setStickers((cur) => cur.map((st) => (st.key === key ? { ...st, ...patch } : st))),
    [],
  );
  const removeSticker = (key: string) => setStickers((cur) => cur.filter((st) => st.key !== key));
  // The share bar covers the bottom of the canvas; a sticker dragged under it
  // could be neither seen nor edited, so it is kept above it.
  const [footerHeight, setFooterHeight] = useState(0);
  const stickerMaxBottom = H - footerHeight - Spacing.sm;
  // The text tools (#523): which choices are open, and how much room the bar
  // on the keyboard takes with them, so the words never run under it.
  const [textPanel, setTextPanel] = useState<StoryTextPanel>(null);
  const [dockHeight, setDockHeight] = useState(0);
  const keyboardHeight = useKeyboardState((state) => (state.isVisible ? state.height : 0));
  const textEditing = (textOnly || activeTool === 'text') && !hasPoll && !hasQuestion;
  // The styler is the Aa button's: it opens with it and folds away with it,
  // while the words stay editable on a text story.
  const stylerOpen = textEditing && activeTool === 'text';
  const railTop = insets.top + Spacing.sm + 72;
  // The words sit in the middle of what the keyboard leaves, between the top
  // bar with the text tools and the bar riding on the keyboard: as tall as
  // the nearer of the two allows on both sides of the middle.
  const textTopReserve = railTop + 44 + Spacing.md;
  const textMaxHeight = Math.max(
    96,
    H - keyboardHeight - 2 * Math.max(textTopReserve, dockHeight + Spacing.md),
  );
  const publishLock = useRef(false);
  // A filter never survives onto a video: the bake is a still-image pass.
  const [filter, setFilter] = useState<FilterId>(isVideo || isAudio ? 'none' : initialFilter);
  // Blur needs a photo under it to blur (#559).
  const canBlur = !!mediaUri && !isVideo && !isAudio && !textOnly;

  const chooseTextBackground = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (result.canceled || !result.assets[0]) return;
    setTextBackgroundUri(result.assets[0].uri);
  };

  /**
   * One sticker is written the way it always was, so every installed app
   * reads it. Several go into a list, which carries the first poll or
   * question in the old fields too.
   */
  const buildInteractiveCaption = (): string => {
    if (stickers.length === 0) return caption.trim();
    if (stickers.length === 1) {
      const [only] = stickers;
      if (only.scale === 1 && only.rotation === 0) {
        if (only.type === 'poll') return buildPollCaption(only.question, only.options, only.position);
        if (only.type === 'question') return buildQuestionCaption(only.question, only.position);
        if (only.type === 'mention') return buildMentionCaption(caption, only.username, only.position);
      }
    }
    return buildStickersCaption(
      hasPoll || hasQuestion ? '' : caption,
      stickers.map((st) => ({
        type: st.type,
        question: st.question,
        options: st.options,
        username: st.username,
        answer: st.answer,
        position: st.position,
        scale: st.scale,
        rotation: st.rotation,
      })),
    );
  };

  /**
   * Validate the editor and turn it into what gets published. Shared by
   * posting now and saving on the device, so a saved story is exactly what
   * would have been posted. Null after telling the person what is missing.
   */
  const buildInput = async (): Promise<StoryPublishInput | null> => {
    const mentions = stickers.filter((st) => st.type === 'mention');
    if (mentions.some((st) => !st.username.trim().replace(/^@/, ''))) {
      appAlert(t('stories.mention'), t('stories.mention_handle'));
      return null;
    }
    const hasMention = mentions.length > 0;
    if (stickers.some((st) => st.type === 'poll' && pollValidationError(st.question, st.options))) {
      appAlert(t('stories.poll_mode'), t('stories.poll_invalid_options'));
      return null;
    }
    if (stickers.some((st) => st.type === 'question' && !st.question.trim())) {
      appAlert(t('stories.question_mode'), t('stories.question_placeholder'));
      return null;
    }

    let kind: 'image' | 'video' | 'text' | 'audio' | 'poll' | 'question' = 'text';

    if (hasPoll) {
      kind = 'poll';
    } else if (hasQuestion) {
      kind = 'question';
    } else if (textOnly) {
      kind = 'text';
      if (!caption.trim() && !hasMention && !hasAnswer) {
        appAlert(t('stories.sent_notice'), t('stories.creator_need_name') || 'Add a caption');
        return null;
      }
    } else if (isAudio && mediaUri) {
      kind = 'audio';
    } else if (mediaUri) {
      kind = isVideo ? 'video' : 'image';
    } else if (caption.trim() || hasMention) {
      kind = 'text';
    } else {
      appAlert(t('stories.sent_notice'), 'Pick a photo, video, audio, or write something.');
      return null;
    }

    // The filter is written into the file here, once, on the way out. Video
    // is left alone: a colour matrix over a moving picture is per-frame work
    // this does not do yet, and the strip is hidden for it.
    const filtered =
      mediaUri && !isVideo && !isAudio ? await bakeFilter(mediaUri, filter) : mediaUri;
    // The blur goes into the file after the filter, so the colours under it
    // match the rest. If it can't be written, nothing is published: the
    // person believes that part is hidden (#559).
    let outUri = filtered;
    if (filtered && !isVideo && !isAudio && blurStrokes(strokes).length > 0) {
      try {
        outUri = await bakeBlur(filtered, strokes, { width: W, height: H }, stage);
      } catch {
        appAlert(t('chats.action_failed_title'), t('stories.draw_blur_failed'));
        return null;
      }
    }

    const withSign = (c: string) => (forwardedSign ? withForwarded(c) : c);
    const bodyCaption = withSign(withDrawing(
      withTextTransform(
        withTextStyle(buildInteractiveCaption(), { color: textColor, bg: textBg, font: textFont }),
        { scale: textScale, rotation: textRotation }, textPosition,
      ),
      strokes,
    ));

    return {
      kind,
      caption: bodyCaption,
      localMediaUri: outUri,
      mediaMimeType:
        kind === 'video' ? 'video/mp4' : kind === 'audio' ? 'audio/mp4' : 'image/jpeg',
      audioDurationMs: kind === 'audio' ? item?.durationMs : undefined,
      accent,
      visibility: share.audience,
      ttlHours: share.ttlHours,
      isAnonymous: share.anonymous,
      momentVisibility: keepsMoment(share) ? share.momentAudience : undefined,
      // On a reshare the request leaves out anonymity and the moment, which
      // the server refuses with it (storyRequest).
      resharedFromStoryId: reshare?.storyId,
      resharedFromName: reshare?.name,
      // A reshare cannot itself be reshared, and an anonymous story names
      // nobody's consent: neither carries the choice.
      allowMentionReshare:
        reshare || share.anonymous || !reshareTouched.current ? undefined : share.allowMentionReshare,
      onlyShareWith: share.audience === 'custom' ? share.onlyShareWith.map((p) => p.id) : undefined,
      hideFrom: share.hideFrom.map((p) => p.id),
      collabId: collab?.id,
      collabTitle: collab?.title,
      // Both toggles have been on this screen from the start and neither
      // reached the server, so the choice was discarded on publish.
      allowComments: share.allowComments,
      allowAnonymousReplies: share.allowComments && share.allowAnonReplies,
      commentsPrivate: share.allowComments && share.commentsPrivate,
      // A still with a song lasts long enough to hear it; a video keeps its own length.
      durationSec:
        music && kind !== 'video' ? MUSIC_STILL_SEC : storyDurationSec(kind, clipMs),
      music: music
        ? { ...music, startMs: clampMusicStart(music.startMs, musicWindow, trackMs) }
        : undefined,
      authorName: profile.name || 'You',
      authorUsername: profile.username,
      authorAvatar: profile.avatarUri,
    };
  };

  /**
   * WhatsApp-style: close the composer immediately and publish in background.
   * Upload + API run via queueStoryPublish; a global toast reports status.
   */
  const publish = async () => {
    if (publishLock.current) return;
    publishLock.current = true;
    const input = await buildInput();
    if (!input) {
      publishLock.current = false;
      return;
    }
    // A video longer than a story, with no stretch chosen, is cut into five-minute
    // parts and each goes out as its own story, in order (#535). All the
    // parts are cut before any is sent, so a failure leaves nothing half done.
    const whole = item?.kind === 'video' && !trimmed ? (item.durationMs ?? 0) : 0;
    if (input.kind === 'video' && whole > MAX_TRIM_MS && item) {
      showToast(t('stories.trim_cutting'), 'info', 2600);
      const parts = autoCuts(whole);
      const files: { uri: string; durationMs: number }[] = [];
      for (const range of parts) {
        const out = await trimVideoFile(item.uri, range.startMs, range.endMs);
        if (!out) {
          appAlert(t('chats.action_failed_title'), t('stories.trim_failed'));
          publishLock.current = false;
          return;
        }
        files.push(out);
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      files.forEach((f) =>
        queueStoryPublish({
          ...input,
          localMediaUri: f.uri,
          durationSec: storyDurationSec('video', f.durationMs),
        }),
      );
      router.back();
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // A part of a collaborative story: the list's counts follow once it is in.
    queueStoryPublish(input, input.collabId ? { onPublished: () => void refreshCollabs().catch(() => {}) } : undefined);

    // Leave immediately — status continues on the toast + your story ring.
    router.back();
  };

  /** Keep it on this device to post later; nothing is sent to the server. */
  const saveForLater = async () => {
    if (publishLock.current) return;
    publishLock.current = true;
    try {
      const input = await buildInput();
      if (!input) return;
      const saved = await saveStoryDraft(input);
      if (!saved) {
        appAlert(t('stories.draft_save_failed_title'), t('stories.draft_save_failed_body'));
        return;
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast(t('stories.draft_saved'), 'success', 2600);
      router.back();
    } finally {
      publishLock.current = false;
    }
  };


  const solidBg = isAudio || hasPoll || hasQuestion || (textOnly && !mediaUri);
  return (
    <View
      onLayout={(e) => setStage({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      style={[
        styles.root,
        solidBg && {
          backgroundColor: isAudio ? '#12141A' : accent,
        },
      ]}
    >
      <StatusBar style="light" />

      {/* Through Skia when a filter is picked, so what is on screen is what
          the file will contain. An <Image> with a tint over it would look the
          same here and lose the colour on save. */}
      {!solidBg && mediaUri ? (
        isVideo ? (
          // An <Image> cannot draw a video file: on iOS the editor was black.
          <EditorVideo uri={mediaUri} playing={step === 'edit'} muted={!!music} />
        ) : filter === 'none' ? (
          <Image source={{ uri: mediaUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <FilteredPhoto uri={mediaUri} filter={filter} style={StyleSheet.absoluteFill} />
        )
      ) : null}
      {!solidBg && mediaUri && !isVideo && blurStrokes(strokes).length > 0 ? (
        <BlurPreview uri={mediaUri} strokes={strokes} stage={stage} matrix={filterById(filter).matrix} />
      ) : null}
      {!solidBg && mediaUri ? <View style={styles.editScrim} /> : null}
      {!solidBg && textOnly && mediaUri ? <View style={styles.textImageScrim} /> : null}
      {solidBg ? (
        <>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: isAudio ? '#12141A' : accent }]} />
          <View style={styles.textOrbA} />
          <View style={styles.textOrbB} />
        </>
      ) : null}

      {/* The words, centred on the whole screen like the viewer draws them,
          and lifted over the keyboard while it is up. Under the chrome, so the
          tools stay on top. */}
      <KeyboardAvoidingView behavior="padding" style={storyText.layer} pointerEvents="box-none">
        {isAudio ? (
          <View style={styles.audioEditCard}>
            <View style={styles.audioOrb}>
              <Ionicons name="mic" size={36} color="#FFF" />
            </View>
            <Text style={styles.audioReady}>{t('stories.audio_ready', { sec: audioSec })}</Text>
            <Waveform live />
          </View>
        ) : null}

        {(textOnly || activeTool === 'text' || isAudio) && !hasPoll && !hasQuestion ? (
          <>
            <StoryOverlayGesture
              enabled={!captionEditing}
              position={textPosition}
              transform={{ scale: textScale, rotation: textRotation }}
              onPositionChange={setTextPosition}
              onTransformChange={(next) => { setTextScale(next.scale); setTextRotation(next.rotation); }}
            ><TextInput
              value={caption}
              onChangeText={setCaption}
              onFocus={() => setCaptionEditing(true)}
              onBlur={() => setCaptionEditing(false)}
              placeholder={t('stories.caption_placeholder')}
              placeholderTextColor="rgba(255,255,255,0.45)"
              multiline
              maxLength={220}
              textAlign="center"
              autoFocus={textOnly || activeTool === 'text'}
              style={[
                textBox ? styles.storyTextInputBoxed : styles.storyTextInput,
                storyTextStyle(textOnly ? 'large' : 'overlay', textColor, textBox ? textBg : undefined, textFont),
                textBox,
                // Long words scroll inside the box rather than running under
                // the tools above or the bar on the keyboard below.
                { maxHeight: textMaxHeight },
              ]}
            /></StoryOverlayGesture>
            {/* @ suggests people, on any kind of story (#431). */}
            <View style={styles.mentionSuggest}>
              <StoryMentionSuggest text={caption} onChange={setCaption} />
            </View>
          </>
        ) : mediaUri && !textOnly && !hasPoll && !hasQuestion ? (
          <Pressable onPress={() => setActiveTool('text')} style={styles.captionTapZone}>
            {caption ? (
              <View style={textBox}>
                <Text style={storyTextStyle('overlay', textColor, textBox ? textBg : undefined, textFont)}>{caption}</Text>
              </View>
            ) : (
              <Text style={styles.overlayCaptionHint}>{t('stories.tap_add_text')}</Text>
            )}
          </Pressable>
        ) : null}

        {isVideo ? (
          <View style={[styles.videoBadge, { top: insets.top + Spacing.sm + 64 }]}>
            <Ionicons name="play" size={14} color="#FFF" />
            <Text style={styles.videoBadgeText}>
              {item?.boomerang ? 'Boomerang' : 'Video'}
            </Text>
          </View>
        ) : null}
      </KeyboardAvoidingView>

      {/* The drawing sits over the picture and the words, under the tools. It
          only takes touches while the Draw tool is open. */}
      <DrawingCanvas
        strokes={strokes}
        color={canBlur && drawBlur ? '#FFFFFF' : drawColor}
        width={canBlur && drawBlur ? drawSize * BLUR_WIDTH_FACTOR : drawSize}
        blur={canBlur && drawBlur}
        enabled={activeTool === 'draw'}
        onChange={setStrokes}
      />

      <ScreenSafeArea style={styles.editChrome} edges={['top']} extraTop={Spacing.sm} pointerEvents="box-none">
        <View style={styles.topBar}>
          <RoundBtn onPress={onDiscard} icon="close" />
          {music && activeTool !== 'music' ? (
            <StoryMusicChip
              title={music.title}
              playing={musicStatus.playing}
              trailing="chevron-down"
              onPress={openMusic}
              accessibilityLabel={t('stories.music_edit')}
              style={styles.musicChip}
            />
          ) : null}
          <View style={styles.topRightCluster}>
            {(textOnly || isAudio) && (
              <RoundBtn
                onPress={() => setAccent(ACCENTS[(ACCENTS.indexOf(accent) + 1) % ACCENTS.length])}
                icon="color-palette-outline"
              />
            )}
            {textOnly ? (
              <RoundBtn onPress={chooseTextBackground} icon="image-outline" />
            ) : null}
          </View>
        </View>

        {/* The forwarded sign, at the top and apart from the caption. The
            cross takes it off before publishing. */}
        {forwardedSign ? (
          <View style={styles.forwardedChipRow} pointerEvents="box-none">
            <View style={styles.forwardedChip}>
              <Ionicons name="arrow-redo-outline" size={13} color="#FFF" />
              <Text style={styles.forwardedChipText}>{t('chat.forwarded')}</Text>
              <Pressable
                onPress={() => setForwardedSign(false)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('stories.forwarded_remove')}
              >
                <Ionicons name="close" size={14} color="#FFF" />
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Colour, brush and undo, while drawing. */}
        {activeTool === 'draw' ? (
          <Animated.View entering={FadeIn.duration(160)} style={styles.colorRow}>
            <Pressable
              onPress={() => setStrokes((cur) => undoStroke(cur))}
              disabled={strokes.length === 0}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('stories.draw_undo')}
              style={[styles.textBgToggle, strokes.length === 0 && { opacity: 0.35 }]}>
              <Ionicons name="arrow-undo" size={16} color={CameraColors.onStage} />
            </Pressable>
            {canBlur ? (
              <Pressable
                onPress={() => setDrawBlur((b) => !b)}
                hitSlop={6}
                accessibilityRole="switch"
                accessibilityState={{ checked: drawBlur }}
                accessibilityLabel={t('stories.draw_blur')}
                style={[styles.textBgToggle, drawBlur && styles.colorDotActive]}>
                <Ionicons name="water" size={16} color={CameraColors.onStage} />
              </Pressable>
            ) : null}
            {STORY_DRAW_SIZES.map((w) => (
              <Pressable
                key={w}
                onPress={() => setDrawSize(w)}
                hitSlop={6}
                accessibilityRole="radio"
                accessibilityState={{ selected: drawSize === w }}
                accessibilityLabel={t('stories.draw_size')}
                style={[styles.brushOption, drawSize === w && styles.colorDotActive]}>
                <View
                  style={{
                    width: 6 + w * 360,
                    height: 6 + w * 360,
                    borderRadius: 20,
                    backgroundColor: drawColor,
                  }}
                />
              </Pressable>
            ))}
            {STORY_DRAW_COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => {
                  setDrawColor(c);
                  // Picking a colour means drawing in it again.
                  setDrawBlur(false);
                }}
                hitSlop={6}
                accessibilityRole="radio"
                accessibilityState={{ selected: drawColor === c }}
                accessibilityLabel={t('stories.draw_color')}
                style={[styles.colorDot, { backgroundColor: c }, drawColor === c && styles.colorDotActive]}
              />
            ))}
          </Animated.View>
        ) : null}

        {/* Typeface, colour and backdrop for the words, out of the Aa button
            beside it; their choices open on the keyboard bar below. */}
        {stylerOpen ? (
          <StoryTextToolbar
            style={[styles.styler, { top: railTop - 4 }]}
            font={textFont}
            color={textColor}
            bg={textBg}
            panel={textPanel}
            onPanel={setTextPanel}
            onBg={setTextBg}
          />
        ) : null}

        <View style={[styles.sideRail, { top: railTop }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('stories.tools')}
            accessibilityState={{ expanded: toolsExpanded }}
            onPress={() => setToolsExpanded((expanded) => !expanded)}
            style={styles.toolsToggle}
            hitSlop={4}
          >
            <Text style={styles.toolsToggleLabel}>{t('stories.tools')}</Text>
            <Ionicons name={toolsExpanded ? 'chevron-up' : 'chevron-down'} size={16} color="#FFF" />
          </Pressable>
          {toolsExpanded ? (
            <>
              <SideTool
                icon="text"
                label="Aa"
                active={activeTool === 'text'}
                onPress={() => {
                  setTextPanel(null);
                  setActiveTool((cur) => (cur === 'text' ? null : 'text'));
                }}
              />
              <SideTool
                icon="happy-outline"
                label={t('stories.stickers')}
                active={activeTool === 'sticker'}
                onPress={() => setActiveTool((cur) => (cur === 'sticker' ? null : 'sticker'))}
              />
              <SideTool
                icon="brush-outline"
                label={t('stories.draw')}
                active={activeTool === 'draw'}
                onPress={() => setActiveTool((cur) => (cur === 'draw' ? null : 'draw'))}
              />
              {/* A voice story has a sound of its own. */}
              {!isAudio ? (
                <SideTool
                  icon={music ? 'musical-notes' : 'musical-notes-outline'}
                  label={t('stories.music')}
                  active={activeTool === 'music' || !!music}
                  onPress={openMusic}
                />
              ) : null}
              {item?.kind === 'image' ? (
                <SideTool
                  icon="crop-outline"
                  label={t('stories.crop')}
                  active={cropOpen || !!croppedUri}
                  onPress={() => {
                    setActiveTool(null);
                    setCropOpen(true);
                  }}
                />
              ) : null}
              {/* A video can be cut to the stretch that becomes the story (#535). */}
              {isVideo && item?.durationMs ? (
                <SideTool
                  icon="cut-outline"
                  label={t('stories.trim')}
                  active={trimOpen || !!trimmed}
                  onPress={() => {
                    setActiveTool(null);
                    setTrimOpen(true);
                  }}
                />
              ) : null}
              {/* Photos only. A colour matrix over a moving picture is per-frame
                  work this does not do yet, and offering the tool on a video would
                  promise a filter that never reaches the file. */}
              {!isVideo && !isAudio && !textOnly && mediaUri ? (
                <SideTool
                  icon="color-filter-outline"
                  label={t('filters.title')}
                  active={activeTool === 'filter'}
                  onPress={() => setActiveTool((cur) => (cur === 'filter' ? null : 'filter'))}
                />
              ) : null}
        
            </>
          ) : null}
        </View>

        {activeTool === 'filter' && mediaUri ? (
          <View style={styles.filterTray}>
            <FilterStrip uri={mediaUri} value={filter} onChange={setFilter} />
          </View>
        ) : null}



      </ScreenSafeArea>

      {/* WhatsApp-style share bar: a summary of who sees it, and next. The
          choices themselves are on the share step. */}
      {/* Rides up with the keyboard, so Next stays tappable while the words
          are being written. The home-indicator padding is not needed above
          the keyboard, so the bar sits back down by that much. */}
      <KeyboardStickyView
        style={styles.shareBarDock}
        offset={{ closed: 0, opened: Math.max(insets.bottom, 14) - 14 }}
      >
      <View onLayout={(e) => setDockHeight(e.nativeEvent.layout.height)}>
      {activeTool === 'music' && music ? (
        <StoryMusicEditor
          music={music}
          trackMs={trackMs}
          windowMs={musicWindow}
          positionMs={(musicStatus.currentTime || 0) * 1000}
          playing={musicStatus.playing}
          onStart={(ms) => {
            setMusic((cur) => (cur ? { ...cur, startMs: ms } : cur));
            setMusicPaused(false);
          }}
          onTogglePlay={() => setMusicPaused((p) => !p)}
          onReplace={() => void chooseMusic()}
          onRemove={() => {
            setMusic(null);
            setActiveTool(null);
          }}
          onDone={() => setActiveTool(null)}
        />
      ) : null}
      {stylerOpen ? (
        <StoryTextChoices
          panel={textPanel}
          font={textFont}
          color={textColor}
          onFont={setTextFont}
          onColor={setTextColor}
        />
      ) : null}
      <View
        style={[styles.shareBar, { paddingBottom: Math.max(insets.bottom, 14) }]}
        onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}
      >
        {collab ? (
          <View style={styles.sharePill}>
            <Ionicons name="people-outline" size={16} color="#FFF" />
            <Text style={styles.sharePillText} numberOfLines={1}>
              {collab.title
                ? t('stories.collab_adding_to', { name: collab.title })
                : t('stories.collab_adding_untitled')}
            </Text>
          </View>
        ) : (
          <Pressable
            onPress={() => setStep('share')}
            style={({ pressed }) => [styles.sharePill, pressed && { opacity: 0.8 }]}
            accessibilityRole="button"
            accessibilityLabel={t('stories.share_step_title')}
          >
            <Ionicons
              name={audienceIcon(share)}
              size={16}
              color="#FFF"
            />
            <Text style={styles.sharePillText} numberOfLines={1}>
              {shareSummary(share)}
            </Text>
            {reshare ? (
              <Ionicons
                name="repeat"
                size={15}
                color="rgba(255,255,255,0.8)"
                accessibilityLabel={t('stories.reshare_mark')}
              />
            ) : keepsMoment(share) ? (
              <Ionicons name="albums-outline" size={15} color="rgba(255,255,255,0.8)" />
            ) : null}
            <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.7)" />
          </Pressable>
        )}
        <Pressable
          onPress={() => (collab ? void publish() : setStep('share'))}
          style={({ pressed }) => [
            styles.nextBtn,
            { backgroundColor: colors.primary },
            pressed && { transform: [{ scale: 0.95 }] },
          ]}
          accessibilityRole="button"
          accessibilityLabel={collab ? t('stories.collab_add') : t('stories.share_next')}
        >
          <Ionicons name="arrow-forward" size={22} color={colors.onPrimary} />
        </Pressable>
      </View>
      </View>
      </KeyboardStickyView>

      {stickers.map((st) => (
        <DraftStickerView
          key={st.key}
          sticker={st}
          onChange={updateSticker}
          onRemove={() => removeSticker(st.key)}
          minY={insets.top + 110}
          maxBottom={stickerMaxBottom}
        />
      ))}

      {/* Over the stickers, so a sticker placed high up never hides the
          buttons that add the next one. */}
      {activeTool === 'sticker' ? (
        <Animated.View entering={FadeIn.duration(180)} style={[styles.stickerTray, { top: insets.top + 120 }]}>
          <StickerChip
            label={t('stories.poll_mode')}
            icon="stats-chart"
            disabled={stickers.length >= MAX_STORY_STICKERS}
            onPress={() => {
              addSticker('poll');
              setActiveTool(null);
            }}
          />
          <StickerChip
            label={t('stories.question_mode')}
            icon="help-circle"
            disabled={stickers.length >= MAX_STORY_STICKERS}
            onPress={() => {
              addSticker('question');
              setActiveTool(null);
            }}
          />
          <StickerChip
            label={t('stories.mention')}
            icon="at"
            disabled={stickers.length >= MAX_STORY_STICKERS}
            onPress={() => {
              addSticker('mention');
              setActiveTool(null);
            }}
          />
          <StickerChip
            label={t('stories.link')}
            icon="link"
            onPress={() => {
              setCaption((c) => (c ? c : 'https://'));
              setActiveTool('text');
            }}
          />
        </Animated.View>
      ) : null}

      {cropOpen && item?.kind === 'image' && mediaUri ? (
        <StoryCrop
          uri={mediaUri}
          original={item.uri}
          onCancel={() => setCropOpen(false)}
          onDone={(next) => {
            if (next) setCroppedUri(next === item.uri ? null : next);
            setCropOpen(false);
          }}
        />
      ) : null}

      {trimOpen && isVideo && item?.durationMs ? (
        <StoryTrim
          durationMs={item.durationMs}
          initial={trimmed?.range ?? null}
          busy={trimBusy}
          onCancel={() => setTrimOpen(false)}
          onApply={async (range) => {
            // Nothing to cut: keep the capture as it is.
            if (isWholeClip(range, item.durationMs ?? 0)) {
              setTrimmed(null);
              setTrimOpen(false);
              return;
            }
            setTrimBusy(true);
            const out = await trimVideoFile(item.uri, range.startMs, range.endMs);
            setTrimBusy(false);
            if (!out) {
              appAlert(t('chats.action_failed_title'), t('stories.trim_failed'));
              return;
            }
            setTrimmed({ ...out, range });
            setTrimOpen(false);
          }}
        />
      ) : null}

      {step === 'share' ? (
        <StoryShareStep
          options={share}
          onChange={changeShare}
          reshareOf={reshare?.name}
          onBack={() => setStep('edit')}
          onShare={publish}
          // A reshare is of a story that ends: posted later, it may be gone.
          onSaveDraft={reshare ? undefined : saveForLater}
          previewUri={mediaUri}
          previewKind={isVideo ? 'video' : 'image'}
          previewAccent={isAudio ? '#12141A' : accent}
        />
      ) : null}
    </View>
  );
}

// ── Subcomponents ───────────────────────────────────────────────────────────

/**
 * The clip being made into a story, looping behind the tools so the person
 * sees what they picked. It has its own sound unless a song was put on it:
 * then the song is what the story sounds like, as in the viewer. Quiet on the
 * share step and while the app is behind something else.
 */
function EditorVideo({ uri, playing, muted }: { uri: string; playing: boolean; muted: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
  });
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  useEffect(() => {
    if (playing && foreground) player.play();
    else player.pause();
  }, [playing, foreground, player]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      nativeControls={false}
      allowsFullscreen={false}
      allowsPictureInPicture={false}
      pointerEvents="none"
    />
  );
}

function StickerChip({
  label,
  icon,
  onPress,
  disabled,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.stickerChip, disabled && { opacity: 0.4 }]}
      accessibilityState={{ disabled }}
    >
      <Ionicons name={icon} size={16} color="#FFF" />
      <Text style={styles.stickerChipText}>{label}</Text>
    </Pressable>
  );
}

/** One sticker on the canvas: dragged on its own, edited in place, removable. */
function DraftStickerView({
  sticker,
  onChange,
  onRemove,
  minY,
  maxBottom,
}: {
  sticker: DraftSticker;
  onChange: (key: string, patch: Partial<DraftSticker>) => void;
  onRemove: () => void;
  minY: number;
  maxBottom: number;
}) {
  const { colors } = useTheme();
  const { key } = sticker;
  // Stable per sticker: the draggable re-clamps whenever this changes.
  const onPositionChange = useCallback((position: StoryPosition) => onChange(key, { position }), [key, onChange]);
  const set = (patch: Partial<DraftSticker>) => onChange(key, patch);
  const remove = (
    <Pressable
      onPress={onRemove}
      hitSlop={10}
      style={styles.stickerRemove}
      accessibilityRole="button"
      accessibilityLabel={t('stories.sticker_remove')}
    >
      <Ionicons name="close" size={14} color="#FFF" />
    </Pressable>
  );

  return (
    <DraggableStoryElement
      position={sticker.position}
      scale={sticker.scale}
      rotation={sticker.rotation}
      onPositionChange={onPositionChange}
      onTransformChange={(transform) => onChange(key, transform)}
      minY={minY}
      maxBottom={maxBottom}
    >
      {sticker.type === 'poll' ? (
        <Animated.View entering={FadeInDown.springify()} style={[styles.pollCard, { backgroundColor: colors.surface }]}>
          {remove}
          <DragHint />
          <Text style={[styles.stickerEyebrow, { color: colors.textSecondary }]}>{t('stories.poll_mode')}</Text>
          <StickerTextInput
            value={sticker.question}
            onChangeText={(question) => set({ question })}
            placeholder={t('stories.poll_placeholder')}
            placeholderTextColor={colors.textMuted}
            style={[styles.stickerTitle, { color: colors.text }]}
          />
          <StoryMentionSuggest text={sticker.question} onChange={(question) => set({ question })} />
          {sticker.options.map((option, index) => (
            <View key={`poll-option-${index}`} style={styles.pollOptionRow}>
              <View style={{ flex: 1 }}>
                <PollOption
                  value={option}
                  placeholder={t('stories.poll_option', { index: index + 1 })}
                  onChange={(value) => set({ options: sticker.options.map((it, i) => (i === index ? value : it)) })}
                />
              </View>
              {sticker.options.length > 2 ? (
                <Pressable
                  onPress={() => set({ options: sticker.options.filter((_, i) => i !== index) })}
                  accessibilityRole="button"
                  accessibilityLabel={t('stories.poll_remove_option')}
                  hitSlop={8}
                >
                  <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
                </Pressable>
              ) : null}
            </View>
          ))}
          {sticker.options.length < 3 ? (
            <Pressable
              onPress={() => set({ options: [...sticker.options, ''] })}
              style={[styles.pollOptionAdd, { borderColor: colors.border }]}
              accessibilityRole="button"
            >
              <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
              <Text style={[styles.pollOptionAddText, { color: colors.primary }]}>{t('stories.poll_add_option')}</Text>
            </Pressable>
          ) : null}
        </Animated.View>
      ) : sticker.type === 'question' ? (
        <Animated.View entering={FadeInDown.springify()} style={[styles.questionCard, { backgroundColor: colors.surface }]}>
          {remove}
          <DragHint />
          <Text style={[styles.stickerEyebrow, { color: colors.textSecondary }]}>{t('stories.question_mode')}</Text>
          <StickerTextInput
            value={sticker.question}
            onChangeText={(question) => set({ question })}
            placeholder={t('stories.question_placeholder')}
            placeholderTextColor={colors.textMuted}
            style={[styles.stickerTitle, { color: colors.text }]}
          />
          <StoryMentionSuggest text={sticker.question} onChange={(question) => set({ question })} />
          <View style={[styles.answerBox, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[styles.answerHint, { color: colors.primary }]}>{t('stories.answer_placeholder')}</Text>
          </View>
        </Animated.View>
      ) : sticker.type === 'answer' ? (
        // Shared as it was written: the answer is someone else's words, so
        // it can be moved and removed but not edited.
        <Animated.View entering={FadeInDown.springify()} style={styles.answerSticker}>
          {remove}
          <AnswerCard question={sticker.question} answer={sticker.answer} />
        </Animated.View>
      ) : (
        <View>
          <View style={[styles.mentionSticker, { backgroundColor: colors.surface }]}>
            {remove}
            <DragHint />
            <Text style={[styles.mentionPrefix, { color: colors.primary }]}>@</Text>
            <StickerTextInput
              value={sticker.username}
              onChangeText={(username) => set({ username })}
              placeholder={t('stories.mention_handle')}
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              maxLength={40}
              style={[styles.mentionInput, { color: colors.text }]}
            />
          </View>
          {/* The handle typed here is a mention being written: suggest. */}
          <View style={styles.mentionSuggestSticker}>
            <StoryMentionSuggest
              text={`@${sticker.username.replace(/^@/, '')}`}
              onChange={(next) => set({ username: next.trim().replace(/^@/, '') })}
            />
          </View>
        </View>
      )}
    </DraggableStoryElement>
  );
}

function PollOption({
  value,
  placeholder,
  onChange,
}: {
  value: string;
  placeholder: string;
  onChange: (v: string) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.pollOption, { backgroundColor: colors.surfaceMuted }]}>
      <StickerTextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        style={[styles.pollOptionInput, { color: colors.text }]}
        maxLength={28}
      />
    </View>
  );
}

function DragHint() {
  const { colors } = useTheme();
  return (
    <View style={styles.dragHintRow}>
      <Ionicons name="move" size={13} color={colors.textSecondary} />
      <Text style={[styles.dragHint, { color: colors.textSecondary }]}>{t('stories.move_sticker')}</Text>
    </View>
  );
}

/**
 * A sticker the author can drag. The position is stored as a fraction of the
 * screen, so the viewer places it the same way on a phone of another size —
 * see clampStoryPosition in data/story-composition.
 */
/** Lets a sticker's text field stand its sticker's gestures down while typed in. */
const StickerFieldEditing = createContext<(editing: boolean) => void>(() => {});

function StickerTextInput({ onFocus, onBlur, ...rest }: ThemedTextInputProps) {
  const setEditing = useContext(StickerFieldEditing);
  return (
    <TextInput
      {...rest}
      onFocus={(e) => { setEditing(true); onFocus?.(e); }}
      onBlur={(e) => { setEditing(false); onBlur?.(e); }}
    />
  );
}

function DraggableStoryElement({
  position,
  scale,
  rotation,
  onPositionChange,
  onTransformChange,
  minY,
  maxBottom,
  children,
}: {
  position: StoryPosition;
  scale: number;
  rotation: number;
  onPositionChange: (position: StoryPosition) => void;
  onTransformChange: (transform: { scale: number; rotation: number }) => void;
  /** Highest the sticker's top edge may go, in screen pixels. */
  minY: number;
  /** Lowest its bottom edge may go: the top of whatever covers the canvas. */
  maxBottom: number;
  children: ReactNode;
}) {
  const [height, setHeight] = useState(0);
  // `position` is the sticker's visual center as a screen fraction, matching
  // the viewer. Bounds are calculated from the measured, rotated rectangle.
  const width = Math.min(320, W - 32);
  const x = useSharedValue(position.x * W);
  const y = useSharedValue(position.y * H);
  // Seeded from plain numbers: reading `.value` during render is what
  // Reanimated's strict mode warns about.
  const startX = useSharedValue(position.x * W);
  const startY = useSharedValue(position.y * H);
  const scaleValue = useSharedValue(scale);
  // Persisted transforms use degrees; native rotation gestures use radians.
  const rotationValue = useSharedValue(storyRotationToRadians(rotation));
  const startScale = useSharedValue(scale);
  const startRotation = useSharedValue(storyRotationToRadians(rotation));

  // Re-clamp when the sticker or the panel below it changes size, so a
  // sticker that grows (a third poll option) never slides under the panel.
  useEffect(() => {
    const fitted = fitStoryOverlay(position.x * W, position.y * H, width, height, { scale, rotation }, {
      left: 16, top: minY, right: W - 16, bottom: maxBottom,
    });
    x.value = fitted.centerX;
    y.value = fitted.centerY;
    if (height > 0 && (Math.abs(fitted.centerX / W - position.x) > 0.002 || Math.abs(fitted.centerY / H - position.y) > 0.002 || fitted.transform.scale !== scale)) {
      onPositionChange({ x: fitted.centerX / W, y: fitted.centerY / H });
      if (fitted.transform.scale !== scale) onTransformChange(fitted.transform);
    }
  }, [position.x, position.y, minY, maxBottom, height, scale, rotation, width, onPositionChange, onTransformChange, x, y]);
  useEffect(() => { scaleValue.value = scale; rotationValue.value = storyRotationToRadians(rotation); }, [scale, rotation, scaleValue, rotationValue]);
  const fit = (centerX: number, centerY: number, nextScale: number, rotationRadians: number) => {
    'worklet';
    return fitStoryOverlay(centerX, centerY, width, height, { scale: nextScale, rotation: gestureRotationToDegrees(rotationRadians) }, {
      left: 16, top: minY, right: W - 16, bottom: maxBottom,
    });
  };
  const drag = Gesture.Pan()
    .onBegin(() => {
      startX.value = x.value;
      startY.value = y.value;
    })
    .onUpdate((event) => {
      const fitted = fit(startX.value + event.translationX, startY.value + event.translationY, scaleValue.value, rotationValue.value);
      x.value = fitted.centerX;
      y.value = fitted.centerY;
    })
    .onEnd(() => {
      runOnJS(onPositionChange)({ x: x.value / W, y: y.value / H });
    });
  const pinch = Gesture.Pinch().onBegin(() => { startScale.value = scaleValue.value; }).onUpdate((e) => {
    const requestedScale = Math.min(2.5, Math.max(0.5, startScale.value * e.scale));
    const fitted = fit(x.value, y.value, requestedScale, rotationValue.value);
    scaleValue.value = fitted.transform.scale; x.value = fitted.centerX; y.value = fitted.centerY;
  }).onEnd(() => { runOnJS(onPositionChange)({ x: x.value / W, y: y.value / H }); runOnJS(onTransformChange)({ scale: scaleValue.value, rotation: gestureRotationToDegrees(rotationValue.value) }); });
  const twist = Gesture.Rotation().onBegin(() => { startRotation.value = rotationValue.value; }).onUpdate((e) => {
    const fitted = fit(x.value, y.value, scaleValue.value, startRotation.value + e.rotation);
    rotationValue.value = storyRotationToRadians(fitted.transform.rotation); scaleValue.value = fitted.transform.scale; x.value = fitted.centerX; y.value = fitted.centerY;
  }).onEnd(() => { runOnJS(onPositionChange)({ x: x.value / W, y: y.value / H }); runOnJS(onTransformChange)({ scale: scaleValue.value, rotation: gestureRotationToDegrees(rotationValue.value) }); });
  // A field inside (poll, question, @mention) is being typed in: the drag
  // would take the finger that places the cursor or selects (#543).
  const [fieldEditing, setFieldEditing] = useState(false);
  const gestures = Gesture.Simultaneous(drag.enabled(!fieldEditing), pinch.enabled(!fieldEditing), twist.enabled(!fieldEditing));

  const animatedPosition = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value - W / 2 }, { translateY: y.value - H / 2 },
      { rotate: `${rotationValue.value}rad` }, { scale: scaleValue.value },
    ],
  }));

  return (
    <GestureDetector gesture={gestures}>
      <Animated.View
        style={[styles.draggableOverlay, animatedPosition]}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
      >
        <StickerFieldEditing.Provider value={setFieldEditing}>{children}</StickerFieldEditing.Provider>
      </Animated.View>
    </GestureDetector>
  );
}

/** Caption and emoji text can be moved with a long press and transformed with two fingers. */
function StoryOverlayGesture({
  position, transform, onPositionChange, onTransformChange, children, enabled = true,
}: {
  /** Off while a field inside is being edited, so it keeps its own touches. */
  enabled?: boolean;
  position: StoryPosition;
  transform: { scale: number; rotation: number };
  onPositionChange: (position: StoryPosition) => void;
  onTransformChange: (transform: { scale: number; rotation: number }) => void;
  children: ReactNode;
}) {
  const [size, setSize] = useState({ width: Math.min(320, W - 32), height: 64 });
  const initialTranslation = storyPositionTranslation(position, W, H);
  const x = useSharedValue(initialTranslation.x + W / 2);
  const y = useSharedValue(initialTranslation.y + H / 2);
  const startX = useSharedValue(x.value);
  const startY = useSharedValue(y.value);
  const scale = useSharedValue(transform.scale);
  const rotation = useSharedValue(storyRotationToRadians(transform.rotation));
  const startScale = useSharedValue(transform.scale);
  const startRotation = useSharedValue(storyRotationToRadians(transform.rotation));
  const fit = useCallback((centerX: number, centerY: number, nextScale: number, rotationRadians: number) => {
    'worklet';
    return fitStoryOverlay(centerX, centerY, size.width, size.height, { scale: nextScale, rotation: gestureRotationToDegrees(rotationRadians) }, {
      left: 16, top: 32, right: W - 16, bottom: H - 140,
    });
  }, [size]);
  useEffect(() => {
    const fitted = fit(position.x * W, position.y * H, transform.scale, storyRotationToRadians(transform.rotation));
    x.value = fitted.centerX; y.value = fitted.centerY;
    if (Math.abs(fitted.centerX / W - position.x) > 0.002 || Math.abs(fitted.centerY / H - position.y) > 0.002) {
      onPositionChange({ x: fitted.centerX / W, y: fitted.centerY / H });
    }
    if (Math.abs(fitted.transform.scale - transform.scale) > 0.001) onTransformChange(fitted.transform);
  }, [position.x, position.y, transform.scale, transform.rotation, size, x, y, fit, onPositionChange, onTransformChange]);
  useEffect(() => { scale.value = transform.scale; rotation.value = storyRotationToRadians(transform.rotation); }, [transform.scale, transform.rotation, scale, rotation]);
  const pan = Gesture.Pan().activateAfterLongPress(280).onBegin(() => { startX.value = x.value; startY.value = y.value; })
    .onUpdate((e) => { const fitted = fit(startX.value + e.translationX, startY.value + e.translationY, scale.value, rotation.value); x.value = fitted.centerX; y.value = fitted.centerY; })
    .onEnd(() => runOnJS(onPositionChange)({ x: x.value / W, y: y.value / H }));
  const pinch = Gesture.Pinch().onBegin(() => { startScale.value = scale.value; }).onUpdate((e) => { const requestedScale = Math.min(2.5, Math.max(0.5, startScale.value * e.scale)); const fitted = fit(x.value, y.value, requestedScale, rotation.value); scale.value = fitted.transform.scale; x.value = fitted.centerX; y.value = fitted.centerY; })
    .onEnd(() => { runOnJS(onPositionChange)({ x: x.value / W, y: y.value / H }); runOnJS(onTransformChange)({ scale: scale.value, rotation: gestureRotationToDegrees(rotation.value) }); });
  const twist = Gesture.Rotation().onBegin(() => { startRotation.value = rotation.value; }).onUpdate((e) => { const fitted = fit(x.value, y.value, scale.value, startRotation.value + e.rotation); rotation.value = storyRotationToRadians(fitted.transform.rotation); scale.value = fitted.transform.scale; x.value = fitted.centerX; y.value = fitted.centerY; })
    .onEnd(() => { runOnJS(onPositionChange)({ x: x.value / W, y: y.value / H }); runOnJS(onTransformChange)({ scale: scale.value, rotation: gestureRotationToDegrees(rotation.value) }); });
  const gesture = Gesture.Simultaneous(pan.enabled(enabled), pinch.enabled(enabled), twist.enabled(enabled));
  const style = useAnimatedStyle(() => ({ transform: [
    { translateX: x.value - W / 2 }, { translateY: y.value - H / 2 },
    { rotate: `${rotation.value}rad` }, { scale: scale.value },
  ] }));
  return <GestureDetector gesture={gesture}><Animated.View onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })} style={[{ width: '100%', maxWidth: Math.min(320, W - 32), alignItems: 'center' }, style]}>{children}</Animated.View></GestureDetector>;
}

// ── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  shareBarDock: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  shareBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  sharePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  sharePillText: { ...Typography.bodyStrong, color: '#FFF', flex: 1, fontSize: 14 },
  nextBtn: {
    width: 52,
    height: 52,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  root: { flex: 1, backgroundColor: '#000' },
  audioOrb: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(79, 70, 229,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
  },
  topRightCluster: { flexDirection: 'row', gap: Spacing.sm },
  forwardedChipRow: { alignItems: 'center', marginTop: Spacing.sm },
  forwardedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  forwardedChipText: { ...Typography.caption, color: '#FFF', fontStyle: 'italic' },
  colorRow: {
    flexDirection: 'row',
    // Undo, three brush sizes and eight colours are about 400 px: on a 360 dp
    // screen they wrap onto a second line instead of running off the edge.
    flexWrap: 'wrap',
    justifyContent: 'center',
    maxWidth: '94%',
    alignSelf: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.lg,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  colorDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)' },
  brushOption: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 2, borderColor: CameraColors.onStageFaint },
  colorDotActive: { borderColor: '#FFF', borderWidth: 3, transform: [{ scale: 1.2 }] },
  sideRail: { position: 'absolute', right: Spacing.md, gap: Spacing.lg, alignItems: 'center' },
  toolsToggle: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  toolsToggleLabel: { ...Typography.caption, color: '#FFF', fontWeight: '700' },
  // Level with the Aa button, just left of the rail it grows out of.
  styler: { position: 'absolute', right: Spacing.md + 52 + Spacing.sm },
  editChrome: { flex: 1 },
  editScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.18)' },
  textImageScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.38)' },
  textOrbA: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(255,255,255,0.12)',
    top: H * 0.18,
    left: -60,
  },
  textOrbB: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(0,0,0,0.1)',
    bottom: H * 0.28,
    right: -40,
  },
  audioEditCard: { alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.lg },
  audioReady: { ...Typography.bodyStrong, color: '#FFF' },
  storyTextInput: { width: '100%' },
  // Sized to the words, so the pill hugs them.
  storyTextInputBoxed: { alignSelf: 'center', maxWidth: '100%', minWidth: 48 },
  textBgToggle: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captionTapZone: { paddingHorizontal: Spacing.lg },
  mentionSuggest: { alignSelf: 'stretch', borderRadius: Radii.lg, overflow: 'hidden' },
  mentionSuggestSticker: { width: 260, marginTop: Spacing.xs, borderRadius: Radii.lg, overflow: 'hidden' },
  overlayCaptionHint: { ...Typography.body, color: 'rgba(255,255,255,0.5)', textAlign: 'center' },
  videoBadge: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  videoBadgeText: { ...Typography.micro, color: '#FFF', fontWeight: '700' },
  stickerTray: { position: 'absolute', right: 64, gap: Spacing.sm, alignItems: 'flex-end' },
  stickerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  stickerChipText: { ...Typography.caption, color: '#FFF', fontWeight: '600' },
  pollCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#FFF',
    borderRadius: 22,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  answerSticker: { width: 300 },
  questionCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#FFF',
    borderRadius: 22,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  stickerEyebrow: {
    ...Typography.micro,
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  stickerTitle: { ...Typography.h3, color: '#111827', paddingVertical: 0 },
  draggableOverlay: {
    position: 'absolute',
    left: W / 2,
    top: H / 2,
    width: Math.min(320, W - 32),
    marginLeft: -Math.min(160, (W - 32) / 2),
  },
  stickerRemove: {
    position: 'absolute',
    top: -8,
    right: -8,
    zIndex: 2,
    width: 24,
    height: 24,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  dragHintRow: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  dragHint: { ...Typography.micro, fontWeight: '600' },
  pollOptionRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  pollOptionAdd: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
    borderRadius: Radii.lg,
  },
  pollOptionAddText: { ...Typography.caption, fontWeight: '700' },
  mentionSticker: {
    width: '100%',
    minHeight: 112,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radii.xl,
    gap: Spacing.xs,
  },
  mentionPrefix: { ...Typography.h2, fontWeight: '800' },
  mentionInput: { ...Typography.bodyStrong, minWidth: 170, textAlign: 'center' },
  pollOption: {
    minHeight: 46,
    borderRadius: Radii.lg,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
  pollOptionInput: { ...Typography.bodyStrong, color: '#111827' },
  answerBox: {
    minHeight: 48,
    borderRadius: Radii.lg,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  answerHint: { ...Typography.bodyStrong },
  // Between the close button and the right-hand ones, giving way to both.
  musicChip: { flexShrink: 1, marginHorizontal: Spacing.sm },
  filterTray: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 92,
    backgroundColor: 'rgba(10,11,15,0.82)',
  },
});
