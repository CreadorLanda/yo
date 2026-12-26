import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Dimensions, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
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
import { momentReach, momentRequest } from '@/data/moment-audience';
import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import {
  STORY_DRAW_COLORS,
  STORY_DRAW_SIZES,
  blurStrokes,
  undoStroke,
  withDrawing,
  type StoryStroke,
} from '@/data/story-drawing';
import { RoundBtn, Waveform } from '@/components/camera/camera-ui';
import { StoryCanvas } from '@/components/camera/story-canvas';
import { StoryCrop } from '@/components/camera/story-crop';
import { Chip, ChoiceRow, ColorDot, PanelAction, ToolPanel, ToolRow, type DockTool } from '@/components/camera/story-dock';
import { StoryLayoutTool } from '@/components/camera/story-layout-tool';
import { StoryTrim } from '@/components/camera/story-trim';
import { StoryMusicEditor } from '@/components/camera/story-music-editor';
import { StoryMusicSources } from '@/components/camera/story-music-sources';
import { StoryTextChoices, StoryTextToolbar, type StoryTextPanel } from '@/components/camera/story-text-tools';
import { useStoryLayout } from '@/components/camera/use-story-layout';
import { StoryMusicChip, useMusicLoop } from '@/components/story/story-music';
import { LensSliders } from '@/components/lens/lens-sliders';
import { LensStrip } from '@/components/lens/lens-strip';
import { useCanWearVideo } from '@/components/lens/lens-video';
import { RankCard } from '@/components/play/rank-card';
import { AnswerCard } from '@/components/story/answer-card';
import { StoryMentionSuggest } from '@/components/story/story-mention-suggest';
import {
  DEFAULT_STORY_TEXT_COLOR,
  storyText,
  storyTextBoxStyle,
  storyTextStyle,
  type StoryTextBg,
} from '@/components/story/story-text';
import { KEEP_KEYBOARD } from '@/components/ui/keyboard-away';
import { Text, TextInput, type ThemedTextInputProps } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { bakeLayout } from '@/data/bake-layout';
import { storyDurationSec, type CapturedItem } from '@/data/camera-modes';
import { appAlert } from '@/data/dialog-store';
import { MAX_TRIM_MS, autoCuts, isWholeClip } from '@/data/story-trim';
import { buildRender, storyCanvas, type StoryRender } from '@/data/story-layout';
import { trimVideoFile } from '@/data/story-trim-native';
import { showToast } from '@/data/toast-store';
import { bakeWear } from '@/data/lens/bake';
import { BARE, isBare, type Wear } from '@/data/lens/look';
import { asJpeg } from '@/data/photo-file';
import { bakeBlur } from '@/data/bake-blur';
import { BLUR_WIDTH_FACTOR } from '@/data/blur-geometry';
import { BlurPreview } from '@/components/story/blur-preview';
import { rankColors } from '@/data/play-rank-colors';
import { nextLook, RANK_LINES, type RankDraft, type RankLook, type RankShare } from '@/data/play-ranking';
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
import { useMade } from '@/hooks/use-lens';
import { useFirstPicture } from '@/hooks/use-tiles';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * What happens to a story after the shutter: text, stickers, the filter, how
 * the photos and videos sit on it, who sees it and for how long, then publish.
 *
 * Every tool is in one row above the share bar, and its choices open in that
 * same place (`story-dock`): the picture keeps the rest of the screen.
 *
 * Socialize extras over the Instagram editor: audience (public / contacts /
 * close), anonymous post, comments on or off, anonymous replies, and a
 * lifetime the author picks.
 *
 * It is handed what the camera produced and nothing else. `item` is null for
 * a story that is only text.
 */

