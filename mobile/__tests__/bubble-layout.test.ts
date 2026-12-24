import { describe, expect, test } from 'bun:test';

import { groupThread, mediaBox, metaWidth, soloEmoji, soloEmojiSize, timeFitsInline, timeSpacer } from '@/data/bubble-layout';
import type { Message } from '@/data/mock';

const msg = (id: string, over: Partial<Message> = {}): Message => ({
  id,
  text: 'olá',
  fromMe: false,
  timestamp: '10:00',
  senderName: 'Ana',
  ...over,
});
const when = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const shape = (list: Message[]) => groupThread(list).map((m) => (m.isFirstInGroup ? '[' : '-') + (m.isLastInGroup ? ']' : '-')).join(' ');

describe('groups', () => {
  test('the same person in a row is one group', () => {
    expect(shape([msg('1'), msg('2'), msg('3', { fromMe: true })])).toBe('[- -] []');
  });

  test('two people with the same name are two groups, and a message on its way is still mine', () => {
    expect(shape([msg('1', { senderId: 'a' }), msg('2', { senderId: 'b' })])).toBe('[] []');
    expect(shape([msg('1', { fromMe: true, senderName: 'Eu' }), msg('tmp', { fromMe: true, senderName: undefined })])).toBe('[- -]');
  });

  test('a long pause or a new day splits it', () => {
    expect(shape([msg('1', { sentAt: when(1, 10) }), msg('2', { sentAt: when(1, 10, 5) }), msg('3', { sentAt: when(1, 11) })])).toBe('[- -] []');
    expect(shape([msg('1', { sentAt: when(1, 23, 58) }), msg('2', { sentAt: when(2, 0, 2) })])).toBe('[] []');
  });

  test('a call or a notice in the middle splits it', () => {
    expect(shape([msg('1'), msg('2', { system: true }), msg('3')])).toBe('[] [] []');
    expect(shape([msg('1'), msg('2', { call: { callId: 'c', mode: 'voice' } }), msg('3')])).toBe('[] [] []');
  });
});

describe('days', () => {
  test('only the first message of each day carries the date', () => {
    const list = groupThread([
      msg('1', { sentAt: when(1, 9) }),
      msg('2', { sentAt: when(1, 22) }),
      msg('3', { sentAt: when(3, 8) }),
    ]);
    expect(list.map((m) => !!m.dayStart)).toEqual([true, false, true]);
  });

  test('a message with no date never starts one', () => {
    expect(groupThread([msg('1'), msg('2', { sentAt: 'nonsense' })]).some((m) => m.dayStart)).toBe(false);
  });
});

describe('the time after the last word', () => {
  test('goes under anything that is not plain left-to-right text', () => {
    expect(timeFitsInline(msg('1'))).toBe(true);
    expect(timeFitsInline(msg('1', { text: '' }))).toBe(false);
    expect(timeFitsInline(msg('1', { text: 'مرحبا' }))).toBe(false);
    expect(timeFitsInline(msg('1', { text: 'vê:\n```a = 1```' }))).toBe(false);
    expect(timeFitsInline(msg('1', { linkPreview: { url: 'https://a.co', title: 'a', site: 'a.co' } }))).toBe(false);
  });

  test('the gap grows with what is beside the time', () => {
    const plain = metaWidth({ time: '22:39' }, 11);
    const mine = metaWidth({ time: '22:39', tick: true }, 11);
    const edited = metaWidth({ time: '22:39', tick: true, edited: 'editada', starred: true, ttl: '3h' }, 11);
    expect(plain).toBeGreaterThan(30);
    expect(mine).toBeGreaterThan(plain);
    expect(edited).toBeGreaterThan(mine + 60);
  });

  test('the gap is one piece, and does not end in a space a line could drop', () => {
    const s = timeSpacer(50, 11);
    expect(s.startsWith(' ')).toBe(true);
    expect(s.slice(1)).not.toContain(' ');
    expect(/\s$/.test(s)).toBe(false);
    // At least the width asked for, in the narrowest system face.
    expect((s.length - 2) * 11 * 0.247).toBeGreaterThanOrEqual(58);
  });
});

describe('only emoji', () => {
  test('one to three, whole ones', () => {
    expect(soloEmoji('👍')).toBe(1);
    expect(soloEmoji(' ❤️ ')).toBe(1);
    expect(soloEmoji('👩‍👩‍👧‍👦')).toBe(1);
    expect(soloEmoji('👍🏽🔥')).toBe(2);
    expect(soloEmoji('🇦🇴 🇵🇹 🎉')).toBe(3);
  });

  test('not words, digits or a row of them', () => {
    for (const s of ['', 'ok 👍', '1', '12', '#', '👍👍👍👍', '...']) expect(soloEmoji(s)).toBe(0);
  });

  test('fewer are bigger', () => {
    expect(soloEmojiSize(1)).toBeGreaterThan(soloEmojiSize(2));
    expect(soloEmojiSize(2)).toBeGreaterThan(soloEmojiSize(3));
    expect(soloEmojiSize(1, 1.5)).toBe(78);
  });
});

describe('photos', () => {
  test('keep their shape within limits', () => {
    expect(mediaBox(1600, 1200)).toEqual({ width: 264, height: 198 });
    const tall = mediaBox(1080, 2400);
    expect(tall.height).toBe(340);
    expect(tall.width).toBeGreaterThanOrEqual(190);
    expect(mediaBox(4000, 400).height).toBe(132);
  });

  test('fit a narrow screen', () => {
    expect(mediaBox(1600, 1200, 200)).toEqual({ width: 200, height: 150 });
    expect(mediaBox(1080, 2400, 180).width).toBe(180);
  });

  test('one with no size stays square', () => {
    expect(mediaBox()).toEqual({ width: 264, height: 264 });
    expect(mediaBox(0, 10)).toEqual({ width: 264, height: 264 });
  });
});
