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

/** What darkens the page behind a sheet that comes up from the bottom. */
export const SheetColors = {
  shade: 'rgba(0,0,0,0.5)',
} as const;

/** The two colours a call lends to other screens. The call itself follows the theme: see `useLiveLook`. */
export const CallColors = {
  scrim: 'rgba(0,0,0,0.55)',
  speaking: Palette.semantic.success,
} as const;

/**
 * What belongs to the game and not to the theme (#260, #501): the colours of
 * the cards and the pieces, which are rules of the game, and the marks that
 * sit over somebody's camera. Everything else at a table (the ground, the
 * panels, the boards, the back of a card) comes from the theme, through
 * `tableColors` in data/play-theme.ts.
 *
 * Each force of Maka also has a shape (see components/play/drawings/cards.ts),
 * so nobody has to tell red from green to play.
 */
export const PlayColors = {
  paper: '#FAFAFF',
  ink: '#14121F',
  // Over a camera or a picture: names, clocks, cards left.
  scrim: 'rgba(11,9,20,0.62)',
  onScrim: '#FAFAFF',
  onScrimMuted: 'rgba(250,250,255,0.72)',
  clockLow: '#FF8A8A',
  lastMove: 'rgba(242,176,30,0.66)',
  check: 'rgba(222,63,72,0.75)',
  win: '#F2B01E',
  leave: '#E5484D',
  // The house gold and the ink on it. Gold is a ground or a mark, never the
  // colour of letters on something light.
  gold: '#FFB90F',
  goldInk: '#1B1026',
  /** The shadow a pulled cloth throws on what it covers. */
  clothShade: '#0E0A18',
  /** Of each seat, the same that a game gets for it (sdk/games/src/colors.ts): the face on the strip and the piece in the game are of one person. */
  seats: ['#7856E5', '#FE9E0E', '#599EFE', '#F85102', '#139987', '#E864C5', '#41CE84', '#A3503A'],
  /** What cards are printed on, and pale letters on cloth. */
  cardPaper: '#FFFCF6',
  /** The dark that Maka's knot, the black pieces and the outlines share. */
  violetInk: '#1B1026',
  // Maka's four forces: the face of the card, the shape large on it, and the
  // ink. Each has a shape of its own, so none is told by colour alone.
  force: {
    r: { face: '#FF3D73', shape: '#E8285F', ink: '#FFFCF6' },
    y: { face: '#FFBE1A', shape: '#F7A800', ink: '#1B1026' },
    g: { face: '#0FAE62', shape: '#089653', ink: '#FFFCF6' },
    b: { face: '#5B3DF5', shape: '#4A2FD1', ink: '#FFFCF6' },
  },
  /** Hélio, the founder who plays chess, and the flag he plays for. */
  helio: { light: '#F1EDFF', dark: '#5B3DF5', shade: '#150B3D', sun: '#FFBE1A' },
  // The chess pieces, by side: body, its shaded half, outline, trim, thread,
  // eye, the notch of a bishop, and the skin of the king and the queen.
  chessmen: {
    white: { body: '#FFFCF6', shade: '#E8D9CC', line: '#1B1026', trim: '#FFB90F', thread: '#D8291C', eye: '#1B1026', notch: '#1B1026', skin: '#94562F', blaze: '#E8D9CC' },
    black: { body: '#24143A', shade: '#160B26', line: '#160B26', trim: '#FFB90F', thread: '#FF3D73', eye: '#FFFCF6', notch: '#FFB90F', skin: '#5C2F1A', blaze: '#FFFCF6' },
  },
  // Bottle caps: metal side up for one player, cork side up for the other.
  cap: {
    metal: { lit: '#FFFFFF', dim: '#7C7F92', rim: '#5E6072', face: '#F7F8FC', steel: '#A9ACBC', glint: '#D3D6E1', glint2: '#C2C5D3', shade: '#8F92A5' },
    cork: { lit: '#A9A6BA', dim: '#3E3850', rim: '#241A33', face: '#E9A24B', shade: '#B96F22', pit: '#A85F1B' },
  },
  /** The cloth Não te irrites is played on, and the charcoal it is drawn with. */
  sack: { cloth: '#EAD9B8', thread: '#B99A68', fold: '#C7AB7B', coal: '#241F1C' },
  // The buttons of 4 in a row: pink with four holes, mother-of-pearl with two.
  sewn: {
    pink: { body: '#FF6FA5', edge: '#B92563', ring: '#D93F80', light: '#FFC1D8', hole: '#7A1040' },
    pearl: { body: '#FBF4EC', edge: '#A99BB5', ring: '#DCCFE0', light: '#FFFFFF', hole: '#5B4A6B', mint: '#CFEBDF', blush: '#FFD3E2' },
  },
  // The playing cards: two inks, the edge that tells one card from the next,
  // the ground behind a figure, and the skins, the hair and the gold of the figures.
  deck: {
    red: '#D3224A',
    black: '#1B1026',
    edge: '#D6CCDD',
    redGround: '#FCE9EC',
    blackGround: '#ECE8F2',
    skin: { J: '#8A4B28', Q: '#6E3A20', K: '#5C2F1A' },
    hair: '#1B1026',
    gold: '#FFB90F',
    pale: '#FFFCF6',
  },
  // The donkey of Burro.
  donkey: { coat: '#8E8798', shade: '#6F687B', muzzle: '#F1E9E4', inner: '#E9B7B9', line: '#1B1026' },
  /** A pin and a ball, where they are drawn flat. */
  /** The board of Ludo: the frame, the line between squares, and one where nobody is sent home. */
  ludo: { frame: '#8A4F2B', rim: '#5E3218', line: '#2B2140', safe: '#D9D2E3' },
  /** The side of the die that the light does not reach. */
  dieShade: '#BBAEC9',
  pin: { body: '#FFFCF6', shade: '#DED3E4', band: '#FF3D73', line: '#1B1026' },
  ball: { body: '#FFB90F', shade: '#DB8E00', band: '#FFFCF6', mark: '#1B1026', line: '#1B1026' },
  // Kota's cars, the blue and white vans that carry people in Luanda: one blue
  // as they are, five in other colours, each with a mark of its own on the door.
  van: {
    roof: '#FFFCF6', glass: '#2B2340', lamp: '#FFB90F', tyre: '#1B1026', hub: '#A9ACBC', line: '#1B1026', mark: '#FFFCF6',
    sides: ['#1677D2', '#FF3D73', '#089653', '#5B3DF5', '#B4530A', '#4A4458'],
    people: '#94562F',
  },
  /** A zimbo, the shell that was money. */
  shell: { body: '#FFF3DC', shade: '#E9CFA3', slit: '#7A4A1E', line: '#1B1026' },
  /** A sheet at a table under Liquid, where the theme's own is glass. */
  sheet: { light: '#FFFFFF', dark: '#1E1A2C' },
  // A game's one flat colour, under white letters. Only for a message that an
  // app without these games shows: here a game takes the theme's colours.
  flat: { maka: '#8A5A00', burro: '#7A2E4D', sueca: '#31506E', ludo: '#4F6112', irrites: '#7A3B12', life: '#7B2D4F', chess: '#A93F22', checkers: '#0B4F5C', connect4: '#1B3FA8', bowling: '#5A2A8C', truths: '#067A44' },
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
 * What an effect of the camera draws over a video (data/effect-sheets). One
 * look in every theme: it is part of the video, and whoever watches may have
 * another. The words are on grounds of their own, since what is behind them
 * can be anything.
 */
export const EffectColors = {
  line: Palette.neutral[0],
  /** A stop still to come, and the ground of its label. */
  ground: 'rgba(11,11,16,0.72)',
  onGround: Palette.neutral[0],
  /** A stop that was answered, and the ring it stops in. */
  lit: Palette.brand[600],
  onLit: Palette.neutral[0],
  ring: Palette.brand[400],
  answer: Palette.neutral[0],
  onAnswer: Palette.neutral[900],
  card: 'rgba(11,11,16,0.82)',
  cardTitle: Palette.brand[300],
  cardLabel: Palette.neutral[300],
  shadow: 'rgba(0,0,0,0.45)',
  /** Over the video while an answer comes out. The server darkens to the same. */
  shade: '#000000',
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
 * The cards that introduce the app and what is new in it (components/intro).
 * Each card has a colour of its own, the same in every theme, like a badge:
 * `from` is also the ground of its button, with `ink` on it at 4.5:1 or more.
 */
export const IntroHues = {
  hello: { from: Palette.brand[600], to: Palette.brand[400], ink: Palette.neutral[0] },
  private: { from: '#0A7C60', to: '#2DD4BF', ink: Palette.neutral[0] },
  stories: { from: '#CF2068', to: '#FF9A62', ink: Palette.neutral[0] },
  play: { from: '#FFB90F', to: '#FFE08A', ink: '#1B1026' },
  safe: { from: '#1D5FE0', to: '#38BDF8', ink: Palette.neutral[0] },
  layout: { from: '#8B35D6', to: '#FF7AC6', ink: Palette.neutral[0] },
  gif: { from: '#BF3F0B', to: '#FFB26B', ink: Palette.neutral[0] },
  seals: { from: '#1F6BEB', to: BadgeHues.verified.to, ink: Palette.neutral[0] },
} as const;

/** The little pictures drawn on those cards: a sky and its light, two hills, a figure. */
export const IntroPictures = {
  dusk: { sky: '#5B3DF5', glow: '#FF8F6B', sun: '#FFE1A8', far: '#7A2F8F', near: '#3A1D5C' },
  sea: { sky: '#0EA5E9', glow: '#BDF0FF', sun: '#FFFFFF', far: '#1287B8', near: '#0B4F78' },
  field: { sky: '#FFC94D', glow: '#FFF0C2', sun: '#FF7A45', far: '#3FA66B', near: '#1F6B4A' },
  person: { sky: '#FF6FA5', glow: '#FFD0E2', skin: '#6E3A20', hair: '#1B1026', cloth: '#FFB90F' },
} as const;

/**
 * The bowling game (`app/games/bowling.tsx`). Its lane, pins and ball take the
 * theme's own colours (`data/bowling/paint.ts`); what is here is only for the
 * person who dresses their ball in a cloth, each a named African textile: the
 * resin first, then the ground of its one woven band and the band's threads.
 */
export const BowlingColors = {
  balls: {
    /** Angola: red, with black, white and gold geometry. */
    samakaka: ['#C8201F', '#17110F', '#FFF6E6', '#F2B632'],
    /** Ghana: woven gold, green and red. */
    kente: ['#E39A12', '#14120E', '#F0A81C', '#1F9A4E'],
    /** Mali: mud-dyed brown with pale lines. */
    bogolan: ['#8E4A24', '#2B1710', '#E9D8B4', '#D79A4E'],
  },
} as const;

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
  /** The name of a tab, at the top of it: the first thing that is seen. */
  title: { fontSize: 34, lineHeight: 41, fontWeight: '800' as const, letterSpacing: -0.9 },
  display: { fontSize: 30, lineHeight: 36, fontWeight: '700' as const, letterSpacing: -0.6 },
  h1: { fontSize: 26, lineHeight: 32, fontWeight: '700' as const, letterSpacing: -0.5 },
  h2: { fontSize: 21, lineHeight: 26, fontWeight: '700' as const, letterSpacing: -0.3 },
  h3: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const, letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' as const },
  /** Who a row is about. */
  name: { fontSize: 17, lineHeight: 22, fontWeight: '700' as const, letterSpacing: -0.2 },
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
  listAvatar: 56,
  /** A face in the row of stories, inside its ring. */
  storyFace: 80,
  /** Avatar in a screen header. */
  headerAvatar: 44,
  /** Bottom navigation bar, excluding the home-indicator inset. */
  tabBar: 64,
} as const;

/** Elevation, kept soft: product UI should separate layers, not float them. */
export const Shadows = {
  /** What floats over a list: wide and soft, so that it stands off the page and draws no edge. */
  float: { boxShadow: '0px 6px 24px rgba(16, 18, 32, 0.14), 0px 1px 3px rgba(16, 18, 32, 0.08)' },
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
