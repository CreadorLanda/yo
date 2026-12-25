import { expect, test } from 'bun:test';

import { gifRows } from '@/data/gif/rows';
import { isGifLink, sanitizeGif } from '@/data/gif/link';
import { findUrl, readPage } from '@/data/gif/klipy';
import { decodeTextBody, encodeTextBody, textOfBody } from '@/data/link-preview';

const url = 'https://static.klipy.com/ii/abc/12/34/party.webp';

// ── a GIF by its link ───────────────────────────────────────────────────────

test('only the files of the provider are ever loaded by themselves', () => {
  for (const good of [url, 'https://static1.klipy.com/a.gif', 'https://static2.klipy.com/a/b.gif?x=1&y=2']) expect(isGifLink(good)).toBe(true);
  for (const bad of [
    'http://static.klipy.com/a.gif',
    'https://klipy.com/a.gif',
    'https://api.klipy.com/a.gif',
    'https://static.klipy.com.evil.example/a.gif',
    'https://evil.example/static.klipy.com/a.gif',
    'https://static.klipy.com@evil.example/a.gif',
    'https://static.klipy.com:8443/a.gif',
    'https://static.klipy.com\\@evil.example/a.gif',
    'https://static.klipy.com/a.gif\nhttps://evil.example',
    'https://evil.example#https://static.klipy.com/a.gif',
    ` ${url}`,
    'file:///static.klipy.com/a.gif',
    '',
  ]) expect([bad, isGifLink(bad)]).toEqual([bad, false]);
  expect(isGifLink(`https://static.klipy.com/${'a'.repeat(3000)}`)).toBe(false);
});

test('what another phone says of a GIF is checked', () => {
  expect(sanitizeGif({ url, w: 320.4, h: 240 })).toEqual({ url, w: 320, h: 240 });
  expect(sanitizeGif({ url })).toEqual({ url });
  expect(sanitizeGif({ url, w: -1, h: 240 })).toEqual({ url });
  expect(sanitizeGif({ url, w: '320', h: 1e9 })).toEqual({ url });
  for (const bad of [null, 'x', {}, { url: 7 }, { url: 'https://evil.example/a.gif', w: 1, h: 1 }]) expect(sanitizeGif(bad)).toBeNull();
});

test('a GIF travels as a link in a text: older apps show it, this one knows what it is', () => {
  const body = encodeTextBody('', null, null, [4, 5], { url, w: 320, h: 240 });
  // What an app from before this reads.
  expect((JSON.parse(body) as { zl1: { text: string } }).zl1.text).toBe(url);
  expect(decodeTextBody(body)).toEqual({ text: '', replies: [4, 5], gif: { url, w: 320, h: 240 } });
  expect(textOfBody(body)).toBe('GIF');
});

test('a GIF from anywhere else is only the words of the message', () => {
  const evil = 'https://evil.example/a.gif';
  expect(decodeTextBody(JSON.stringify({ zl1: { text: evil, gif: { url: evil, w: 1, h: 1 } } }))).toEqual({ text: evil });
  // The words and the picture have to be the same thing.
  expect(decodeTextBody(JSON.stringify({ zl1: { text: 'olá', gif: { url } } }))).toEqual({ text: 'olá' });
  expect(encodeTextBody('', null, null, undefined, { url: evil })).toBe('');
  expect(decodeTextBody(url)).toEqual({ text: url });
});

// ── searching ───────────────────────────────────────────────────────────────

test('a search asks the provider for what was written, and says nothing of who asks', () => {
  const at = new URL(findUrl('k/ey', { q: ' olá & adeus ', page: 2, lang: 'pt' }));
  expect(at.origin + at.pathname).toBe('https://api.klipy.com/api/v1/k%2Fey/gifs/search');
  expect(Object.fromEntries(at.searchParams)).toEqual({ q: 'olá & adeus', page: '2', per_page: '24', locale: 'pt', content_filter: 'high', format_filter: 'webp,gif' });
  const trending = new URL(findUrl('key', { q: '  ', page: 1, lang: 'en' }));
  expect(trending.pathname).toBe('/api/v1/key/gifs/trending');
  expect(trending.searchParams.has('q')).toBe(false);
  expect(trending.searchParams.get('locale')).toBe('us');
});

