import { Platform } from 'react-native';

export const Palette = {
  /**
   * Violet, taken from the logo — the bubble runs #8C6EFF to #5235F0.
   *
   * Two shades are in use, not one: 600 on light surfaces and 400 on dark.
   * A single hex cannot serve both. Measured against WCAG, 600 gives 6.12:1
   * with white text but only 3.13:1 on the dark background, and 400 is the
   * mirror image at 3.08:1 and 6.23:1. The bubble's midpoint (#6F52F8) only
   * scrapes 4.95:1 with white and fails on dark at 3.87:1, which is why
   * neither shade is lifted from the gradient — same hue, moved for legibility.
   */
  brand: {
    50: '#F2EFFF',
    100: '#E6E0FF',
    200: '#CEC2FF',
    300: '#B3A2FF',
    400: '#9680FF',
    500: '#7A5CFF',
    600: '#5B3DF5',
    700: '#4A2FD1',
    800: '#3B26A6',
    900: '#2E1F7D',
  },
  /**
   * Greys with a trace of the brand hue in them (chroma well under 0.01), so
   * the violet sits in the interface instead of on top of it. A pure blue-grey
   * ramp next to a violet primary reads as two systems glued together.
   */
  neutral: {
    0: '#FFFFFF',
    50: '#F8F8FB',
    100: '#F1F1F6',
    200: '#E6E6EE',
    300: '#D2D2DD',
    400: '#8E8EA0',
    500: '#686879',
    600: '#4B4B5A',
    700: '#363643',
    800: '#23232E',
    900: '#15151D',
    1000: '#0B0B10',
  },
  accent: {
    yellow: '#FFD93D',
    red: '#FF5A5F',
    green: '#4ADE80',
    pink: '#FF6FB5',
    teal: '#22D3EE',
    purple: '#A78BFA',
  },
  semantic: {
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#EF4444',
    /** Danger as a ground for white words, or as words on a light sheet. */
    dangerFill: '#C92A35',
    info: '#3B82F6',
  },
} as const;

// 600 on light, 400 on dark — see the note on Palette.brand.
const tintColorLight = Palette.brand[600];
const tintColorDark = Palette.brand[400];

export const Colors = {
  light: {
    text: Palette.neutral[900],
    textSecondary: Palette.neutral[500],
    textMuted: Palette.neutral[400],
    background: Palette.neutral[50],
    surface: Palette.neutral[0],
    surfaceElevated: Palette.neutral[0],
    surfaceMuted: Palette.neutral[100],
    border: Palette.neutral[200],
    divider: Palette.neutral[200],
    tint: tintColorLight,
    primary: Palette.brand[600],
    onPrimary: Palette.neutral[0],
    icon: Palette.neutral[500],
    tabIconDefault: Palette.neutral[400],
    tabIconSelected: tintColorLight,
    success: Palette.semantic.success,
    warning: Palette.semantic.warning,
    danger: Palette.semantic.danger,
    info: Palette.semantic.info,
  },
  dark: {
    // Cool-neutral charcoal ramp — only a whisper of the brand hue (low
    // chroma) so the violet primary reads as the one confident colour rather
    // than competing with the surface. Ordered by elevation:
    // background < muted < surface < elevated.
    text: '#ECEDF2',
    textSecondary: '#9A9CA8',
    textMuted: '#6C6E7A',
    background: '#0E0F13',
    surface: '#191A21',
    surfaceElevated: '#23242D',
    surfaceMuted: '#131419',
    border: '#2C2E38',
    divider: '#202129',
    tint: tintColorDark,
    primary: tintColorDark,
    onPrimary: Palette.neutral[0],
    icon: '#9A9CA8',
    tabIconDefault: '#6C6E7A',
    tabIconSelected: tintColorDark,
    success: Palette.semantic.success,
    warning: Palette.semantic.warning,
    danger: Palette.semantic.danger,
    info: Palette.semantic.info,
  },
} as const;

/**
 * A colour per person, for names in a group. Each reads at 4.5:1 or better on
 * the incoming bubble of its side, and none is the danger or success colour:
 * a name is not a state.
 */
