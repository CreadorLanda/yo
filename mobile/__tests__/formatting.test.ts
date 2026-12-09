import { expect, test } from 'bun:test';
import { parseBlocks, parseInline, stripFormatting, wrapSelection } from '../data/formatting';

test('inline markers: bold italic strike inline-code monospace', () => {
  expect(parseInline('*b*')).toEqual([{ t: 'bold', kids: [{ t: 'text', v: 'b' }] }]);
  expect(parseInline('_i_')).toEqual([{ t: 'italic', kids: [{ t: 'text', v: 'i' }] }]);
  expect(parseInline('~s~')).toEqual([{ t: 'strike', kids: [{ t: 'text', v: 's' }] }]);
  expect(parseInline('`c`')).toEqual([{ t: 'code', v: 'c' }]);
  expect(parseInline('```m```')).toEqual([{ t: 'monospace', v: 'm' }]);
});

test('nested formatting inside bold/italic', () => {
  expect(parseInline('*a _b_*')[0]).toEqual({
    t: 'bold',
    kids: [{ t: 'text', v: 'a ' }, { t: 'italic', kids: [{ t: 'text', v: 'b' }] }],
  });
});

test('word boundaries like WhatsApp: 2*3*4 stays as typed', () => {
  expect(parseInline('2*3*4')).toEqual([{ t: 'text', v: '2*3*4' }]);
  expect(stripFormatting('2*3*4')).toBe('2*3*4');
});

test('markers only apply at word boundaries', () => {
  expect(parseInline('a*b*c')).toEqual([{ t: 'text', v: 'a*b*c' }]); // inside a word
  expect(parseInline('* b*')).toEqual([{ t: 'text', v: '* b*' }]); // space after opening
  expect(parseInline('*b *')).toEqual([{ t: 'text', v: '*b *' }]); // space before closing
  expect(parseInline('*b*c')).toEqual([{ t: 'text', v: '*b*c' }]); // closing followed by word
  expect(parseInline('x *b*')[0].t).toBe('text'); // `x ` then bold
  expect(parseInline('x *b*').some((k) => k.t === 'bold')).toBe(true);
});

test('unterminated markers stay literal', () => {
  expect(stripFormatting('*bold')).toBe('*bold');
  expect(stripFormatting('`code')).toBe('`code');
  expect(stripFormatting('_a_ ~b~ `c` ```d``` *e*')).toBe('a b c d e');
});

test('blocks: quote, bullets (- and *), numbered lists', () => {
  const blocks = parseBlocks('> q1\n> q2\n- a\n* b\n1. c\n2. d\npara');
  expect(blocks[0]).toEqual({ t: 'quote', kids: [{ t: 'text', v: 'q1\nq2' }] });
  expect(blocks[1]).toEqual({ t: 'ul', items: [[{ t: 'text', v: 'a' }], [{ t: 'text', v: 'b' }]] });
  expect(blocks[2]).toEqual({ t: 'ol', items: [[{ t: 'text', v: 'c' }], [{ t: 'text', v: 'd' }]], start: 1 });
  expect(blocks[3]).toEqual({ t: 'para', kids: [{ t: 'text', v: 'para' }] });
});

test('numbered list keeps start number', () => {
  const blocks = parseBlocks('3. a\n4. b');
  expect(blocks[0]).toMatchObject({ t: 'ol', start: 3 });
});

test('stripFormatting removes markers incl. list/quote markers; previews safe', () => {
  expect(stripFormatting('*Hello* _world_ ~x~ `code` ```m```')).toBe('Hello world x code m');
  expect(stripFormatting('- a\n- b')).toBe('• a\n• b');
  expect(stripFormatting('1. a\n2. b')).toBe('1. a\n2. b');
  expect(stripFormatting('> quote')).toBe('quote');
  expect(stripFormatting('plain 2*3*4')).toBe('plain 2*3*4');
});

test('wrapSelection wraps selection in marker; empty inserts pair', () => {
  const a = wrapSelection('hello world', 0, 5, '*');
  expect(a.text).toBe('*hello* world');
  expect(a).toMatchObject({ selectionStart: 1, selectionEnd: 6 });
  const b = wrapSelection('hello', 5, 5, '_');
  expect(b.text).toBe('hello__');
  expect(b).toMatchObject({ selectionStart: 6, selectionEnd: 6 });
  const c = wrapSelection('hello', 0, 5, '```');
  expect(c.text).toBe('```hello```');
});
