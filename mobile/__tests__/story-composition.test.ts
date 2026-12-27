import { describe, expect, test } from 'bun:test';

import {
  asksSomething,
  buildMentionCaption,
  buildPollCaption,
  buildStickersCaption,
  buildStoryCaption,
  clampStoryTransform,
  MIN_PERSISTED_STORY_SCALE,
  gestureRotationToDegrees,
  normalizeStoryRotation,
  storyPositionTranslation,
  storyRotationToRadians,
  withTextStyle,
  withTextTransform,
  clampStoryPosition,
  parseStoryCaption,
  pollValidationError,
  storyWords,
  storyKindFor,
} from '@/data/story-composition';
import {
  nextVisibleCommentCount,
  visibleCommentBatch,
  visibleCommentCount,
} from '@/data/story-comment-pagination';

test('poll options require a question and two or three non-empty answers', () => {
  expect(pollValidationError('', ['Yes', 'No'])).toBe('question_required');
  expect(pollValidationError('Choose', ['Yes'])).toBe('poll_needs_two_options');
  expect(pollValidationError('Choose', ['Yes', ''])).toBe('poll_option_required');
  expect(pollValidationError('Choose', ['A', 'B'])).toBeUndefined();
  expect(pollValidationError('Choose', ['A', 'B', 'C'])).toBeUndefined();
  expect(pollValidationError('Choose', ['A', 'B', 'C', 'D'])).toBe('poll_needs_two_options');
});

test('interactive captions keep options, mentions and safe positions through reload', () => {
  const caption = buildPollCaption('Pick one', ['A', 'B', 'C'], { x: 1, y: -1 }, '@ana');
  expect(parseStoryCaption('poll', caption)).toEqual({
    displayCaption: 'Pick one',
    question: 'Pick one',
    options: ['A', 'B', 'C'],
    mention: 'ana',
    position: { x: 0.82, y: 0.2 },
    // Every sticker as its own entry, the shape the viewer renders from.
    stickers: [
      { type: 'poll', question: 'Pick one', options: ['A', 'B', 'C'], position: { x: 0.82, y: 0.2 } },
      { type: 'mention', username: 'ana', position: { x: 0.82, y: 0.2 } },
    ],
  });
  expect(parseStoryCaption('poll', '{"q":"Legacy","a":"Yes","b":"No"}').options).toEqual([
    'Yes',
    'No',
  ]);
});

test('separate mention stickers persist their text and bounded position', () => {
  expect(parseStoryCaption('text', buildMentionCaption('Hello', 'ana', { x: 0, y: 1 }))).toEqual({
    displayCaption: 'Hello',
    mention: 'ana',
    position: { x: 0.18, y: 0.7 },
    stickers: [{ type: 'mention', username: 'ana', position: { x: 0.18, y: 0.7 } }],
  });
  expect(clampStoryPosition({ x: 0.4, y: 0.6 })).toEqual({ x: 0.4, y: 0.6 });
});

test('story sticker scale and rotation survive publish caption parsing within limits', () => {
  const caption = buildStickersCaption('', [
    { type: 'mention', username: 'ana', position: { x: 0.5, y: 0.4 }, scale: 1.75, rotation: 42 },
    { type: 'question', question: 'Ask me', position: { x: 0.3, y: 0.6 }, scale: 99, rotation: -240 },
  ]);
  expect(parseStoryCaption('text', caption).stickers).toEqual([
    { type: 'mention', username: 'ana', position: { x: 0.5, y: 0.4 }, scale: 1.75, rotation: 42 },
    { type: 'question', question: 'Ask me', options: undefined, username: undefined, answer: undefined, position: { x: 0.3, y: 0.6 }, scale: 2.5, rotation: 120 },
  ]);
  expect(clampStoryTransform({ scale: -1, rotation: 400 })).toEqual({ scale: MIN_PERSISTED_STORY_SCALE, rotation: 40 });
});

test('caption text and emoji transforms survive style metadata and reload', () => {
  const caption = withTextTransform(withTextStyle('Hi 👋', { color: '#FF0000' }), { scale: 1.4, rotation: -28 }, { x: 0.34, y: 0.62 });
  expect(parseStoryCaption('image', caption)).toMatchObject({
    displayCaption: 'Hi 👋', textColor: '#FF0000', textScale: 1.4, textRotation: -28,
    textPosition: { x: 0.34, y: 0.62 },
  });
});

test('persisted rotation stays in degrees across another gesture', () => {
  const persistedDegrees = 90;
  const gestureRadians = storyRotationToRadians(persistedDegrees);
  expect(gestureRadians).toBeCloseTo(Math.PI / 2);
  expect(gestureRotationToDegrees(gestureRadians + Math.PI / 18)).toBeCloseTo(100);
  expect(gestureRotationToDegrees(storyRotationToRadians(-175) - Math.PI / 9)).toBe(165);
  expect(normalizeStoryRotation(190)).toBe(-170);
  expect(normalizeStoryRotation(-190)).toBe(170);
  expect(normalizeStoryRotation(540)).toBe(180);
  expect(normalizeStoryRotation(-180)).toBe(180);
});

