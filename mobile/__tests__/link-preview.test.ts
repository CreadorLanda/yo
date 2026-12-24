import { expect, test } from 'bun:test';

import {
  decodeTextBody,
  encodeTextBody,
  firstLink,
  MAX_IMAGE_CHARS,
  parsePageMeta,
  sanitizePreview,
  textOfBody,
} from '@/data/link-preview';

const preview = {
  url: 'https://example.com/a',
  title: 'Example',
  site: 'Example Site',
  description: 'A page',
  image: 'data:image/jpeg;base64,AAAA',
};

test('a body without a preview is the text itself', () => {
  expect(encodeTextBody('hello https://example.com')).toBe('hello https://example.com');
  expect(decodeTextBody('hello')).toEqual({ text: 'hello' });
  expect(decodeTextBody('{"not":"ours"}')).toEqual({ text: '{"not":"ours"}' });
});

test('a preview round-trips through the body', () => {
  const body = encodeTextBody('see https://example.com/a', preview);
  expect(body.startsWith('{"zl1"')).toBe(true);
  expect(decodeTextBody(body)).toEqual({ text: 'see https://example.com/a', preview });
  expect(textOfBody(body)).toBe('see https://example.com/a');
});

test('a preview from another device is checked before it is shown', () => {
  expect(sanitizePreview({ ...preview, url: 'javascript:alert(1)' })).toBeNull();
  expect(sanitizePreview({ ...preview, title: '   ' })).toBeNull();
  expect(sanitizePreview({ ...preview, image: 'https://tracker.example/pixel.png' })?.image).toBeUndefined();
  const big = `data:image/jpeg;base64,${'A'.repeat(MAX_IMAGE_CHARS)}`;
  expect(sanitizePreview({ ...preview, image: big })?.image).toBeUndefined();
  expect(sanitizePreview({ url: 'https://www.example.org/x', title: 'T' })?.site).toBe('example.org');
  expect(sanitizePreview({ ...preview, title: 'x'.repeat(500) })!.title.length).toBe(200);
  // A broken preview leaves the text readable.
  expect(decodeTextBody('{"zl1":{"text":"hi","preview":{"url":"file:///x","title":"t"}}}')).toEqual({ text: 'hi' });
});

test('the first web link in a draft, without trailing punctuation', () => {
  expect(firstLink('look at https://example.com/a?b=1.')).toBe('https://example.com/a?b=1');
  expect(firstLink('(www.example.org)')).toBe('https://www.example.org/');
  expect(firstLink('no links here')).toBeNull();
  expect(firstLink('javascript:alert(1)')).toBeNull();
});

test('page metadata prefers Open Graph and resolves relative images', () => {
  const html = `<!doctype html><html><head>
    <title>Plain title</title>
    <meta property="og:title" content="OG &amp; title">
    <meta name="description" content='Plain description'>
    <meta property="og:site_name" content="Site">
    <meta content="/img/card.jpg" property="og:image">
  </head><body><meta property="og:title" content="ignored"></body></html>`;
  expect(parsePageMeta(html, 'https://example.com/post/1')).toEqual({
    title: 'OG & title',
    description: 'Plain description',
    site: 'Site',
    imageUrl: 'https://example.com/img/card.jpg',
  });
  expect(parsePageMeta('<head><title>Only &#233;</title></head>', 'https://x.test')).toEqual({ title: 'Only é' });
  expect(parsePageMeta('<head></head><body>no title</body>', 'https://x.test')).toBeNull();
  expect(
    parsePageMeta('<head><title>t</title><meta property="og:image" content="javascript:x"></head>', 'https://x.test'),
  ).toEqual({ title: 't' });
});

const STORY = '0b5f3c2e-8a1d-4f6b-9c3e-2d7a1b4c5e6f';
const MEDIA = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';

test('a story reply round-trips with the text', () => {
  const body = encodeTextBody('lindo!', null, { id: STORY, kind: 'image', media: MEDIA });
  expect(decodeTextBody(body)).toEqual({ text: 'lindo!', story: { id: STORY, kind: 'image', media: MEDIA } });
});

test('a story reply and a link card travel together', () => {
  const preview = { url: 'https://example.com/a', title: 'A', site: 'example.com' };
  const body = encodeTextBody('see https://example.com/a', preview, { id: STORY, kind: 'video' });
  expect(decodeTextBody(body)).toEqual({ text: 'see https://example.com/a', preview, story: { id: STORY, kind: 'video' } });
});

test('a malformed story reference is dropped, the text kept', () => {
  expect(encodeTextBody('oi', null, { id: 'nope', kind: 'image' })).toBe('oi');
  const raw = JSON.stringify({ zl1: { text: 'oi', story: { id: STORY, kind: 'poll', media: '../etc' } } });
  expect(decodeTextBody(raw)).toEqual({ text: 'oi', story: { id: STORY, kind: 'other' } });
  expect(decodeTextBody(JSON.stringify({ zl1: { text: 'oi', story: { id: 42 } } }))).toEqual({ text: 'oi' });
});

test('the other messages a reply answers travel with the text (#377)', () => {
  const body = encodeTextBody('sim às duas', null, null, [11, 12]);
  expect(decodeTextBody(body)).toEqual({ text: 'sim às duas', replies: [11, 12] });
  expect(textOfBody(body)).toBe('sim às duas');
  // One quote needs nothing new: the body is still the bare text.
  expect(encodeTextBody('olá', null, null, [])).toBe('olá');
});

test('malformed reply ids are dropped, and a reply never carries more than ten quotes', () => {
  const raw = JSON.stringify({ zl1: { text: 'oi', replies: [11, 11, -1, 1.5, '12', null, 13] } });
  expect(decodeTextBody(raw)).toEqual({ text: 'oi', replies: [11, 13] });
  expect(decodeTextBody(JSON.stringify({ zl1: { text: 'oi', replies: 'x' } }))).toEqual({ text: 'oi' });
  const many = Array.from({ length: 40 }, (_, i) => i + 1);
  expect(decodeTextBody(encodeTextBody('oi', null, null, many)).replies).toHaveLength(9);
});
