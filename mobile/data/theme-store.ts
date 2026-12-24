import {
  getAppIconName,
  setAlternateAppIcon,
  supportsAlternateIcons,
} from 'expo-alternate-app-icons';
import { useSyncExternalStore } from 'react';

import { Colors } from '@/constants/theme';
import { bootstrapChatPrefs, listChatWallpaperUris } from './chat-prefs';

import {
  deleteStoredPack,
  listStoredPacks,
  readThemePrefs,
  saveStoredPack,
  writeThemePrefs,
} from './db/themes';
import { pruneThemeImages } from './theme-assets';
import { EMPTY_ICONS, type ThemeIcons } from './theme-icons';
import {
  appIconFromPluginName,
  appIconSpec,
  type AppIconId,
} from './theme-app-icons';
import { loadFontFamily, needsFontLoad } from './theme-font-assets';
import { type FontFamilyId } from './theme-fonts';
import {
  isLiquidLayout,
  DEFAULT_LAYOUT,
  amoledizeChat,
  amoledizeTokens,
  defaultChatChrome,
  type BubbleShape,
  type ChatChrome,
  type ComposerStyle,
  type CreateThemeInput,
  type HeaderStyle,
  type MessageDensity,
  type SchemePreference,
  type SendButtonStyle,
  type ThemeLayout,
  type ThemeMode,
  type ThemePack,
  type ThemeTokens,
} from './theme-model';
import { THEME_PACKS, mergeTokens, pack } from './theme-packs';
import {
  DEFAULT_PACK_ID,
  hydrateThemeState,
  serializeThemePrefs,
} from './theme-persistence';
import {
  CSS_THEME_TEMPLATE,
  parseThemeCss as parseSafeThemeCss,
  type ParsedThemeCss,
} from './theme-css';
import {
  createThemeDesign,
  parseThemeDesign,
  previewThemeDesign,
  serializeThemeDesign,
  type ThemeDesignDocument,
} from './theme-sdk';

export { CSS_THEME_TEMPLATE } from './theme-css';
export type { ParsedThemeCss } from './theme-css';
export {
  createThemeDesign,
  parseThemeDesign,
  previewThemeDesign,
  serializeThemeDesign,
} from './theme-sdk';
export type { ThemeDesignDocument } from './theme-sdk';

const EMPTY_CSS_LAYER: ParsedThemeCss = {
  tokens: {},
  chat: {},
  layout: {},
  errors: [],
  appliedProperties: [],
  valid: true,
};

function newThemeId(): string {
  const randomUUID = globalThis.crypto?.randomUUID?.();
  return `theme_${randomUUID ?? `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`}`;
}

/**
 * Theme marketplace + GB-style creator.
 *
 * Layers (bottom → top):
 *   1. Base Colors (light/dark)
 *   2. Active pack tokens / chat / layout
 *   3. Personal overrides (always-on tweaks for the user)
 */

/**
 * The theme vocabulary — types, defaults, geometry — lives in [theme-model]
 * and is re-exported here so every screen keeps one import for "themes".
 */
export * from './theme-model';

// ── State ───────────────────────────────────────────────────────────────────

let catalog: ThemePack[] = [...THEME_PACKS];
let installed = new Set<string>([DEFAULT_PACK_ID]);
let liked = new Set<string>();
let activeThemeId = DEFAULT_PACK_ID;
let schemePref: SchemePreference = 'system';
/** Always-on personal tweaks (GB “customize current theme”). */
let personalLayout: Partial<ThemeLayout> = {};
let personalChat: { light?: Partial<ChatChrome>; dark?: Partial<ChatChrome> } = {};
/** Icon images the person set outside any pack. */
let personalIcons: ThemeIcons = {};
/** The launcher icon. Not part of any pack — see [theme-app-icons]. */
let appIcon: AppIconId = 'default';
/** Bumps on every store mutation so hooks re-render even when object identity is stable. */
let storeRev = 0;
/**
 * The typeface in force, cached rather than derived on read.
 *
 * Every `<Text>` in the app subscribes to this one value, so its getter runs
 * on the order of a thousand times per screen. `getResolvedLayout()` builds a
 * ~55-key object each call; doing that per text node per render is how a font
 * picker turns into a frame-rate bug. It only changes when the store does, so
 * it is recomputed there — once — in [emit].
 */
