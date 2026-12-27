import { expect, test } from 'bun:test';

import { readCode } from '@/data/creations/codes';
import { lasting, sinceOf, waitOf } from '@/data/creations/say';
import { dataAddress, pictureKind } from '@/data/picture-bytes';

const OURS = ['zwosocial.com'];

test('a code is read however it was written, and leads to a page that asks', () => {
  for (const typed of ['K7QD-93FM', ' k7qd 93fm ', 'k7qd93fm']) expect(readCode(typed, OURS)).toEqual({ route: '/developer/login/K7QD-93FM' });
  expect(readCode('https://zwosocial.com/z/login/K7QD-93FM', OURS)).toEqual({ route: '/developer/login/K7QD-93FM' });
  expect(readCode('https://zwosocial.com/z/dev/05f3b67c-774d-4c1c-a603-f4aa8bbb2287', OURS)).toEqual({ route: '/developer/preview/05f3b67c-774d-4c1c-a603-f4aa8bbb2287' });
});

test('a code of somebody else opens nothing', () => {
  expect(readCode('   ', OURS)).toEqual({ wrong: 'empty' });
  for (const other of ['https://evil.example/z/login/K7QD-93FM', 'https://zwosocial.com.evil.example/z/dev/05f3b67c-774d-4c1c-a603-f4aa8bbb2287', 'javascript:alert(1)', 'WIFI:S:casa;P:segredo;;', 'K7QD-93F', '1234567890128', 'x'.repeat(5000)]) {
    expect([other.slice(0, 40), readCode(other, OURS)]).toEqual([other.slice(0, 40), { wrong: 'other' }]);
  }
});

test('a picture is what its bytes say, whatever it is called', () => {
  const png = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1);
  expect(pictureKind(png)).toBe('image/png');
  expect(pictureKind(Uint8Array.of(0xff, 0xd8, 0xff, 0xe0))).toBe('image/jpeg');
  expect(pictureKind(new TextEncoder().encode('RIFF1234WEBPVP8 '))).toBe('image/webp');
  for (const other of ['<svg onload=alert(1)>', '<html>', 'GIF89a', '', 'RIFF1234WAVEfmt ']) expect(pictureKind(new TextEncoder().encode(other))).toBeNull();
  // Longer than a call takes arguments.
  const many = new Uint8Array(200_000).fill(65);
  expect(atob(dataAddress(many, 'image/png').split(',')[1]).length).toBe(200_000);
});

test('times are said as people say them', () => {
  const now = Date.UTC(2026, 11, 25, 12);
  expect([5, 90, 7200, 86_400, 3 * 86_400].map((s) => sinceOf(now - s * 1000, 'pt', now))).toEqual(['agora', 'há 1 min', 'há 2 h', 'há 1 dia', 'há 3 dias']);
  // A clock that is ahead says nothing of the future.
  expect(sinceOf(now + 60_000, 'en', now)).toBe('now');
  expect([40, 725, 12_000, -3].map(lasting)).toEqual(['40 s', '12 min', '3 h 20', '0 s']);
  expect([640, 1440].map((ms) => waitOf(ms, 'pt'))).toEqual(['640 ms', '1,4 s']);
});