type EditTool = 'text' | 'sticker' | 'draw' | 'music' | 'filter' | 'layout' | null;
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
  /** A ranking card's numbers. */
  rank?: RankShare;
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
  initialAnswer,
  initialRank,
  collab,
  reshare,
  onDiscard,
}: {
  item: CapturedItem | null;
  /** A forwarded message's text, or what was typed before going to the editor. */
  initialCaption?: string;
  /** Starts with the forwarded sign on; the person may take it off (#602). */
  initialForwarded?: boolean;
  /** An answer to one of your questions, placed as a sticker to share. */
  initialAnswer?: { question: string; answer: string };
  /** Your place in a game, placed as a sticker under a line you can change. */
  initialRank?: RankDraft;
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
  const dockGap = Math.max(insets.bottom + 8, 14);

  // A text story may carry a picture behind the words; it is still a text
  // story, so it never gets the photo tools (filter, caption tap zone).
  const [textBackgroundUri, setTextBackgroundUri] = useState<string | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [trimOpen, setTrimOpen] = useState(false);
  const [trimBusy, setTrimBusy] = useState(false);
  // The room the story is shown in, which the photo and the strokes are
  // measured against. The window until it has been laid out.
  const [stage, setStage] = useState({ width: W, height: H });
  // The photos and videos, each with its place. A cropped photo or a cut
  // video (#535) replaces its file; the capture is kept, so both can be redone.
  const story = useStoryLayout(item, stage);
  const { only, hasVideo, plain } = story;
  const onlyVideo = only?.kind === 'video';
  const isAudio = item?.kind === 'audio';
  const visual = story.items.length > 0;
  const mediaUri = story.items[0]?.uri ?? item?.uri ?? textBackgroundUri;
  /** The length of what will be published: the cut when there is one. */
  const clipMs = visual ? story.durationMs : item?.durationMs;
  const audioSec = Math.round((item?.durationMs ?? 0) / 1000);
  const textOnly = !item;

  // One of the ready lines, the same one for as long as this is open.
  const [rankLine] = useState(() => 1 + Math.floor(Math.random() * RANK_LINES));
  const rankWords = (look: RankLook) => t(`play.rank_say_${look}_${rankLine}`);
  const [caption, setCaption] = useState(() => (initialRank ? rankWords(initialRank.rank.look) : initialCaption));
  const [forwardedSign, setForwardedSign] = useState(initialForwarded);
  // A ranking card starts in the theme's own colour, on grounds its words read on.
  const [accents] = useState(() => (initialRank ? rankColors(colors.primary) : ACCENTS));
  const [accent, setAccent] = useState(accents[0]);
  const [textColor, setTextColor] = useState<string>(DEFAULT_STORY_TEXT_COLOR);
  const [textBg, setTextBg] = useState<StoryTextBg | undefined>(undefined);
  const [textFont, setTextFont] = useState<StoryTextFont>(DEFAULT_STORY_TEXT_FONT);
  // The finger drawing, in the order it was drawn so undo takes the last back.
  const [strokes, setStrokes] = useState<StoryStroke[]>([]);
  const [drawColor, setDrawColor] = useState<string>(STORY_DRAW_COLORS[2]);
  const [drawSize, setDrawSize] = useState<number>(STORY_DRAW_SIZES[1]);
  // The blur brush (#559): photos only, the bake is a still-image pass.
  const [drawBlur, setDrawBlur] = useState(false);
  const [textPosition, setTextPosition] = useState<StoryPosition>({ x: 0.5, y: initialRank ? 0.22 : 0.5 });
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
  const musicWindow = musicWindowMs(hasVideo ? 'video' : 'still', clipMs);
  const { status: musicStatus } = useMusicLoop(
    music?.uri ?? null,
    music?.startMs ?? 0,
    musicWindow,
    !!music && step === 'edit',
    musicPaused,
  );
  const trackMs = Math.round((musicStatus.duration || 0) * 1000);
  /** Going back to where songs come from, with one already chosen. */
  const [changingMusic, setChangingMusic] = useState(false);
  const openMusic = () => {
    setChangingMusic(false);
    openTool('music');
  };
  const [activeTool, setActiveTool] = useState<EditTool>(textOnly && !initialRank ? 'text' : null);
  const openTool = (tool: Exclude<EditTool, null>) => {
    if (tool !== 'text') Keyboard.dismiss();
    setTextPanel(null);
    setActiveTool(tool);
  };
  const closeTool = () => {
    Keyboard.dismiss();
    setSliding(false);
    setActiveTool(null);
  };
  // While the caption is being typed the move/pinch/rotate gesture stands
  // down: its long-press pan would take the hold iOS uses to place the cursor
  // and select (#543). With the keyboard down the text moves as before.
  const [captionEditing, setCaptionEditing] = useState(false);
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
      : initialRank
        ? [
            {
              key: 'rank-shared',
              type: 'rank',
              rank: initialRank.rank,
              question: '',
              answer: '',
              options: [],
              username: '',
              position: { x: 0.5, y: 0.52 },
              scale: 1,
              rotation: 0,
            },
          ]
        : [],
  );
  const hasRank = stickers.some((st) => st.type === 'rank');
  /** The card says something else large, and its line follows unless it was rewritten. */
  const turnRank = (key: string, rank: RankShare) => {
    const look = nextLook({ rank, looks: initialRank?.looks ?? [] });
    updateSticker(key, { rank: { ...rank, look } });
    setCaption((cur) => (cur === rankWords(rank.look) ? rankWords(look) : cur));
  };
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
  // The dock covers the bottom of the canvas; a sticker dragged under it could
  // be neither seen nor edited, so it is kept above where the dock rests.
  const [restHeight, setRestHeight] = useState(insets.bottom + 160);
  const stickerMaxBottom = H - restHeight - Spacing.sm;
  // The text tools (#523): which choices are open, and how much room the dock
  // takes with them, so the words never run under it.
  const [textPanel, setTextPanel] = useState<StoryTextPanel>(null);
  const [dockHeight, setDockHeight] = useState(0);
  const keyboardHeight = useKeyboardState((state) => (state.isVisible ? state.height : 0));
  // The words sit in the middle of what the keyboard leaves, between the top
  // bar and the dock riding on the keyboard: as tall as the nearer of the two
  // allows on both sides of the middle.
  const textTopReserve = insets.top + 44 + 2 * Spacing.md;
  const textMaxHeight = Math.max(
    96,
    H - keyboardHeight - 2 * Math.max(textTopReserve, dockHeight + Spacing.md),
  );
  const publishLock = useRef(false);
  // The filter over everything there is, beginning with the one that was on the
  // viewfinder. Nothing is written until the story leaves.
  const [wear, setWear] = useState<Wear>(item?.wear ?? BARE);
  const noWear = useCallback(() => setWear(BARE), []);
  const made = useMade(wear);
  const [sliding, setSliding] = useState(false);
  const canWearVideo = useCanWearVideo();
  /** What a video gets of it: on some phones a filter goes on photos only. */
  const videoWear = canWearVideo && !isBare(wear) ? wear : undefined;
  const firstPicture = useFirstPicture(story.items[0]?.uri ?? null, story.items[0]?.kind ?? 'image');
  // Blur needs a photo under it to blur (#559).
  const canBlur = visual && !hasVideo;
  const blurred = blurStrokes(strokes).length > 0;
  // A video joined a story that had something blurred: say so, rather than
  // leave the person believing it is still hidden.
  useEffect(() => {
    if (!hasVideo || !blurred) return;
    setStrokes((cur) => cur.filter((s) => !s.blur));
    showToast(t('stories.draw_blur_photos_only'), 'info', 3200);
  }, [hasVideo, blurred]);

  // Several photos, or one shrunk, as the single picture they will become:
  // what the blur brush blurs, and what the share step shows.
  const [composed, setComposed] = useState<string | null>(null);
  const wantsComposed = visual && !plain && !hasVideo && (step === 'share' || activeTool === 'draw' || blurred);
  const { items: storyItems, layout: storyLayout, tiny: storyTiny } = story;
  useEffect(() => {
    if (!wantsComposed) return;
    let alive = true;
    bakeLayout({ layout: storyLayout, items: storyItems, tiny: storyTiny, wear }, storyCanvas(stage, 540))
      .then((uri) => alive && setComposed(uri))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [wantsComposed, storyLayout, storyItems, storyTiny, wear, stage]);
  const blurUnder = plain ? mediaUri : composed;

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
        rank: st.rank,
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
      if (!caption.trim() && !hasMention && !hasAnswer && !hasRank) {
        appAlert(t('stories.sent_notice'), t('stories.creator_need_name') || 'Add a caption');
        return null;
      }
    } else if (isAudio && mediaUri) {
      kind = 'audio';
    } else if (mediaUri) {
      kind = hasVideo ? 'video' : 'image';
    } else if (caption.trim() || hasMention) {
      kind = 'text';
    } else {
      appAlert(t('stories.sent_notice'), 'Pick a photo, video, audio, or write something.');
      return null;
    }

    // What is on screen goes into the file here, once, on the way out. A
    // story that fills the screen keeps its own file; photos laid out any
    // other way become one picture on the phone; with a video among them the
    // server makes one video, and gets the numbers for it.
    let outUri = mediaUri;
    let render: StoryRender | undefined;
    if (visual && !hasPoll && !hasQuestion) {
      try {
        if (hasVideo && !plain) {
          const parts = buildRender(story.layout, story.items, storyCanvas(stage, 720), !!music);
          for (const src of parts.sources) {
            if (src.kind === 'video') src.wear = videoWear;
            else {
              const { uri } = await asJpeg(src.uri, 1600);
              src.uri = (await bakeWear(uri, wear))?.uri ?? uri;
            }
          }
          render = parts;
          outUri = story.items.find((it) => it.kind === 'video')?.uri ?? mediaUri;
        } else if (!hasVideo) {
          outUri =
            plain && mediaUri
              ? ((await bakeWear(mediaUri, wear))?.uri ?? mediaUri)
              : await bakeLayout({ layout: story.layout, items: story.items, tiny: story.tiny, wear }, storyCanvas(stage, 1080));
        }
      } catch {
        appAlert(t('chats.action_failed_title'), t('stories.layout_failed'));
        return null;
      }
    }
    // The blur goes into the file last, so the colours under it match the
    // rest. If it can't be written, nothing is published: the person believes
    // that part is hidden (#559).
    if (outUri && canBlur && blurred) {
      try {
        outUri = await bakeBlur(outUri, strokes, { width: W, height: H }, stage);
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
      film: kind === 'video' && !render && videoWear ? { wear: videoWear } : undefined,
      render,
      mediaMimeType:
        kind === 'video' ? 'video/mp4' : kind === 'audio' ? 'audio/mp4' : 'image/jpeg',
      audioDurationMs: kind === 'audio' ? item?.durationMs : undefined,
      accent,
      visibility: share.audience,
      ttlHours: share.ttlHours,
      isAnonymous: share.anonymous,
      momentVisibility: keepsMoment(share)
        ? momentRequest(momentReach(share.audience, share.momentAudience))
        : undefined,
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
    const whole = onlyVideo && !only.range ? (only.durationMs ?? 0) : 0;
    if (input.kind === 'video' && whole > MAX_TRIM_MS && only) {
      showToast(t('stories.trim_cutting'), 'info', 2600);
      const parts = autoCuts(whole);
      const files: { uri: string; durationMs: number }[] = [];
      for (const range of parts) {
        const out = await trimVideoFile(only.source.uri, range.startMs, range.endMs, videoWear);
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
          // It went on with the cut, in the same encoding.
          film: undefined,
          render: input.render && {
            ...input.render,
            duration_ms: Math.round(f.durationMs),
            sources: [{ uri: f.uri, kind: 'video', durationMs: f.durationMs }],
          },
          durationSec: storyDurationSec('video', f.durationMs),
        }),
      );
      router.back();
      return;
    }
    // A stretch that was chosen is cut again from the file as it came, together
    // with the filter: two encodings would show.
    if (input.film && only?.range) {
      input.localMediaUri = only.source.uri;
      input.film = { ...input.film, cut: only.range };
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


  const canWrite = !hasPoll && !hasQuestion;
  const tools: DockTool[] = [
    ...(canWrite
      ? [{ id: 'text', icon: 'text' as const, label: t('stories.text_mode'), used: !!caption.trim(), onPress: () => openTool('text') }]
      : []),
    {
      id: 'sticker',
      icon: 'happy-outline',
      label: t('stories.stickers'),
      used: stickers.length > 0,
      onPress: () => openTool('sticker'),
    },
    { id: 'draw', icon: 'brush-outline', label: t('stories.draw'), used: strokes.length > 0, onPress: () => openTool('draw') },
    // Where the server cannot make videos, a video only fills the screen.
    ...(visual && story.canShrink
      ? [{ id: 'layout', icon: 'grid-outline' as const, label: t('stories.layout'), used: !plain, onPress: () => openTool('layout') }]
      : []),
    // A voice story has a sound of its own.
    ...(isAudio
      ? []
      : [{ id: 'music', icon: 'musical-notes-outline' as const, label: t('stories.music'), used: !!music, onPress: openMusic }]),
    ...(only?.kind === 'image'
      ? [
          {
            id: 'crop',
            icon: 'crop-outline' as const,
            label: t('stories.crop'),
            used: only.uri !== only.source.uri,
            onPress: () => setCropOpen(true),
          },
        ]
      : []),
    // A video can be cut to the stretch that becomes the story (#535).
    ...(onlyVideo && only.source.durationMs
      ? [{ id: 'trim', icon: 'cut-outline' as const, label: t('stories.trim'), used: !!only.range, onPress: () => setTrimOpen(true) }]
      : []),
    // On a phone that draws no filter on what moves, offering one for a video
    // would promise what never reaches the file.
    ...(story.hasPhoto || (hasVideo && canWearVideo)
      ? [
          {
            id: 'filter',
            icon: 'color-filter-outline' as const,
            label: t('lens.title'),
            used: !isBare(wear),
            onPress: () => openTool('filter'),
          },
        ]
      : []),
  ];
  // While a tool is open the share bar steps aside, except on a text story,
  // where writing is the story.
  const sharing = activeTool === null || (textOnly && activeTool === 'text');
  const full = stickers.length >= MAX_STORY_STICKERS;
  const place = (type: StoryStickerType) => {
    addSticker(type);
    setActiveTool(null);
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

      {!solidBg && visual ? (
        <StoryCanvas
          items={story.items}
          layout={story.layout}
          canvas={story.canvas}
          stage={stage}
          tiny={story.tiny}
          wear={wear}
          onWornOff={noWear}
          playing={step === 'edit'}
          silent={!!music}
          editable={story.canShrink && !captionEditing && (activeTool === null || activeTool === 'layout')}
          onSpot={story.setSpot}
          onCrop={story.setCrop}
          onTouch={story.toFront}
        />
      ) : !solidBg && mediaUri ? (
        <Image source={{ uri: mediaUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : null}
      {!solidBg && canBlur && blurred && blurUnder ? (
        // The filter is already in the picture several photos became.
        <BlurPreview uri={blurUnder} wear={plain ? wear : BARE} strokes={strokes} stage={stage} />
      ) : null}
      {!solidBg && textOnly && mediaUri ? <View style={styles.textImageScrim} pointerEvents="none" /> : null}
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

        {(textOnly || activeTool === 'text' || isAudio) && canWrite ? (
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
              // A ranking card arrives with its line written: it is seen first.
              autoFocus={(textOnly && !initialRank) || activeTool === 'text'}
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
        ) : caption && canWrite ? (
          // Where it was put, not in the middle; held it moves, tapped it opens.
          <StoryOverlayGesture
            position={textPosition}
            transform={{ scale: textScale, rotation: textRotation }}
            onPositionChange={setTextPosition}
            onTransformChange={(next) => { setTextScale(next.scale); setTextRotation(next.rotation); }}
          >
            <Pressable onPress={() => openTool('text')} style={textBox}>
              <Text style={storyTextStyle('overlay', textColor, textBox ? textBg : undefined, textFont)}>{caption}</Text>
            </Pressable>
          </StoryOverlayGesture>
        ) : null}

        {item?.boomerang ? (
          <View style={[styles.videoBadge, { top: insets.top + Spacing.sm + 64 }]} pointerEvents="none">
            <Ionicons name="infinite" size={14} color={CameraColors.onStage} />
            <Text style={styles.videoBadgeText}>Boomerang</Text>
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

      {/* Under the bars, which a sticker is kept clear of. */}
      {stickers.map((st) => (
        <DraftStickerView
          key={st.key}
          sticker={st}
          onChange={updateSticker}
          onRemove={() => removeSticker(st.key)}
          accent={accent}
          onTurnRank={initialRank && initialRank.looks.length > 1 ? turnRank : undefined}
          minY={insets.top + 64}
          maxBottom={stickerMaxBottom}
        />
      ))}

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
                onPress={() => setAccent(accents[(accents.indexOf(accent) + 1) % accents.length])}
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
      </ScreenSafeArea>

      {/* One dock at the bottom: the tools, or the choices of the open one,
          and under them the share bar, a summary of who sees it and next. It
          rides up with the keyboard, so Next stays tappable while the words
          are being written. The home-indicator padding is not needed above
          the keyboard, so it sits back down by that much. */}
      <KeyboardStickyView
        style={styles.shareBarDock}
        offset={{ closed: 0, opened: dockGap - 14 }}
      >
        <View
          {...KEEP_KEYBOARD}
          style={[styles.dock, { paddingBottom: dockGap }]}
          onLayout={(e) => {
            const { height } = e.nativeEvent.layout;
            setDockHeight(height);
            if (activeTool === null) setRestHeight(height);
          }}
        >
          {activeTool === 'text' && canWrite ? (
            <ToolPanel
              title={t('stories.text_mode')}
              onDone={closeTool}
              actions={
                <StoryTextToolbar
                  font={textFont}
                  color={textColor}
                  bg={textBg}
                  panel={textPanel}
                  onPanel={setTextPanel}
                  onBg={setTextBg}
                />
              }
            >
              <StoryTextChoices panel={textPanel} font={textFont} color={textColor} onFont={setTextFont} onColor={setTextColor} />
            </ToolPanel>
          ) : activeTool === 'draw' ? (
            <ToolPanel
              title={t('stories.draw')}
              onDone={closeTool}
              actions={
                <>
                  {canBlur ? (
                    <PanelAction icon="water" label={t('stories.draw_blur')} on={drawBlur} onPress={() => setDrawBlur((b) => !b)} />
                  ) : null}
                  <PanelAction
                    icon="arrow-undo"
                    label={t('stories.draw_undo')}
                    disabled={strokes.length === 0}
                    onPress={() => setStrokes((cur) => undoStroke(cur))}
                  />
                </>
              }
            >
              <ChoiceRow>
                {STORY_DRAW_SIZES.map((w) => (
                  <Pressable
                    key={w}
                    onPress={() => setDrawSize(w)}
                    hitSlop={6}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: drawSize === w }}
                    accessibilityLabel={t('stories.draw_size')}
                    style={[styles.brush, drawSize === w && { borderColor: colors.primary }]}
                  >
                    <View style={{ width: 6 + w * 360, height: 6 + w * 360, borderRadius: 20, backgroundColor: CameraColors.onStage }} />
                  </Pressable>
                ))}
                <View style={styles.divider} />
                {STORY_DRAW_COLORS.map((c) => (
                  <ColorDot
                    key={c}
                    color={c}
                    on={drawColor === c && !(canBlur && drawBlur)}
                    label={t('stories.draw_color')}
                    onPress={() => {
                      setDrawColor(c);
                      // Picking a colour means drawing in it again.
                      setDrawBlur(false);
                    }}
                  />
                ))}
              </ChoiceRow>
            </ToolPanel>
          ) : activeTool === 'sticker' ? (
            <ToolPanel title={t('stories.stickers')} onDone={closeTool}>
              <ChoiceRow>
                <Chip icon="stats-chart" label={t('stories.poll_mode')} disabled={full} onPress={() => place('poll')} />
                <Chip icon="help-circle" label={t('stories.question_mode')} disabled={full} onPress={() => place('question')} />
                <Chip icon="at" label={t('stories.mention')} disabled={full} onPress={() => place('mention')} />
                <Chip
                  icon="link"
                  label={t('stories.link')}
                  disabled={!canWrite}
                  onPress={() => {
                    setCaption((c) => (c ? c : 'https://'));
                    openTool('text');
                  }}
                />
              </ChoiceRow>
            </ToolPanel>
          ) : activeTool === 'filter' && visual ? (
            sliding && made ? (
              <LensSliders made={made} wear={wear} onChange={setWear} onClose={() => setSliding(false)} />
            ) : (
              <ToolPanel title={t('lens.title')} onDone={closeTool}>
                <LensStrip still={firstPicture} wear={wear} onChange={setWear} onControls={() => setSliding(true)} />
              </ToolPanel>
            )
          ) : activeTool === 'layout' && visual ? (
            <StoryLayoutTool story={story} onDone={closeTool} />
          ) : activeTool === 'music' && (!music || changingMusic) ? (
            <StoryMusicSources
              onPicked={(picked) => {
                setMusic(picked);
                setMusicPaused(false);
                setChangingMusic(false);
              }}
              onDone={music ? () => setChangingMusic(false) : closeTool}
            />
          ) : activeTool === 'music' && music ? (
            <View style={styles.musicPanel}>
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
                onReplace={() => setChangingMusic(true)}
                onRemove={() => {
                  setMusic(null);
                  setActiveTool(null);
                }}
                onDone={closeTool}
              />
            </View>
          ) : (
            <ToolRow tools={tools} />
          )}
          {sharing ? (
            <View style={styles.shareBar}>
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
          ) : null}
        </View>
      </KeyboardStickyView>

      {cropOpen && only?.kind === 'image' ? (
        <StoryCrop
          uri={only.uri}
          original={only.source.uri}
          onCancel={() => setCropOpen(false)}
          onDone={(next) => {
            if (next) story.replaceOnly({ uri: next });
            setCropOpen(false);
          }}
        />
      ) : null}

      {trimOpen && onlyVideo && only.source.durationMs ? (
        <StoryTrim
          durationMs={only.source.durationMs}
          initial={only.range ?? null}
          busy={trimBusy}
          onCancel={() => setTrimOpen(false)}
          onApply={async (range) => {
            const { uri, durationMs = 0 } = only.source;
            // Nothing to cut: keep the capture as it is.
            if (isWholeClip(range, durationMs)) {
              story.replaceOnly({ uri, durationMs });
              setTrimOpen(false);
              return;
            }
            setTrimBusy(true);
            const out = await trimVideoFile(uri, range.startMs, range.endMs);
            setTrimBusy(false);
            if (!out) {
              appAlert(t('chats.action_failed_title'), t('stories.trim_failed'));
              return;
            }
            story.replaceOnly({ ...out, range });
            setTrimOpen(false);
          }}
        />
      ) : null}

      {step === 'share' ? (
        <StoryShareStep
          options={share}
          onChange={changeShare}
          reshareOf={reshare?.name}
          // The points on the card are in the ranking, beside a name.
          namesAuthor={hasRank}
          onBack={() => setStep('edit')}
          onShare={publish}
          // A reshare is of a story that ends: posted later, it may be gone.
          onSaveDraft={reshare ? undefined : saveForLater}
          previewUri={(!plain && !hasVideo && composed) || mediaUri}
          previewKind={story.items[0]?.kind ?? 'image'}
          previewWear={story.items[0]?.kind === 'video' ? videoWear : plain ? wear : undefined}
          previewAccent={isAudio ? '#12141A' : accent}
          previewWords={textOnly ? caption.trim() : undefined}
        />
      ) : null}
    </View>
  );
}

// ── Subcomponents ───────────────────────────────────────────────────────────

/** One sticker on the canvas: dragged on its own, edited in place, removable. */
function DraftStickerView({
  sticker,
  onChange,
  onRemove,
  accent,
  onTurnRank,
  minY,
  maxBottom,
}: {
  sticker: DraftSticker;
  onChange: (key: string, patch: Partial<DraftSticker>) => void;
  onRemove: () => void;
  /** The story's colour, which a ranking card wears. */
  accent: string;
  /** Changes what a ranking card says large, when there is more than one thing. */
  onTurnRank?: (key: string, rank: RankShare) => void;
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
      ) : sticker.type === 'rank' && sticker.rank ? (
        <Animated.View entering={FadeInDown.springify()} style={styles.answerSticker}>
          <Pressable
            onPress={onTurnRank ? () => onTurnRank(key, sticker.rank!) : undefined}
            disabled={!onTurnRank}
            accessibilityRole="button"
            accessibilityHint={onTurnRank ? t('play.rank_turn') : undefined}
          >
            <RankCard rank={sticker.rank} color={accent} label={t('play.challenge')} />
          </Pressable>
          {remove}
          {/* Outside the card's own box, so the viewer centres it the same. */}
          {onTurnRank ? (
            <View style={styles.rankHint} pointerEvents="none">
              <Ionicons name="swap-horizontal" size={14} color="#FFF" />
              <Text style={styles.rankHintText}>{t('play.rank_turn')}</Text>
            </View>
          ) : null}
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
        // The position is its middle, here as in the viewer: laid out from its
        // top, what was published sat half its height above where it was put.
        style={[styles.draggableOverlay, { marginTop: -height / 2 }, animatedPosition]}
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
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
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
  dock: {
    backgroundColor: CameraColors.mask,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    overflow: 'hidden',
  },
  musicPanel: { paddingTop: Spacing.md },
  brush: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    borderWidth: 2,
    borderColor: CameraColors.hairline,
  },
  divider: { width: 1, height: 24, marginHorizontal: Spacing.xs, backgroundColor: CameraColors.hairline },
  shareBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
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
  editChrome: { flex: 1 },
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
  mentionSuggest: { alignSelf: 'stretch', borderRadius: Radii.lg, overflow: 'hidden' },
  mentionSuggestSticker: { width: 260, marginTop: Spacing.xs, borderRadius: Radii.lg, overflow: 'hidden' },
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
  pollCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#FFF',
    borderRadius: 22,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  answerSticker: { width: 300, alignSelf: 'center' },
  rankHint: {
    position: 'absolute', top: '100%', alignSelf: 'center', marginTop: Spacing.sm,
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs,
    borderRadius: Radii.pill, paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, backgroundColor: 'rgba(0,0,0,0.45)',
  },
  rankHintText: { ...Typography.caption, color: '#FFF' },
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
});