let resolvedFontFamily: FontFamilyId = DEFAULT_LAYOUT.fontFamily;
const listeners = new Set<() => void>();

/**
 * Whether the stored state has been read back yet.
 *
 * Until it has, this module holds defaults that nobody chose — and writing
 * those over the real ones is how a person loses their theme by opening the
 * app and tapping nothing. Persistence stays off until there is something
 * worth persisting.
 */
let hydrated = false;
let booting: Promise<void> | null = null;

function persistPrefs() {
  if (!hydrated) return;
  writeThemePrefs(
    serializeThemePrefs({
      activeThemeId,
      installed: [...installed],
      liked: [...liked],
      schemePreference: schemePref,
      personalLayout,
      personalChat,
      personalIcons,
      appIcon,
    }),
  ).catch(() => {});
}

/** An owned pack, written whole. Bundled packs ship with the app and are not stored. */
function persistPack(theme: ThemePack) {
  if (!hydrated || !theme.isOwned) return;
  saveStoredPack(theme.id, JSON.stringify(theme)).catch(() => {});
}

/**
 * Every mutation goes through here, so persistence cannot be forgotten by
 * whoever adds the next action — which is exactly how the previous version
 * ended up storing nothing at all.
 */
function emit() {
  storeRev += 1;
  resolvedFontFamily = getResolvedLayout().fontFamily;
  // A face has to be registered before a style may name it, and nothing
  // re-renders on its own when one finishes loading. So: register on the way
  // past, and emit again when it lands. The frame in between draws in the
  // system font, which is the honest fallback and not a hole.
  if (needsFontLoad(resolvedFontFamily)) {
    const pending = resolvedFontFamily;
    loadFontFamily(pending).then((ok) => {
      if (ok) emit();
    });
  }
  persistPrefs();
  listeners.forEach((l) => l());
}

/**
 * Read the stored theme back. Idempotent, and safe to call before login.
 *
 * A failure here is cosmetic — the app opens on the default theme rather than
 * the chosen one — so it is warned about and swallowed. It must never be the
 * reason a messenger will not start.
 */
export async function bootstrapThemes(): Promise<void> {
  if (booting) return booting;
  booting = (async () => {
    try {
      // Chat wallpapers are part of the asset reachability set. Load them
      // before pruning theme files or a valid per-chat image could look orphaned
      // during the parallel app bootstrap.
      await bootstrapChatPrefs();
      const [prefs, packs] = await Promise.all([readThemePrefs(), listStoredPacks()]);
      const state = hydrateThemeState(
        { prefs, packs },
        {
          layout: DEFAULT_LAYOUT,
          chrome: {
            light: defaultChatChrome('light', Colors.light.primary),
            dark: defaultChatChrome('dark', Colors.dark.primary),
          },
          icons: EMPTY_ICONS,
          bundledIds: THEME_PACKS.map((m) => m.id),
        },
      );
      // Owned packs first: the person's own work is what they scroll for.
      catalog = [...state.ownedPacks, ...THEME_PACKS];
      installed = new Set(state.installed);
      liked = new Set(state.liked);
      activeThemeId = state.activeThemeId;
      schemePref = state.schemePreference;
      personalLayout = state.personalLayout;
      personalChat = state.personalChat;
      personalIcons = state.personalIcons;
      // The OS is the authority on which icon is actually installed: a
      // rebuild, or a restore onto a new device, can leave the stored value
      // describing an icon that is not on the home screen. Ask, and only fall
      // back to what was stored when there is nothing to ask.
      appIcon = state.appIcon;
      if (supportsAlternateIcons) {
        try {
          appIcon = appIconFromPluginName(getAppIconName());
        } catch {
          // Keep the stored value.
        }
      }
      hydrated = true;
      // Before the first emit, not after. This is the one moment the splash
      // is still up, so a stored typeface can be registered without anybody
      // watching the app repaint in a font they did not choose.
      await loadFontFamily(getResolvedLayout().fontFamily);
      emit();
      // Now — and only now — is the full set of live image references known,
      // so anything left over from a deleted theme can go. Sweeping earlier
      // would delete the wallpaper of a pack that had not been read yet.
      pruneThemeImages(referencedImages()).catch(() => {});
    } catch (err) {
      console.warn('themes: could not restore stored theme', err);
    }
  })();
  return booting;
}

