import { expect, test } from 'bun:test';

import { profileShareUrl, shareSpec, SHARE_TARGETS } from '@/data/profile-share';
import { parseOfficialLink } from '@/data/link-policy';

const URL_ = 'https://zwo.example/u/ana';

test('profile URL is the public /u/<username> link, with no query or personal data', () => {
  expect(profileShareUrl('@ana', 'zwo.example')).toBe(URL_);
  expect(profileShareUrl(' ana ', 'zwo.example')).toBe(URL_);
  expect(profileShareUrl('', 'zwo.example')).toBeNull();
  expect(new URL(URL_).search).toBe('');
});

test('shared link is recognised as a profile link by the app itself', () => {
  expect(parseOfficialLink(URL_, ['zwo.example'])).toEqual({ type: 'profile', id: 'ana' });
  expect(parseOfficialLink('zwosocial://u/ana')).toEqual({ type: 'profile', id: 'ana' });
});

test('without a link host the link falls back to the app scheme', () => {
  expect(profileShareUrl('ana', undefined)).toBe('zwosocial://u/ana');
});

test('every target has a spec; chat and web targets open a composer with the link only', () => {
  for (const target of SHARE_TARGETS) expect(shareSpec(target, URL_, `Find me: ${URL_}`).mode).toBeTruthy();
  const wa = shareSpec('whatsapp', URL_, `Find me: ${URL_}`);
  expect(wa.openUrl).toBe(`https://wa.me/?text=${encodeURIComponent(`Find me: ${URL_}`)}`);
  expect(shareSpec('messenger', URL_, '').openUrl).toBe(`fb-messenger://share?link=${encodeURIComponent(URL_)}`);
  expect(shareSpec('facebook', URL_, '').openUrl).toBe(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(URL_)}`);
});

test('Instagram and TikTok get the card image at story width', () => {
  for (const target of ['instagram', 'tiktok'] as const) {
    const spec = shareSpec(target, URL_, '');
    expect(spec.mode).toBe('image');
    expect(spec.image).toEqual({ width: 1080, height: 1316 });
    expect(spec.openUrl).toBeNull();
  }
});

test('copy sends no image and the system sheet keeps the card', () => {
  expect(shareSpec('copy', URL_, '').image).toBeNull();
  expect(shareSpec('more', URL_, '').image).not.toBeNull();
});

test('no spec puts a name, bio or token in a URL', () => {
  for (const target of SHARE_TARGETS) {
    const open = shareSpec(target, URL_, `Find me: ${URL_}`).openUrl;
    if (open) expect(decodeURIComponent(open)).not.toMatch(/token|bio|name=/i);
  }
});

test('share sheet is wired to the per-platform specs and the public URL', async () => {
  const src = await Bun.file(new URL('../components/profile/profile-share-sheet.tsx', import.meta.url)).text();
  expect(src).toContain('shareSpec(target');
  expect(src).toContain('SHARE_TARGETS');
  const screen = await Bun.file(new URL('../app/profile.tsx', import.meta.url)).text();
  expect(screen).toContain('profileShareUrl(profile.username)');
});
