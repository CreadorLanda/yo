import { describe, expect, test } from 'bun:test';

import { emojiGroups, emojiRows, eraseAt, groupAt, insertAt, rowTops, tonesOf, TOO_NEW, withRecent } from '../data/composer-emoji';
import { EMOJI_CATALOGUE } from '../data/emoji-catalogue';
import { afterMention, insertMention } from '../data/mentions';

/** Emojis for the panel under the composer: what is in it, and what a tap does to what is written. */
describe('what is in the panel', () => {
  test('the ones too new for the phones people have are left out, with their tones: they are an empty box', () => {
    const shown = emojiGroups().flatMap((g) => g.emojis);
    for (const tooNew of ['\u{1FAEA}', '\u{1FAF9}', '\u{1FAF9}\u{1F3FF}', '\u{1FAE9}', '\u{1FADF}']) expect(shown).not.toContain(tooNew);
    expect(shown).toContain('\u{1FAE0}');
  });

  test('every group is there with one of each, and the skin tones wait behind the one they belong to', () => {
    expect(emojiGroups().map((g) => g.id)).toEqual(['faces', 'people', 'nature', 'food', 'travel', 'activities', 'objects', 'symbols', 'flags']);
    const shown = emojiGroups().flatMap((g) => g.emojis);
    expect(new Set(shown).size).toBe(shown.length);
    expect(shown).toContain('👋');
    expect(shown).toContain('🇦🇴');
    expect(shown).not.toContain('👋🏿');
    // None is lost: it is either shown or a tone of one that is.
    const reached = new Set(shown.flatMap((e) => [e, ...tonesOf(e)]));
    expect(Math.max(...EMOJI_CATALOGUE.map((e) => e.emoji.length))).toBeLessThanOrEqual(40);
    expect(EMOJI_CATALOGUE.filter((e) => !reached.has(e.emoji) && !TOO_NEW.test(e.emoji)).map((e) => e.name)).toEqual([]);
  });

  test('the tones of a hand are five, a face has none, and two people have more', () => {
    expect(tonesOf('👋')).toEqual(['👋🏻', '👋🏼', '👋🏽', '👋🏾', '👋🏿']);
    expect(tonesOf('😀')).toEqual([]);
    expect(tonesOf('✌️')).toHaveLength(5);
    expect(tonesOf('👫').length).toBeGreaterThan(5);
  });
});

describe('the rows', () => {
  test('a group starts with its name, and each knows where it begins', () => {
    const { rows, starts } = emojiRows(8, []);
    expect(rows[0]).toEqual({ head: 'faces' });
    expect(rows[1].emojis).toHaveLength(8);
    expect(starts.map((s) => s.id)).toEqual(emojiGroups().map((g) => g.id));
    for (const s of starts) expect(rows[s.row]).toEqual({ head: s.id });
    expect(rows.flatMap((r) => r.emojis ?? []).length).toBe(emojiGroups().flatMap((g) => g.emojis).length);
  });

  test('the ones used last come first, when there are any', () => {
    const { rows, starts } = emojiRows(8, ['👋🏿', '😀']);
    expect(rows.slice(0, 2)).toEqual([{ head: 'recent' }, { emojis: ['👋🏿', '😀'] }]);
    expect(starts[0]).toEqual({ id: 'recent', row: 0 });
  });
});