/** Every image any theme currently points at: wallpapers and custom icons. */
function referencedImages(): string[] {
  const uris: string[] = listChatWallpaperUris();
  const schemes: ThemeMode[] = ['light', 'dark'];
  for (const theme of catalog) {
    for (const scheme of schemes) {
      const wallpaper = theme.chat?.[scheme]?.wallpaperImage;
      if (wallpaper) uris.push(wallpaper);
    }
    for (const uri of Object.values(theme.icons ?? {})) if (uri) uris.push(uri);
  }
  for (const scheme of schemes) {
    const wallpaper = personalChat[scheme]?.wallpaperImage;
    if (wallpaper) uris.push(wallpaper);
  }
  for (const uri of Object.values(personalIcons)) if (uri) uris.push(uri);
  return uris;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// ── Selectors ───────────────────────────────────────────────────────────────

export function useThemeCatalog(): ThemePack[] {
  return useSyncExternalStore(subscribe, () => catalog);
}

export function useInstalledThemeIds(): Set<string> {
  return useSyncExternalStore(subscribe, () => installed);
}

export function useActiveThemeId(): string {
  return useSyncExternalStore(subscribe, () => activeThemeId);
}

export function useLikedThemeIds(): Set<string> {
  return useSyncExternalStore(subscribe, () => liked);
}

/** The chosen scheme outside React — for code that cannot use a hook. */
export function getSchemePreference(): SchemePreference {
  return schemePref;
}

export function useSchemePreference(): SchemePreference {
  return useSyncExternalStore(subscribe, () => schemePref);
}

export function usePersonalLayout(): Partial<ThemeLayout> {
  return useSyncExternalStore(subscribe, () => personalLayout);
}

/** Subscribe to any theme-store change (packs, chrome, personal overrides). */
export function useThemeStoreRev(): number {
  return useSyncExternalStore(subscribe, () => storeRev);
}

/**
 * The typeface every `<Text>` draws with.
 *
 * Its own selector rather than a read off [useTheme] so a text node
 * subscribes to the one value it cares about, and is not re-rendered by
 * somebody changing a bubble colour.
 */
export function useThemeFontFamily(): FontFamilyId {
  return useSyncExternalStore(subscribe, () => resolvedFontFamily);
}

export function getActivePack(): ThemePack | undefined {
  return catalog.find((p) => p.id === activeThemeId);
}

export function getPackById(id: string): ThemePack | undefined {
  return catalog.find((p) => p.id === id);
}

function packColors(scheme: ThemeMode): ThemeTokens {
  const packActive = getActivePack();
  return mergeTokens(
    scheme,
    packActive?.tokens[scheme],
    packActive?.customCss ? parseThemeCss(packActive.customCss).tokens : undefined,
  );
}

function packChrome(scheme: ThemeMode): ChatChrome {
  const colors = getResolvedColors(scheme);
  const base = defaultChatChrome(scheme, colors.primary);
  // Prefer token surfaces when pack doesn't set chrome.
  const fromTokens: Partial<ChatChrome> = {
    wallpaper: colors.surfaceMuted,
    bubbleMine: colors.primary,
    bubbleTheirs: colors.surface,
    textMine: colors.onPrimary,
    textTheirs: colors.text,
    metaMine: scheme === 'dark' ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.78)',
    metaTheirs: colors.textMuted,
    datePillBg: colors.surface,
    datePillText: colors.textSecondary,
    composerBg: colors.surfaceMuted,
    inputBg: colors.surface,
    linkMine: colors.onPrimary,
    linkTheirs: colors.primary,
    headerBg: scheme === 'dark' ? colors.surface : colors.primary,
    headerFg: scheme === 'dark' ? colors.text : colors.onPrimary,
    sendBtnBg: colors.primary,
    replyBarBg: colors.surfaceMuted,
    replyBarAccent: colors.primary,
    selectionBg: `${colors.primary}18`,
    typingDot: colors.textMuted,
    systemBg: colors.surface,
    systemText: colors.textSecondary,
    unreadBadge: colors.primary,
  };
  const packActive = getActivePack();
  const packChat = packActive?.chat?.[scheme] ?? {};
  const personal = personalChat[scheme] ?? {};
  // CSS overrides win over pack (but personal still on top).
  const cssLayer: ParsedThemeCss = packActive?.customCss
    ? parseThemeCss(packActive.customCss)
    : EMPTY_CSS_LAYER;
  return {
    ...base,
    ...fromTokens,
    ...packChat,
    ...cssLayer.chat,
    ...personal,
  };
}

