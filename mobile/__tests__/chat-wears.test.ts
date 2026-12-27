import { describe, expect, mock, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import type { ThemeLayout, ThemePack } from '@/data/theme-model';

mock.module('react-native', () => ({ Platform: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios } }));
const { answeringOf, barOf, glassTint, sendOf, unreadOf } = await import('@/data/chat-wears');
const { bubbleInk } = await import('@/data/bubble-ink');
const { contrast, over } = await import('@/data/color-math');
const { parseThemeCss } = await import('@/data/theme-css');
const { DEFAULT_LAYOUT, THEME_LAYOUT_RANGES, withAlpha } = await import('@/data/theme-model');
const { chatFromTokens, mergeTokens, THEME_PACKS } = await import('@/data/theme-packs');
const { parseThemeDesign } = await import('@/data/theme-sdk');

const worn = (pack: ThemePack, scheme: 'light' | 'dark') => {
  const colors = mergeTokens(scheme, pack.tokens[scheme]);
  const layout: ThemeLayout = { ...DEFAULT_LAYOUT, ...pack.layout };
  return { colors, layout, chat: { ...chatFromTokens(colors, scheme), ...pack.chat?.[scheme] } };
};
const schemes = ['light', 'dark'] as const;

describe('a theme that says nothing of a chat', () => {
  test('leaves it as it has always been', () => {
    for (const scheme of schemes) {
      const colors = mergeTokens(scheme, { primary: '#7A3BD0' });
      const chat = chatFromTokens(colors, scheme);
      expect(barOf(chat, colors, DEFAULT_LAYOUT)).toMatchObject({ ground: colors.surface, ink: colors.text, soft: colors.textSecondary, danger: colors.danger, line: colors.divider, light: scheme === 'dark' });
      expect(sendOf(chat, colors, DEFAULT_LAYOUT)).toEqual({ ground: over(colors.primary, colors.surface), ink: colors.onPrimary, width: 44 });
      expect(unreadOf(chat, colors)).toEqual({ ground: over(colors.primary, colors.surface), ink: colors.onPrimary });
      for (const mine of [true, false]) expect(bubbleInk(colors, chat, mine).link).toBe(bubbleInk(colors, chat, mine).text);
    }
  });
});