const pic = (name: string, width: number, height: number, size = 1000) => ({ url: `https://static.klipy.com/${name}`, width, height, size });
const hit = (slug: string, file: object) => ({ id: 1, slug, title: `t ${slug}`, type: 'gif', file });

test('the answer keeps its order, a small one to choose by and a larger one to send', () => {
  const page = readPage({
    result: true,
    data: {
      data: [
        hit('a', { hd: { webp: pic('a-hd.webp', 960, 720, 9e6) }, md: { webp: pic('a-md.webp', 480, 360), gif: pic('a-md.gif', 480, 360) }, sm: { webp: pic('a-sm.webp', 200, 150) }, xs: { webp: pic('a-xs.webp', 90, 68) } }),
        // Too heavy to send at that size.
        hit('b', { md: { webp: pic('b-md.webp', 480, 480, 8e6) }, sm: { gif: pic('b-sm.gif', 200, 200) } }),
        hit('only-large', { hd: { gif: pic('c-hd.gif', 960, 720, 9e6) } }),
      ],
      current_page: 1, per_page: 24, has_next: true,
    },
  });
  expect(page.more).toBe(true);
  expect(page.gifs).toEqual([
    { id: 'a', title: 't a', w: 200, h: 150, small: 'https://static.klipy.com/a-sm.webp', send: { url: 'https://static.klipy.com/a-md.webp', w: 480, h: 360 } },
    { id: 'b', title: 't b', w: 200, h: 200, small: 'https://static.klipy.com/b-sm.gif', send: { url: 'https://static.klipy.com/b-sm.gif', w: 200, h: 200 } },
    { id: 'only-large', title: 't only-large', w: 960, h: 720, small: 'https://static.klipy.com/c-hd.gif', send: { url: 'https://static.klipy.com/c-hd.gif', w: 960, h: 720 } },
  ]);
});

test('what cannot be shown is left out, and an answer that is not one is an error', () => {
  const page = readPage({
    result: true,
    data: { data: [null, { type: 'ad', content: '<b>', width: 1, height: 1 }, hit('x', { sm: { gif: { ...pic('x', 1, 1), url: 'https://evil.example/x.gif' } } }), hit('y', {}), hit('z', { sm: { gif: pic('z', 0, 10) } })] },
  });
  expect(page).toEqual({ gifs: [], more: false });
  for (const bad of [null, {}, { result: false, data: { data: [] } }, { result: true, data: {} }, 'oops']) expect(() => readPage(bad)).toThrow();
});

// ── the wall ────────────────────────────────────────────────────────────────

const g = (id: number, w: number, h: number) => ({ id: String(id), w, h });

test('each row is filled from side to side, in order, and nothing is cut', () => {
  const list = [g(1, 200, 100), g(2, 100, 100), g(3, 100, 200), g(4, 300, 100), g(5, 100, 100)];
  const rows = gifRows(list, 360, 110, 6);
  expect(rows.flatMap((r) => r.items.map((i) => i.gif.id))).toEqual(['1', '2', '3', '4', '5']);
  for (const row of rows.slice(0, -1)) {
    const across = row.items.reduce((sum, i) => sum + i.width, 0) + 6 * (row.items.length - 1);
    expect(Math.abs(across - 360)).toBeLessThan(0.01);
  }
  for (const row of rows) for (const { gif, width } of row.items) expect(width / row.height).toBeCloseTo(Math.min(3, Math.max(0.5, gif.w / gif.h)), 5);
});

test('the last row does not grow to fill, and one very wide or very tall does not take the page', () => {
  const [last] = gifRows([g(1, 100, 100)], 360, 110, 6);
  expect(last.height).toBe(110);
  const [wide] = gifRows([g(1, 5000, 10), g(2, 100, 100)], 360, 110, 6);
  expect(wide.height).toBeGreaterThan(80);
  const [tall] = gifRows([g(1, 10, 5000)], 360, 110, 6);
  expect(tall.items[0].width).toBe(55);
});

test('more of them do not move those already seen', () => {
  const list = Array.from({ length: 30 }, (_, i) => g(i, 100 + ((i * 37) % 200), 100));
  const before = gifRows(list.slice(0, 20), 360, 110, 6);
  const after = gifRows(list, 360, 110, 6);
  expect(after.slice(0, before.length - 1)).toEqual(before.slice(0, -1));
});