/**
 * The palette in force.
 *
 * AMOLED runs last and only in dark, because it is a switch over whatever
 * theme is active rather than a theme of its own — see [amoledizeTokens].
 */
export function getResolvedColors(scheme: ThemeMode): ThemeTokens {
  const colors = packColors(scheme);
  if (scheme !== 'dark' || !getResolvedLayout().amoledBlack) return colors;
  return amoledizeTokens(colors);
}

/** The chat chrome in force, with the same AMOLED pass over the top. */
/** Incoming bubbles and the pills between them, over the dark Liquid flow. */
const LIQUID_SMOKE = { bubble: 'rgba(25,21,40,0.84)', pill: 'rgba(25,21,40,0.68)' } as const;

export function getResolvedChat(scheme: ThemeMode): ChatChrome {
  const chrome = packChrome(scheme);
  const layout = getResolvedLayout();
  if (scheme !== 'dark' || !layout.amoledBlack) return chrome;
  const flat = amoledizeChat(chrome);
  if (!isLiquidLayout(layout)) return flat;
  // Under Liquid the ground moves behind the thread, so what sits on it is
  // smoked glass and not a black slab: the flow shows through, dimmed enough
  // to read on.
  return {
    ...flat,
    bubbleTheirs: LIQUID_SMOKE.bubble,
    datePillBg: LIQUID_SMOKE.pill,
    systemBg: LIQUID_SMOKE.pill,
  };
}

/**
 * The icon images in force: the active pack's, with the person's own on top.
 *
 * Same layering as colour, and for the same reason — someone who replaced the
 * send icon expects it to stay replaced when they try on a new theme.
 */
export function getResolvedIcons(): ThemeIcons {
  const packIcons = getActivePack()?.icons ?? {};
  return { ...packIcons, ...personalIcons };
}

export function getResolvedLayout(): ThemeLayout {
  const packActive = getActivePack();
  const cssLayer: ParsedThemeCss = packActive?.customCss
    ? parseThemeCss(packActive.customCss)
    : EMPTY_CSS_LAYER;
  return {
    ...DEFAULT_LAYOUT,
    ...packActive?.layout,
    ...cssLayer.layout,
    ...personalLayout,
  };
}

// ── Actions ─────────────────────────────────────────────────────────────────

export function setSchemePreference(pref: SchemePreference) {
  schemePref = pref;
  emit();
}

export function setPersonalLayout(patch: Partial<ThemeLayout>) {
  personalLayout = { ...personalLayout, ...patch };
  emit();
}

export function setPersonalChat(scheme: ThemeMode, patch: Partial<ChatChrome>) {
  personalChat = {
    ...personalChat,
    [scheme]: { ...personalChat[scheme], ...patch },
  };
  emit();
}

/** The launcher icon in force. */
export function useAppIcon(): AppIconId {
  return useSyncExternalStore(subscribe, () => appIcon);
}

/** Whether this build can change it at all — false in Expo Go and on web. */
export function canChangeAppIcon(): boolean {
  return supportsAlternateIcons;
}

/**
 * Ask the OS to swap the launcher icon.
 *
 * Recorded only once the swap has actually happened. iOS puts a system
 * dialog in front of this that the person can decline, and there is no
 * alternate-icon support at all without a native build — in both cases the
 * icon on the home screen is unchanged, so storing the new choice would
 * leave the app claiming an icon nobody has.
 */
export async function setAppIcon(id: AppIconId): Promise<boolean> {
  if (!supportsAlternateIcons) return false;
  if (id === appIcon) return true;
  try {
    await setAlternateAppIcon(appIconSpec(id).pluginName);
  } catch (err) {
    console.warn('themes: could not change the app icon', err);
    return false;
  }
  appIcon = id;
  emit();
  return true;
}

