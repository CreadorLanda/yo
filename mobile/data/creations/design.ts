import { isPath, isRaw, type Raw } from '@/data/creations/model';
import { ICON_SLOTS } from '@/data/theme-icons';
import type { ThemePack } from '@/data/theme-model';
import { parseThemeDesign, THEME_FORMAT, THEME_FORMAT_VERSION } from '@/data/theme-sdk';

/**
 * The design of a theme of the gallery (docs/tech/creators.md, section 8): a
 * `yo.design` file that somebody else wrote, whose pictures are files of its
 * own package. What it is called and who made it come from the seal and not
 * from the file, and it cannot point at anything outside the package. Pure.
 */
const TEXT_MOST = 400_000;
const SWATCHES_MOST = 8;
/** What the app draws in a list of its own, so an unknown word would draw nothing. */
const STYLES: Record<string, readonly string[]> = { systemMsgStyle: ['pill', 'plain', 'banner'], unreadBadgeStyle: ['dot', 'count', 'none'] };
const CATEGORIES = ['neon', 'pastel', 'minimal', 'nature', 'midnight', 'retro'];

/** `light` and `dark` are the wallpapers of each, and the others are icons, by what they stand for. */
export type Pictures = Record<string, string>;

const without = (raw: Raw, key: string): Raw => Object.fromEntries(Object.entries(raw).filter(([k]) => k !== key));

export function readDesign(text: string, of: { id: string; name: string; by: string; about: string }): { pack: ThemePack; pictures: Pictures } | null {
  if (text.length > TEXT_MOST) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const theme = isRaw(raw) ? raw.theme : null;
  if (!isRaw(raw) || !isRaw(theme) || raw.format !== THEME_FORMAT || raw.version !== THEME_FORMAT_VERSION) return null;

  const pictures: Pictures = {};
  const chat: Raw = {};
  for (const scheme of ['light', 'dark']) {
    const chrome = isRaw(theme.chat) ? theme.chat[scheme] : undefined;
    if (!isRaw(chrome)) continue;
    if (isPath(chrome.wallpaperImage)) pictures[scheme] = chrome.wallpaperImage;
    chat[scheme] = without(chrome, 'wallpaperImage');
  }
  if (isRaw(theme.icons)) for (const slot of ICON_SLOTS) if (isPath(theme.icons[slot])) pictures[slot] = theme.icons[slot];

  let layout = isRaw(theme.layout) ? theme.layout : {};
  for (const [knob, known] of Object.entries(STYLES)) if (!known.includes(layout[knob] as string)) layout = without(layout, knob);

  // Only what is known goes on: whatever else the file says of itself stays behind.
  const parsed = parseThemeDesign(
    JSON.stringify({
      format: THEME_FORMAT,
      version: THEME_FORMAT_VERSION,
      theme: {
        id: of.id, name: of.name, author: of.by, description: of.about, downloads: 0, likes: 0, price: 0,
        category: CATEGORIES.includes(theme.category as string) ? theme.category : 'minimal',
        swatches: Array.isArray(theme.swatches) ? theme.swatches.slice(0, SWATCHES_MOST) : [],
        tokens: isRaw(theme.tokens) ? { light: theme.tokens.light, dark: theme.tokens.dark } : {},
        chat,
        layout,
        // A picture named in the style sheet would be one of the phone's own files.
        ...(typeof theme.customCss === 'string' ? { customCss: theme.customCss.replace(/--[\w-]*wallpaper-image\s*:[^;}]*;?/gi, '') } : {}),
      },
    }),
  );
  return parsed.ok ? { pack: { ...parsed.value.theme, formatVersion: 1 }, pictures } : null;
}

/** The same theme with its pictures at these addresses, to be looked at before anything of it is on the phone. */
export function drawnFrom({ pack, pictures }: { pack: ThemePack; pictures: Pictures }, address: (path: string) => string): ThemePack {
  const chat = { light: { ...pack.chat?.light }, dark: { ...pack.chat?.dark } };
  const icons: Record<string, string> = {};
  for (const [use, path] of Object.entries(pictures)) {
    if (use === 'light' || use === 'dark') chat[use].wallpaperImage = address(path);
    else icons[use] = address(path);
  }
  return { ...pack, chat, icons };
}
