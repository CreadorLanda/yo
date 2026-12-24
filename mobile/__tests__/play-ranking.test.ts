import { expect, mock, test } from 'bun:test';

import { contrast } from '@/data/color-math';
import type { PlayRanked } from '@/data/api/play';
import { levelKey, looksFor, nextLook, RANK_LINES, RANK_LOOKS, rankParam, readRank, readRankParam, shareOf } from '@/data/play-ranking';
import { buildStickersCaption, parseStoryCaption, withTextTransform } from '@/data/story-composition';
import en from '@/i18n/locales/en';
import pt from '@/i18n/locales/pt';

mock.module('react-native', () => ({ Platform: { OS: 'web', select: (o: Record<string, unknown>) => o.web ?? o.default } }));
const { PlayColors } = await import('@/constants/theme');
const { rankColors } = await import('@/data/play-rank-colors');

const me: PlayRanked = {
  user_id: 'u', name: 'Ana', username: 'ana', avatar: '', place: 2, points: 1216, played: 20, won: 12, drawn: 1, streak: 3, best_streak: 5,
};

test('a card on a story comes back as it was shared', () => {
  const rank = shareOf('chess', 'friends', 'place', me);
  const caption = buildStickersCaption('Quem me tira daqui?', [{ type: 'rank', rank, position: { x: 0.4, y: 0.6 }, scale: 1.2, rotation: 8 }]);
  const story = parseStoryCaption('text', withTextTransform(caption, { scale: 1, rotation: 0 }, { x: 0.5, y: 0.22 }));
  expect(story.displayCaption).toBe('Quem me tira daqui?');
  expect(story.stickers).toHaveLength(1);
  expect(story.stickers?.[0]).toMatchObject({ type: 'rank', rank, position: { x: 0.4, y: 0.6 }, scale: 1.2, rotation: 8 });
});

test('a card that makes no sense is left out, and numbers are kept in bounds', () => {
  expect(readRank({ game: 'chess', look: 'crown' })).toBeNull();
  expect(readRank({ look: 'place' })).toBeNull();
  expect(readRank({ game: 'poker', look: 'points', points: -5, place: 'x', scope: 'all' })).toMatchObject({ game: 'poker', points: 0, place: 1, scope: 'friends' });
  const bad = JSON.stringify({ v: 2, text: 'olá', stickers: [{ type: 'rank' }] });
  expect(parseStoryCaption('text', bad).stickers).toEqual([]);
});

test('only what is worth showing is offered', () => {
  expect(looksFor(me, 5)).toEqual(['place', 'points', 'streak']);
  expect(looksFor({ streak: 1 }, 5)).toEqual(['place', 'points']);
  expect(looksFor({ streak: 0 }, 1)).toEqual(['points']);
});

test('the editor gets the card whole, and a tap goes round what it can say', () => {
  const draft = { rank: shareOf('chess', 'friends', 'place', me), looks: looksFor(me, 5) };
  expect(readRankParam(rankParam(draft))).toEqual(draft);
  let turning = draft;
  const seen = [0, 1, 2].map(() => {
    const look = nextLook(turning);
    turning = { ...turning, rank: { ...turning.rank, look } };
    return look;
  });
  expect(seen).toEqual(['points', 'streak', 'place']);
  expect(nextLook({ ...draft, looks: ['place'] })).toBe('place');
  for (const bad of [undefined, '', 'x', 'null', '[]', '{"game":"chess"}']) expect(readRankParam(bad)).toBeNull();
  expect(readRankParam('{"game":"chess","look":"points","looks":["crown"]}')?.looks).toEqual(['points']);
});

test('levels go up with the points', () => {
  expect([100, 949, 950, 1000, 1050, 1150, 1300, 9000].map(levelKey)).toEqual([
    'play.level_rookie', 'play.level_rookie', 'play.level_player', 'play.level_player', 'play.level_ace', 'play.level_master', 'play.level_legend', 'play.level_legend',
  ]);
});

test('white words read on every colour, whatever the theme', () => {
  for (const primary of ['#5B3DF5', '#FFE066', '#FFFFFF', '#000000', 'rgba(16,185,129,0.6)']) {
    const all = rankColors(primary);
    expect(new Set(all).size).toBe(all.length);
    for (const c of all) expect(contrast(PlayColors.paper, c)).toBeGreaterThanOrEqual(4.5);
  }
});

test('every look has its lines in both languages, short enough to write over', () => {
  for (const words of [en.play, pt.play] as Record<string, string>[]) {
    for (const look of RANK_LOOKS) {
      for (let n = 1; n <= RANK_LINES; n += 1) {
        const line = words[`rank_say_${look}_${n}`];
        expect(line?.length).toBeGreaterThan(0);
        expect(line.length).toBeLessThanOrEqual(60);
      }
    }
  }
});