export function setPersonalIcons(patch: ThemeIcons) {
  personalIcons = { ...personalIcons, ...patch };
  emit();
}

export function clearPersonalOverrides() {
  personalLayout = {};
  personalChat = {};
  personalIcons = {};
  emit();
}

export function installTheme(id: string) {
  installed = new Set(installed).add(id);
  emit();
}

export function uninstallTheme(id: string) {
  if (id === DEFAULT_PACK_ID) return;
  const next = new Set(installed);
  next.delete(id);
  installed = next;
  if (activeThemeId === id) activeThemeId = DEFAULT_PACK_ID;
  emit();
}

export function applyTheme(id: string) {
  if (!installed.has(id) && !catalog.find((p) => p.id === id)?.isOwned) {
    installTheme(id);
  }
  installed = new Set(installed).add(id);
  activeThemeId = id;
  emit();
}

export function toggleLikeTheme(id: string) {
  const next = new Set(liked);
  const p = catalog.find((c) => c.id === id);
  if (next.has(id)) {
    next.delete(id);
    if (p) p.likes = Math.max(0, p.likes - 1);
  } else {
    next.add(id);
    if (p) p.likes += 1;
  }
  liked = next;
  catalog = [...catalog];
  emit();
}

function deriveTokens(
  mode: ThemeMode,
  primary: string,
  background: string,
  surface: string,
  text: string,
  secondary?: string,
): Partial<ThemeTokens> {
  const isDark = mode === 'dark';
  return {
    primary,
    tint: primary,
    tabIconSelected: primary,
    onPrimary: isDark ? background : '#FFFFFF',
    background,
    surface,
    surfaceElevated: surface,
    surfaceMuted:
      secondary ??
      (isDark ? blend(background, '#FFFFFF', 0.06) : blend(background, '#000000', 0.04)),
    text,
    textSecondary: isDark ? blend(text, background, 0.35) : blend(text, background, 0.4),
    textMuted: isDark ? blend(text, background, 0.55) : blend(text, background, 0.55),
    border: isDark ? blend(background, '#FFFFFF', 0.12) : blend(background, '#000000', 0.1),
    divider: isDark ? blend(background, '#FFFFFF', 0.08) : blend(background, '#000000', 0.06),
    icon: isDark ? blend(text, background, 0.35) : blend(text, background, 0.4),
    tabIconDefault: isDark ? blend(text, background, 0.5) : blend(text, background, 0.5),
  };
}