describe('what a theme chooses', () => {
  const colors = mergeTokens('light', {});
  test('is what is seen', () => {
    const chat = { headerBg: '#1B72C4', headerFg: '#FFFFFF', sendBtnBg: '#FFD400', inputBg: '#FFFFFF', unreadBadge: '#FFD400' };
    expect(barOf(chat, colors, DEFAULT_LAYOUT)).toMatchObject({ ground: '#1b72c4', ink: '#FFFFFF', light: true });
    expect(barOf(chat, colors, { showHeaderBorder: false }).line).toBe('transparent');
    expect(sendOf(chat, colors, { sendButtonStyle: 'circle' }).ground).toBe('#ffd400');
    expect(sendOf(chat, colors, { sendButtonStyle: 'pill' }).width).toBeGreaterThan(44);
    expect(sendOf(chat, colors, { sendButtonStyle: 'icon' }).ground).toBeNull();
    expect(unreadOf(chat, colors).ground).toBe('#ffd400');
  });
  test('can be read, whatever it is', () => {
    const paints = ['#000000', '#FFFFFF', '#777777', '#FFD400', '#1B72C4', 'rgba(255,0,0,0.4)', '#0E7F5E'];
    for (const scheme of schemes)
      for (const a of paints)
        for (const b of paints) {
          const c = mergeTokens(scheme, { primary: b });
          const chat = { headerBg: a, headerFg: b, sendBtnBg: a, inputBg: b, unreadBadge: a, replyBarBg: a, replyBarAccent: b };
          const bar = barOf(chat, c, DEFAULT_LAYOUT);
          for (const ink of [bar.ink, bar.soft]) expect(contrast(ink, bar.ground)).toBeGreaterThanOrEqual(4.4);
          const send = sendOf(chat, c, { sendButtonStyle: 'icon' });
          expect(contrast(send.ink, over(b, c.surface))).toBeGreaterThanOrEqual(2.9);
          const talk = { ...chatFromTokens(c, scheme), bubbleMine: a, linkMine: b, bubbleTheirs: a, linkTheirs: b };
          for (const mine of [true, false]) {
            const ink = bubbleInk(c, talk, mine);
            if (ink.link !== ink.text) expect(contrast(ink.link, over(a, talk.wallpaper))).toBeGreaterThanOrEqual(4.4);
          }
          const answering = answeringOf(chat, c);
          for (const ink of [answering.ink, answering.soft, answering.accent]) expect(contrast(ink, over(over(a, over(b, c.surface)), '#000'))).toBeGreaterThanOrEqual(4.4);
        }
  });
  test('and so can the themes of the app', () => {
    for (const pack of THEME_PACKS)
      for (const scheme of schemes) {
        const { colors: c, chat, layout } = worn(pack, scheme);
        const bar = barOf(chat, c, layout);
        const send = sendOf(chat, c, layout);
        // Where the bar is glass, what is behind it comes through a little.
        const seen = layout.glassChrome && !bar.least ? over(withAlpha(bar.ground, glassTint(layout.glassIntensity)), over(chat.wallpaper, c.surface)) : bar.ground;
        // And it is written on with what it asked for.
        if (pack.chat?.[scheme]?.headerFg) expect([pack.id, scheme, bar.ink]).toEqual([pack.id, scheme, chat.headerFg]);
        expect([pack.id, scheme, contrast(bar.ink, seen) >= 4.4]).toEqual([pack.id, scheme, true]);
        if (send.ground) expect([pack.id, scheme, contrast(send.ink, send.ground) >= 2.5]).toEqual([pack.id, scheme, true]);
      }
  });
});

describe('what a theme can say', () => {
  const app = path.join(import.meta.dir, '..');
  /** What the app draws with, without the places where a theme is made, kept, carried or shown small. */
  const code = (dir: string): string =>
    readdirSync(dir, { withFileTypes: true })
      .filter((f) => !/^(node_modules|gallery|create\.tsx)$|theme-(css|sdk|packs)\.ts$/.test(f.name))
      .map((f) => (f.isDirectory() ? code(path.join(dir, f.name)) : /\.tsx?$/.test(f.name) ? readFileSync(path.join(dir, f.name), 'utf8') : ''))
      .join('\n');
  const all = ['app', 'components', 'hooks', 'data'].map((d) => code(path.join(app, d))).join('\n');
  const read = (key: string) => new RegExp(`(layout|metrics|getResolvedLayout\\([a-z]*\\)|colors|chat|chrome|themeLayout|knobs)\\??\\.${key}\\b`).test(all);
  test('is something that the app does', () => {
    const chat = Object.keys(chatFromTokens(mergeTokens('light', {}), 'light'));
    expect([...Object.keys(DEFAULT_LAYOUT), ...chat].filter((k) => !read(k))).toEqual([]);
    expect(Object.keys(THEME_LAYOUT_RANGES).filter((k) => !(k in DEFAULT_LAYOUT))).toEqual([]);
  });
  test('a file from before still opens, without what nothing did', () => {
    const [pack] = THEME_PACKS;
    const file = { format: 'yo.design', version: 1, theme: { ...pack, isOwned: undefined, layout: { bubbleRadius: 9, wallpaperPattern: true, enterSends: false, squircleCorners: true, chatHeaderCompact: true } } };
    const got = parseThemeDesign(JSON.stringify(file));
    expect(got.ok && got.value.theme.layout).toEqual({ bubbleRadius: 9 });
    expect(parseThemeCss(':root { --wallpaper-pattern: true; --bubble-radius: 9; }').layout).toEqual({ bubbleRadius: 9 });
  });
});