describe('writing them', () => {
  test('one goes in where the cursor was, or in place of what was selected', () => {
    expect(insertAt('ola mundo', { start: 3, end: 3 }, '👋🏿')).toEqual({ text: 'ola👋🏿 mundo', cursor: 7 });
    expect(insertAt('ola mundo', { start: 4, end: 9 }, '😀')).toEqual({ text: 'ola 😀', cursor: 6 });
  });

  test('without a cursor, or with one from a longer text, it goes at the end', () => {
    expect(insertAt('ola', null, '😀')).toEqual({ text: 'ola😀', cursor: 5 });
    expect(insertAt('ola', { start: 9, end: 9 }, '😀')).toEqual({ text: 'ola😀', cursor: 5 });
  });

  test('taking one away takes all of it, however many pieces it is made of', () => {
    for (const one of ['😀', '👋🏿', '✌️', '👨‍👩‍👧‍👦', '🇦🇴', 'é', 'a'])
      expect(eraseAt(`x${one}`, null)).toEqual({ text: 'x', cursor: 1 });
    // An accent written as a letter and a mark over it.
    expect(eraseAt('xe\u0301', null)).toEqual({ text: 'x', cursor: 1 });
    // Not known here, and still two halves of one thing.
    expect(eraseAt('x\u{1D11E}', null)).toEqual({ text: 'x', cursor: 1 });
  });

  test('it takes what is before the cursor, or what is selected, and nothing from the beginning', () => {
    expect(eraseAt('a😀b', { start: 3, end: 3 })).toEqual({ text: 'ab', cursor: 1 });
    expect(eraseAt('a😀b', { start: 0, end: 3 })).toEqual({ text: 'b', cursor: 0 });
    expect(eraseAt('ab', { start: 0, end: 0 })).toEqual({ text: 'ab', cursor: 0 });
  });
});

describe('going through them', () => {
  const { rows, starts } = emojiRows(8, ['😀']);
  const tops = rowTops(rows, 30, 44);

  test('each row knows where it is, and the last number is how tall it all is', () => {
    expect(tops.slice(0, 5)).toEqual([0, 30, 74, 104, 148]);
    expect(tops).toHaveLength(rows.length + 1);
    expect(tops[rows.length] - tops[rows.length - 1]).toBe(44);
  });

  test('the group in view is the one at the top of the screen', () => {
    expect(groupAt(starts, tops, 0)).toBe('recent');
    expect(groupAt(starts, tops, 74)).toBe('faces');
    const food = starts.find((s) => s.id === 'food')!;
    expect(groupAt(starts, tops, tops[food.row] - 40)).toBe('nature');
    expect(groupAt(starts, tops, tops[food.row])).toBe('food');
    // Pulled past the top, as an iPhone lets it be.
    expect(groupAt(starts, tops, -50)).toBe('recent');
  });

  test('used again, one goes to the front and is there once; the oldest make room', () => {
    expect(withRecent(['a', 'b', 'c'], 'c')).toEqual(['c', 'a', 'b']);
    const many = Array.from({ length: 24 }, (_, i) => String(i));
    expect(withRecent(many, 'new')).toHaveLength(24);
    expect(withRecent(many, 'new')[0]).toBe('new');
  });
});

test('the last emojis used go with the account that is left', async () => {
  // Read, not run: signing out reaches every store there is.
  const reset = await Bun.file(`${import.meta.dir}/../data/reset.ts`).text();
  expect(reset.match(/\['emojis', forgetEmojis\]/)).not.toBeNull();
});

test('an emoji after picking someone to mention goes after the name, and not into it', () => {
  const at = { start: 4, query: 'an' };
  for (const [typed, then] of [['olá @an', 'olá @anasilva 😀'], ['olá @an tudo bem?', 'olá @anasilva 😀tudo bem?']]) {
    const cursor = afterMention(at, 'anasilva');
    expect(insertAt(insertMention(typed, at, 'anasilva'), { start: cursor, end: cursor }, '😀').text).toBe(then);
  }
});

test('whatever puts other words in the field says where the cursor is, so an emoji does not land in the old place', async () => {
  const src = await Bun.file('app/chat/[id].tsx').text();
  // Typing is the one that is told by the field itself.
  const bare = [...src.matchAll(/^.*setDraft\(.*$/gm)].map((m) => m[0].trim());
  expect(bare).toEqual(['setDraft(text);']);
  // The caret is where the field has it: put anywhere else, the first tap to move it is lost.
  expect(src).not.toContain('.setSelection(');
});