function blend(a: string, b: string, t: number): string {
  const pa = hexToRgb(a);
  const pb = hexToRgb(b);
  if (!pa || !pb) return a;
  const r = Math.round(pa.r + (pb.r - pa.r) * t);
  const g = Math.round(pa.g + (pb.g - pa.g) * t);
  const bl = Math.round(pa.b + (pb.b - pa.b) * t);
  return `#${[r, g, bl].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

function hexToRgb(hex: string) {
  const h = hex.replace('#', '');
  if (h.length !== 6) return null;
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

function buildTokens(input: CreateThemeInput) {
  const light =
    input.mode === 'dark'
      ? deriveTokens('light', input.primary, '#F7F9FC', '#FFFFFF', '#111827')
      : deriveTokens(
          'light',
          input.primary,
          input.background,
          input.surface,
          input.text,
          input.secondary,
        );
  const dark =
    input.mode === 'light'
      ? deriveTokens(
          'dark',
          input.primary,
          blend(input.background, '#000000', 0.85),
          blend(input.surface, '#000000', 0.75),
          blend(input.text, '#FFFFFF', 0.9),
        )
      : deriveTokens(
          'dark',
          input.primary,
          input.mode === 'both' ? blend(input.background, '#000000', 0.85) : input.background,
          input.mode === 'both' ? blend(input.surface, '#000000', 0.75) : input.surface,
          input.mode === 'both' ? blend(input.text, '#FFFFFF', 0.9) : input.text,
          input.secondary,
        );

  if (input.mode === 'dark') {
    return {
      dark: deriveTokens(
        'dark',
        input.primary,
        input.background,
        input.surface,
        input.text,
        input.secondary,
      ),
      light,
    };
  }
  return { light, dark };
}

function buildChatFromInput(
  input: CreateThemeInput,
  tokens: { light?: Partial<ThemeTokens>; dark?: Partial<ThemeTokens> },
): ThemePack['chat'] {
  const chat = input.chat ?? {};
  const lightPrimary = tokens.light?.primary ?? input.primary;
  const darkPrimary = tokens.dark?.primary ?? input.primary;
  return {
    light: {
      ...defaultChatChrome('light', lightPrimary),
      bubbleMine: chat.bubbleMine ?? lightPrimary,
      bubbleTheirs: chat.bubbleTheirs,
      wallpaper: chat.wallpaper,
      textMine: chat.textMine,
      textTheirs: chat.textTheirs,
      ...chat,
    },
    dark: {
      ...defaultChatChrome('dark', darkPrimary),
      bubbleMine: chat.bubbleMine ?? darkPrimary,
      bubbleTheirs: chat.bubbleTheirs,
      wallpaper: chat.wallpaper,
      textMine: chat.textMine,
      textTheirs: chat.textTheirs,
      ...chat,
    },
  };
}

/** Create a new owned pack, or update an existing owned one. */
export function createThemePack(input: CreateThemeInput): ThemePack {
  const tokens = buildTokens(input);
  const chat = buildChatFromInput(input, tokens);
  const layout: ThemeLayout = { ...DEFAULT_LAYOUT, ...input.layout };

  // CSS layer merges into layout/chat if provided.
  const cssParsed: ParsedThemeCss = input.customCss
    ? parseThemeCss(input.customCss)
    : EMPTY_CSS_LAYER;
  const finalLayout: ThemeLayout = {
    ...layout,
    ...cssParsed.layout,
  };
  const finalChat: ThemePack['chat'] = {
    light: { ...chat?.light, ...cssParsed.chat },
    dark: { ...chat?.dark, ...cssParsed.chat },
  };

  if (input.editId) {
    const existing = catalog.find((c) => c.id === input.editId);
    if (existing?.isOwned) {
      existing.name = input.name.trim().slice(0, 40) || existing.name;
      existing.description = input.description?.trim() || existing.description;
      existing.category = input.category;
      existing.tokens = {
        light: { ...tokens.light, ...cssParsed.tokens },
        dark: { ...tokens.dark, ...cssParsed.tokens },
      };
      existing.chat = finalChat;
      existing.layout = finalLayout;
      existing.customCss = input.customCss;
      existing.swatches = [
        input.primary,
        input.background,
        input.surface,
        input.text,
      ];
      existing.icons = input.icons ?? existing.icons;
      existing.isPublished = false;
      existing.formatVersion = 1;
      catalog = [...catalog];
      activeThemeId = existing.id;
      installed = new Set(installed).add(existing.id);
      persistPack(existing);
      emit();
      return existing;
    }
  }

  const id = newThemeId();
  const theme = pack({
    id,
    name: input.name.trim().slice(0, 40) || 'My theme',
    author: 'You',
    description: input.description?.trim() || 'Custom theme from the creator.',
    category: input.category,
    downloads: input.forkFromId ? 0 : 1,
    likes: 0,
    price: 0,
    isOwned: true,
    formatVersion: 1,
    forkedFrom: input.forkFromId,
    tokens: {
      light: { ...tokens.light, ...cssParsed.tokens },
      dark: { ...tokens.dark, ...cssParsed.tokens },
    },
    chat: finalChat,
    layout: finalLayout,
    customCss: input.customCss,
    swatches: [input.primary, input.background, input.surface, input.text],
  });

  catalog = [theme, ...catalog];
  installed = new Set(installed).add(id);
  activeThemeId = id;
  persistPack(theme);
  emit();
  return theme;
}

/** Duplicate any pack into an owned editable copy. */
export function forkTheme(id: string, nameSuffix = ' (edit)'): ThemePack | null {
  const source = catalog.find((c) => c.id === id);
  if (!source) return null;
  const newId = newThemeId();
  const forked = pack({
    id: newId,
    name: `${source.name}${nameSuffix}`.slice(0, 40),
    author: 'You',
    description: source.description,
    category: source.category,
    downloads: 0,
    likes: 0,
    price: 0,
    isOwned: true,
    isPublished: false,
    formatVersion: 1,
    forkedFrom: source.id,
    tokens: {
      light: source.tokens.light ? { ...source.tokens.light } : undefined,
      dark: source.tokens.dark ? { ...source.tokens.dark } : undefined,
    },
    chat: source.chat
      ? {
          light: source.chat.light ? { ...source.chat.light } : undefined,
          dark: source.chat.dark ? { ...source.chat.dark } : undefined,
        }
      : undefined,
    layout: { ...DEFAULT_LAYOUT, ...source.layout },
    icons: source.icons ? { ...source.icons } : undefined,
    customCss: source.customCss,
    swatches: [...source.swatches],
  });
  catalog = [forked, ...catalog];
  installed = new Set(installed).add(newId);
  activeThemeId = newId;
  persistPack(forked);
  emit();
  return forked;
}

/** Patch layout/chat on an owned pack in place (live editor). */
export function updateOwnedTheme(
  id: string,
  patch: {
    name?: string;
    description?: string;
    category?: ThemePack['category'];
    tokens?: ThemePack['tokens'];
    chat?: ThemePack['chat'];
    layout?: Partial<ThemeLayout>;
    icons?: ThemeIcons;
    swatches?: string[];
    customCss?: string;
  },
) {
  const p = catalog.find((c) => c.id === id);
  if (!p?.isOwned) return;
  if (patch.name) p.name = patch.name.slice(0, 40);
  if (patch.description !== undefined) p.description = patch.description;
  if (patch.category) p.category = patch.category;
  if (patch.tokens) p.tokens = patch.tokens;
  if (patch.chat) p.chat = patch.chat;
  if (patch.layout) p.layout = { ...DEFAULT_LAYOUT, ...p.layout, ...patch.layout };
  if (patch.swatches) p.swatches = patch.swatches;
  if (patch.icons) p.icons = { ...p.icons, ...patch.icons };
  if (patch.customCss !== undefined) p.customCss = patch.customCss;
  p.isPublished = false;
  catalog = [...catalog];
  persistPack(p);
  emit();
}

export function publishThemeToMarketplace(id: string): boolean {
  const p = catalog.find((c) => c.id === id);
  if (!p || !p.isOwned) return false;
  if (!serializeThemeDesign(p).ok) return false;
  p.downloads = Math.max(p.downloads, 1);
  p.isPublished = true;
  p.formatVersion = 1;
  catalog = [...catalog];
  persistPack(p);
  emit();
  return true;
}

/** Export an owned pack without applying or mutating it. */
export function exportThemeDesign(id: string): ReturnType<typeof serializeThemeDesign> {
  const pack = catalog.find((candidate) => candidate.id === id);
  return pack
    ? serializeThemeDesign(pack)
    : { ok: false, errors: ['theme was not found'] };
}

/** Import a portable design as a new owned pack and apply it locally. */
export function importThemeDesign(raw: string): ThemePack | null {
  const parsed = parseThemeDesign(raw);
  if (!parsed.ok) return null;
  const imported = { ...parsed.value.theme };
  // Marketplace provenance belongs to the exporter. An imported design is a
  // new local owned pack and must not inherit official/published state.
  delete imported.isOfficial;
  delete imported.isPublished;
  delete imported.isOwned;
  const id = newThemeId();
  const theme = pack({
    ...imported,
    id,
    author: 'You',
    isOwned: true,
    isPublished: false,
    formatVersion: 1,
    downloads: 0,
    likes: 0,
  });
  catalog = [theme, ...catalog];
  installed = new Set(installed).add(id);
  activeThemeId = id;
  persistPack(theme);
  emit();
  return theme;
}

export function deleteOwnedTheme(id: string) {
  const p = catalog.find((c) => c.id === id);
  if (!p?.isOwned) return;
  catalog = catalog.filter((c) => c.id !== id);
  const next = new Set(installed);
  next.delete(id);
  installed = next;
  if (activeThemeId === id) activeThemeId = DEFAULT_PACK_ID;
  deleteStoredPack(id).catch(() => {});
  emit();
}

/** Compatibility entry point kept for screens that import the store module. */
export function parseThemeCss(css: string): ParsedThemeCss {
  return parseSafeThemeCss(css);
}