export const PersonColors = {
  light: ['#5B3DF5', '#0A5FB5', '#0A6B62', '#2A6E38', '#855000', '#A6401A', '#B4255B', '#8330A8'],
  dark: ['#B7A8FF', '#8FD3FF', '#7FE0D4', '#9BE3A8', '#FFD58A', '#FFB898', '#FFB0CC', '#E3B0FF'],
} as const;

/** What is drawn over a photo or a video in a bubble. */
export const BubbleColors = {
  onMedia: Palette.neutral[0],
  mediaScrim: 'rgba(11,11,16,0.56)',
} as const;

/**
 * Calls, which are dark whatever the app's theme is: a picture of someone's face
 * should not sit in a white frame. Tile hues are muted so white text and a green
 * ring both read on them.
 */
export const CallColors = {
  // Charcoal with the brand violet in it.
  stage: '#0F0D18',
  tile: '#1D1A2B',
  dock: 'rgba(34,30,52,0.94)',
  control: 'rgba(255,255,255,0.10)',
  avatar: 'rgba(139,124,246,0.28)',
  onStage: Palette.neutral[0],
  onStageInverse: '#0F0D18',
  onStageMuted: 'rgba(255,255,255,0.65)',
  scrim: 'rgba(0,0,0,0.55)',
  speaking: Palette.semantic.success,
  muted: '#FF8A8A',
  // One per person in a room: their name, and the ring while they talk.
  tileHues: ['#B7A8FF', '#8FD3FF', '#FFB0CC', '#8CE6C3', '#FFD58A', '#C3CBFF'],
} as const;

/**
 * What belongs to the game and not to the theme (#260, #501): the colours of
 * the cards and the pieces, which are rules of the game, and the marks that
 * sit over somebody's camera. Everything else at a table (the ground, the
 * panels, the boards, the back of a card) comes from the theme, through
 * `tableColors` in data/play-theme.ts.
 *
 * Each UNO colour also has a shape (see components/play/uno-card.tsx), so
 * nobody has to tell red from green to play.
 */
export const PlayColors = {
  paper: '#FAFAFF',
  ink: '#14121F',
  // Over a camera or a picture: names, clocks, cards left.
  scrim: 'rgba(11,9,20,0.62)',
  onScrim: '#FAFAFF',
  onScrimMuted: 'rgba(250,250,255,0.72)',
  clockLow: '#FF8A8A',
  // The four card colours, dark enough for white numerals (yellow takes ink).
  uno: { r: '#DE3F48', y: '#F2B01E', g: '#1F8F5F', b: '#3563E9' },
  lastMove: 'rgba(242,176,30,0.66)',
  check: 'rgba(222,63,72,0.75)',
  pieceLight: '#FFFFFF',
  pieceLightEdge: '#2B2A3A',
  pieceDark: '#1F1D2C',
  pieceDarkEdge: '#0B0914',
  discRed: '#DE3F48',
  discRedDeep: '#B32C35',
  discIvory: '#FAFAFF',
  discIvoryDeep: '#C3C8D6',
  discYellow: '#F2B01E',
  discYellowDeep: '#C98A0B',
  win: '#F2B01E',
  leave: '#E5484D',
} as const;

/**
 * The camera and what it produces, which are dark whatever the app's theme is:
 * chrome sits on top of a live picture, so it cannot follow a light surface.
 * Everything over the viewfinder is white at a few fixed strengths; colour is
 * kept for the two states that mean "this is being captured".
 */
/**
 * A QR code is dark ink on a light plate in every theme: camera scanners
 * expect it that way round, and an inverted code fails on many of them.
 */
export const QRColors = {
  plate: Palette.neutral[0],
  ink: Palette.neutral[1000],
} as const;

export const CameraColors = {
  stage: '#050609',
  surface: '#12141A',
  onStage: Palette.neutral[0],
  onStageMuted: 'rgba(255,255,255,0.64)',
  onStageFaint: 'rgba(255,255,255,0.4)',
  control: 'rgba(0,0,0,0.42)',
  controlActive: 'rgba(255,255,255,0.26)',
  hairline: 'rgba(255,255,255,0.16)',
  scrim: 'rgba(0,0,0,0.55)',
  mask: 'rgba(5,6,9,0.62)',
  recording: Palette.semantic.danger,
  live: '#FE2C55',
} as const;