test('normalized text positions map to the same full-window translation in composer and viewer', () => {
  expect(storyPositionTranslation({ x: 0.5, y: 0.5 }, 390, 844)).toEqual({ x: 0, y: 0 });
  const translation = storyPositionTranslation({ x: 0.34, y: 0.62 }, 390, 844);
  expect(translation.x).toBeCloseTo(-62.4);
  expect(translation.y).toBeCloseTo(101.28);
});

test('comments show five at a time without skipping or duplicating rows', () => {
  const comments = Array.from({ length: 12 }, (_, index) => index + 1);
  expect(visibleCommentCount(comments.length, 0)).toBe(5);
  expect(visibleCommentBatch(comments, 5)).toEqual([1, 2, 3, 4, 5]);
  expect(nextVisibleCommentCount(comments.length, 5)).toBe(10);
  expect(visibleCommentBatch(comments, 10)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(nextVisibleCommentCount(comments.length, 10)).toBe(12);
  expect(visibleCommentBatch(comments, 12)).toEqual(comments);
});

test('a list shows what a story says, never how it is written', () => {
  const question = { type: 'question' as const, question: 'O que jogamos hoje?', position: { x: 0.5, y: 0.5 } };
  expect(storyWords('text', buildStickersCaption('Noite de jogos', [question]))).toBe('Noite de jogos');
  expect(storyWords('image', buildStickersCaption('', [question]))).toBe('O que jogamos hoje?');
  expect(storyWords('image', buildStickersCaption('', [{ type: 'mention', username: 'ana' }]))).toBe('');
  expect(storyWords('text', ' Só palavras ')).toBe('Só palavras');
  expect(storyWords('', '')).toBe('');
});

describe('a poll or a question on a story', () => {
  const poll = { type: 'poll' as const, question: 'Praia?', options: ['Sim', 'Não'], position: { x: 0.5, y: 0.3 }, scale: 1, rotation: 0 };
  const question = { type: 'question' as const, question: 'Onde é?', position: { x: 0.5, y: 0.6 }, scale: 1, rotation: 0 };
  const mention = { type: 'mention' as const, username: 'ana', position: { x: 0.5, y: 0.5 }, scale: 1, rotation: 0 };

  test('sits on what is there and never replaces it', () => {
    for (const media of ['image', 'video', 'audio'] as const) {
      expect(storyKindFor(media, [poll], false)).toBe(media);
      expect(storyKindFor(media, [mention, question], true)).toBe(media);
    }
    // Words, or a picture behind them, are a text story.
    expect(storyKindFor(null, [poll], true)).toBe('text');
    expect(storyKindFor(null, [mention], false)).toBe('text');
    // Alone on a colour, it is the story.
    expect(storyKindFor(null, [question, poll], false)).toBe('poll');
    expect(storyKindFor(null, [question], false)).toBe('question');
  });

  test('keeps the words, and is not drawn a second time as words', () => {
    for (const st of [poll, question]) {
      const bare = parseStoryCaption('image', buildStoryCaption('image', '', [st]));
      expect(bare.displayCaption).toBe('');
      expect(bare.stickers).toMatchObject([st]);
      const worded = parseStoryCaption('video', buildStoryCaption('video', ' Férias ', [st, mention]));
      expect(worded.displayCaption).toBe('Férias');
      expect(worded.stickers).toMatchObject([st, mention]);
    }
    expect(storyWords('image', buildStoryCaption('image', '', [question]))).toBe('Onde é?');
  });

  test('alone, it is written the way every installed app reads', () => {
    expect(JSON.parse(buildStoryCaption('poll', '', [poll]))).toEqual({ q: 'Praia?', options: ['Sim', 'Não'], position: { x: 0.5, y: 0.3 } });
    expect(JSON.parse(buildStoryCaption('question', '', [question]))).toEqual({ q: 'Onde é?', position: { x: 0.5, y: 0.6 } });
    expect(JSON.parse(buildStoryCaption('poll', '', [question, poll]))).toMatchObject({ v: 2, q: 'Praia?', options: ['Sim', 'Não'] });
    expect(JSON.parse(buildStoryCaption('image', 'Olá', [mention]))).toMatchObject({ v: 1, text: 'Olá', mention: 'ana' });
    expect(buildStoryCaption('image', ' Olá ', [])).toBe('Olá');
  });

  test('is what gives a still more time', () => {
    expect(asksSomething([mention, question])).toBe(true);
    expect(asksSomething([mention])).toBe(false);
  });
});
