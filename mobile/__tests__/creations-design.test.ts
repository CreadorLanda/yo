import { describe, expect, mock, test } from 'bun:test';

// constants/theme.ts asks which platform it is on, for the fonts.
mock.module('react-native', () => ({ Platform: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios ?? o.default } }));

const { drawnFrom, readDesign } = await import('../data/creations/design');
const { THEME_PACKS } = await import('../data/theme-packs');
const { createThemeDesign } = await import('../data/theme-sdk');
const { hydrateThemeState } = await import('../data/theme-persistence');
const { DEFAULT_LAYOUT, defaultChatChrome } = await import('../data/theme-model');
const { EMPTY_ICONS } = await import('../data/theme-icons');

const of = { id: 'ao.exemplo.pano', name: 'Pano', by: 'Exemplo', about: 'O pano dela' };
const source = THEME_PACKS.find((p) => p.id === 'coral-dawn') ?? THEME_PACKS[3];
type Doc = { format: string; version: number; theme: Record<string, unknown> };
const doc = (change: (d: Doc) => void = () => {}): string => {
  const d = JSON.parse(JSON.stringify(createThemeDesign(source))) as Doc;
  change(d);
  return JSON.stringify(d);
};

test('is called what the seal says, and is by whoever sealed it', () => {
  const read = readDesign(doc((d) => Object.assign(d.theme, { name: 'ZwoSocial Violet', author: 'ZwoSocial', isOfficial: true, isOwned: true, downloads: 9e9, price: 5, gallery: {} })), of);
  expect(read?.pack).toMatchObject({ id: of.id, name: 'Pano', author: 'Exemplo', description: 'O pano dela', downloads: 0, price: 0 });
  for (const claim of ['isOfficial', 'isOwned', 'isPublished', 'gallery', 'forkedFrom']) expect(read?.pack).not.toHaveProperty(claim);
  expect(read?.pack.tokens.light?.primary).toBe(source.tokens.light?.primary as string);
});

describe('its pictures', () => {
  const chrome = (d: Doc) => (d.theme.chat ??= {}) as Record<string, Record<string, unknown>>;
  test('are files of its own package, and are drawn from there', () => {
    const read = readDesign(doc((d) => {
      const chat = chrome(d);
      chat.light = { ...chat.light, wallpaperImage: 'resources/dia.webp' };
      chat.dark = { ...chat.dark, wallpaperImage: 'resources/noite.webp' };
      d.theme.icons = { send: 'resources/send.png' };
    }), of)!;
    expect(read.pictures).toEqual({ light: 'resources/dia.webp', dark: 'resources/noite.webp', send: 'resources/send.png' });
    const drawn = drawnFrom(read, (path) => `https://api.example/m/x/${path}`);
    expect(drawn.chat?.light?.wallpaperImage).toBe('https://api.example/m/x/resources/dia.webp');
    expect(drawn.icons).toEqual({ send: 'https://api.example/m/x/resources/send.png' });
  });
  test('and are never one of the phone, or of somebody else', () => {
    for (const at of ['file:///data/data/app.yo.messenger/databases/x', 'content://media/1', 'https://tracker.example/p.png', '../../secrets.png', '/etc/passwd']) {
      const read = readDesign(doc((d) => {
        const chat = chrome(d);
        chat.light = { ...chat.light, wallpaperImage: at };
        d.theme.icons = { send: at, nothing: 'a.png' };
      }), of)!;
      expect(read.pictures).toEqual({});
      expect(JSON.stringify(read.pack)).not.toContain(at);
    }
  });
  test('nor in its style sheet', () => {
    const read = readDesign(doc((d) => void (d.theme.customCss = ':root{ --primary: #112233; --chat-wallpaper-image: file:///private/x.png; }')), of);
    expect(JSON.stringify(read?.pack ?? {})).not.toContain('file:');
  });
});

test('what is not a design, or is too long to be one, is none', () => {
  expect(readDesign('{', of)).toBeNull();
  expect(readDesign('null', of)).toBeNull();
  expect(readDesign(doc((d) => void (d.version = 2)), of)).toBeNull();
  expect(readDesign(doc((d) => void (d.theme = [] as never)), of)).toBeNull();
  expect(readDesign(doc((d) => void ((d.theme.tokens as { light: object }).light = { primary: 'url(x)' })), of)).toBeNull();
  expect(readDesign(doc((d) => void (d.theme.description = 'x'.repeat(500_000))), of)).toBeNull();
});

test('a word that the app has no drawing for is left out', () => {
  const read = readDesign(doc((d) => void (d.theme.layout = { ...(d.theme.layout as object), systemMsgStyle: 'hologram', unreadBadgeStyle: 'count' })), of);
  expect(read?.pack.layout?.systemMsgStyle).toBeUndefined();
  expect(read?.pack.layout?.unreadBadgeStyle).toBe('count');
});

describe('after the app closes', () => {
  const defaults = { layout: DEFAULT_LAYOUT, chrome: { light: defaultChatChrome('light', '#5B3DF5'), dark: defaultChatChrome('dark', '#9680FF') }, icons: EMPTY_ICONS, bundledIds: ['official-liquid'] };
  const gallery = { build: 'b1', hash: 'a'.repeat(64), url: 'https://api.example/m/x/', pictures: { light: 'resources/dia.webp' } };
  const back = (json: object, prefs: Record<string, string> = {}) => hydrateThemeState({ prefs, packs: [{ id: of.id, json: JSON.stringify(json) }] }, defaults);
  test('a theme of the gallery is there, in force, and still not the person’s own', () => {
    const { pack } = readDesign(doc(), of)!;
    const state = back({ ...pack, gallery }, { active_theme_id: JSON.stringify(of.id), installed_ids: JSON.stringify([of.id]), previous_theme_id: '"official-liquid"' });
    expect(state.ownedPacks).toEqual([]);
    expect(state.galleryPacks[0]).toMatchObject({ id: of.id, gallery });
    expect(state.galleryPacks[0].isOwned).toBeUndefined();
    expect(state.activeThemeId).toBe(of.id);
    expect(state.previousThemeId).toBe('official-liquid');
  });
  test('one the person made is theirs, as before', () => {
    const { pack } = readDesign(doc(), of)!;
    const state = back({ ...pack, id: 'theme_1' }, { previous_theme_id: '"gone"' });
    expect(state.ownedPacks[0]).toMatchObject({ id: 'theme_1', isOwned: true });
    expect(state.galleryPacks).toEqual([]);
    expect(state.previousThemeId).toBeNull();
  });
});