/**
 * Verification badges. Each kind keeps one look in every theme — a badge
 * that changed colour with the theme would stop being recognisable, which is
 * the whole job of a badge. Same hues as the admin panel.
 *
 * from → to is the body's gradient, rim the light edge, ink the glyph.
 */
export const BadgeHues = {
  verified: { from: '#2F7BFF', to: '#38BDF8', rim: '#9EDCFF', ink: '#FFFFFF' },
  brand: { from: '#F59E0B', to: '#FCD34D', rim: '#FFF1B8', ink: '#2A1D00' },
  institution: { from: '#0FA37F', to: '#2DD4BF', rim: '#B5F5E3', ink: '#04302A' },
  official: { from: '#7C5CFF', to: '#A391FF', rim: '#38BDF8', ink: '#FFFFFF' },
} as const;

/**
 * The bowling game (`app/games/bowling.tsx`), a lit alley at night whatever the
 * app's theme is. Each cloth is a named African textile and is used whole:
 * ground first, then its threads, so the lane, wall, ball and pins match.
 */
export const BowlingColors = {
  stage: '#1A0E0A',
  panel: 'rgba(26,14,10,0.78)',
  panelActive: '#F2B632',
  onStage: '#FFF6E6',
  onStageMuted: 'rgba(255,246,230,0.72)',
  onActive: '#1A0E0A',
  hairline: 'rgba(255,246,230,0.18)',
  wood: '#C98A4B',
  pin: '#FFF6E6',
  cloths: {
    /** Angola: black ground, red, gold and white geometry. */
    samakaka: ['#17110F', '#C8201F', '#F2B632', '#FFF6E6'],
    /** Ghana: woven gold, green and red. */
    kente: ['#14120E', '#F0A81C', '#157A3C', '#C6251F'],
    /** Mali: mud-dyed brown with pale lines. */
    bogolan: ['#2B1710', '#E9D8B4', '#A4562A', '#D79A4E'],
  },
} as const;

export type BowlingCloth = keyof typeof BowlingColors.cloths;

export const Spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const Radii = {
  none: 0,
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  /** Bottom sheets and full-width dialogs. */
  xxl: 28,
  pill: 999,
} as const;

/**
 * A tight, native-feeling scale (roughly 1.2 between steps). Body is 16, the
 * size both platforms read at by default; the old 15/13/11 ladder was a step
 * small everywhere and flattened the hierarchy. Headings track slightly
 * negative, which system faces need at display sizes to stop looking loose.
 */
export const Typography = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: '700' as const, letterSpacing: -0.6 },
  h1: { fontSize: 26, lineHeight: 32, fontWeight: '700' as const, letterSpacing: -0.5 },
  h2: { fontSize: 21, lineHeight: 26, fontWeight: '700' as const, letterSpacing: -0.3 },
  h3: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const, letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' as const },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600' as const },
  /** Secondary lines in rows: message previews, settings values. */
  callout: { fontSize: 15, lineHeight: 20, fontWeight: '400' as const },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  /** Chips, segmented controls, section headers. */
  label: { fontSize: 13, lineHeight: 16, fontWeight: '600' as const },
  micro: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
} as const;

/** Fixed sizes shared across screens, so a row here matches a row there. */
export const Sizes = {
  /** Smallest comfortable touch target on both platforms. */
  hitTarget: 44,
  /** Header icon buttons. */
  iconButton: 40,
  /** Primary buttons and single-line text fields. */
  control: 52,
  /** Avatar in a conversation or contact list row. */
  listAvatar: 52,
  /** Avatar in a screen header. */
  headerAvatar: 36,
  /** Bottom navigation bar, excluding the home-indicator inset. */
  tabBar: 64,
} as const;

/** Elevation, kept soft: product UI should separate layers, not float them. */
export const Shadows = {
  sm: {
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
} as const;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
