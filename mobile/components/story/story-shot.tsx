import { useEffect, useRef } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { RankCard } from '@/components/play/rank-card';
import { AnswerCard } from '@/components/story/answer-card';
import { StoryPlayCard } from '@/components/story/play-card';
import { PollCard } from '@/components/story/poll-card';
import { QuestionCard } from '@/components/story/question-card';
import { StoryDrawing } from '@/components/story/story-drawing';
import { StoryPlainGround, StoryWordsShade } from '@/components/story/story-face';
import { storyText, storyTextBoxStyle, storyTextStyle } from '@/components/story/story-text';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { parseStoryCaption, storyPositionTranslation, type StorySticker } from '@/data/story-composition';
import type { StoryKind } from '@/data/mock';
import { t } from '@/i18n';

const { width: W, height: H } = Dimensions.get('window');

export type StoryToShoot = { kind: StoryKind; caption: string; accent: string; hasPicture: boolean };

/** Whether there is anything on a story besides its picture. */
export function needsShot({ kind, caption, hasPicture }: StoryToShoot): boolean {
  if (!hasPicture || kind === 'text') return true;
  const on = parseStoryCaption(kind, caption);
  return !!on.displayCaption.trim() || on.stickers.length > 0 || !!on.drawing?.some((s) => !s.blur);
}

/**
 * Everything that is on a story besides its picture, as the viewer draws it,
 * taken as a see-through picture the size of the screen (#337). Another app
 * gets one flat file: words and stickers would not be there otherwise. A story
 * with no picture is taken with its colour.
 *
 * It has to be on screen to be taken: whoever mounts it covers it.
 */
export function StoryShot({ story, onDone }: { story: StoryToShoot; onDone: (uri: string | null) => void }) {
  const ref = useRef<View>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let gone = false;
    // The drawing measures itself first, and the text loads its face.
    const timer = setTimeout(() => {
      // In a promise from the start: in a browser it throws at once.
      Promise.resolve()
        .then(() => captureRef(ref, { format: 'png', result: 'tmpfile' }))
        .then((uri) => !gone && done.current(uri))
        .catch(() => !gone && done.current(null));
    }, SETTLE_MS);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, []);

  const on = parseStoryCaption(story.kind, story.caption);
  const words = story.kind === 'poll' || story.kind === 'question' ? '' : on.displayCaption;
  const at = storyPositionTranslation(on.textPosition ?? { x: 0.5, y: 0.5 }, W, H);
  return (
    <View
      ref={ref}
      collapsable={false}
      pointerEvents="none"
      style={styles.frame}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {!story.hasPicture ? <StoryPlainGround color={story.accent} /> : story.kind === 'text' ? <StoryWordsShade /> : null}
      {on.drawing ? <StoryDrawing strokes={on.drawing} /> : null}
      {words ? (
        <View style={storyText.layer}>
          <View
            style={[storyTextBoxStyle(on.textColor, on.textBg), {
              maxWidth: Math.min(320, W - 2 * Spacing.xl),
              transform: [
                { translateX: at.x },
                { translateY: at.y },
                { rotate: `${on.textRotation ?? 0}deg` },
                { scale: on.textScale ?? 1 },
              ],
            }]}
          >
            <Text style={storyTextStyle(story.kind === 'text' ? 'large' : 'overlay', on.textColor, on.textBg, on.textFont)}>
              {words}
            </Text>
          </View>
        </View>
      ) : null}
      {on.stickers.map((sticker, i) => {
        const spot = storyPositionTranslation(sticker.position ?? { x: 0.5, y: 0.42 }, W, H);
        return (
          <View key={i} style={styles.sticker}>
            <View
              style={[
                sticker.type === 'mention' ? null : styles.slot,
                {
                  transform: [
                    { translateX: spot.x },
                    { translateY: spot.y },
                    { rotate: `${sticker.rotation ?? 0}deg` },
                    { scale: sticker.scale ?? 1 },
                  ],
                },
              ]}
            >
              <Still sticker={sticker} accent={story.accent} words={on.displayCaption} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** A sticker as someone sees it before touching it. */
function Still({ sticker, accent, words }: { sticker: StorySticker; accent: string; words: string }) {
  switch (sticker.type) {
    case 'poll':
      return (
        <PollCard
          question={sticker.question || words}
          options={sticker.options?.length ? sticker.options : [t('stories.poll_yes'), t('stories.poll_no')]}
          accent={accent}
          isOwn={false}
          onVote={() => {}}
        />
      );
    case 'question':
      return <QuestionCard question={sticker.question} accent={accent} label={t('stories.answer_placeholder')} />;
    case 'answer':
      return <AnswerCard question={sticker.question ?? ''} answer={sticker.answer ?? ''} />;
    case 'play':
      return <StoryPlayCard tableId={sticker.tableId ?? ''} game={sticker.game ?? ''} onOpen={() => {}} />;
    case 'rank':
      return sticker.rank ? <RankCard rank={sticker.rank} color={accent} /> : null;
    default:
      return (
        <View style={styles.mention}>
          <Text style={styles.mentionText}>@{sticker.username}</Text>
        </View>
      );
  }
}

const SETTLE_MS = 160;

const styles = StyleSheet.create({
  frame: { position: 'absolute', top: 0, left: 0, width: W, height: H, overflow: 'hidden' },
  sticker: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: H,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  slot: { width: '100%', maxWidth: 320 },
  mention: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    backgroundColor: '#FFFFFF',
  },
  mentionText: { ...Typography.bodyStrong, color: '#111827' },
});
