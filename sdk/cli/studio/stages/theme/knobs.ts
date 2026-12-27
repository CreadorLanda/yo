import type { ChatChrome, ThemeLayout, ThemeTokens } from '@/data/theme-model';

/**
 * What the panel offers to change. Only what the app reads when it draws: the
 * format has a few more, and a knob that does nothing would be a lie. A test
 * looks each one up in the code of the app.
 */
type Is = { layout: ThemeLayout; chat: ChatChrome };
export type Knob = { key: keyof ThemeLayout } & (
  { kind: 'slide'; step: number; as: 'px' | '%' | '×' } | { kind: 'pick'; of: readonly string[] } | { kind: 'turn' }
) & {
    /** When it changes something: the length of a shadow that there is not does nothing. */
    when?: (is: Is) => boolean;
  };

const round = ({ layout }: Is) => layout.bubbleShape === 'tail' || layout.bubbleShape === 'rounded';

export const SHAPES: readonly { id: 'bubbles' | 'letters' | 'chat' | 'write' | 'back' | 'home' | 'icons' | 'feel'; knobs: readonly Knob[] }[] = [
  {
    id: 'bubbles',
    knobs: [
      { key: 'bubbleShape', kind: 'pick', of: ['tail', 'rounded', 'pill', 'square'] },
      { key: 'bubbleRadius', kind: 'slide', step: 1, as: 'px', when: round },
      { key: 'showTails', kind: 'turn', when: ({ layout }) => layout.bubbleShape === 'tail' },
      { key: 'myBubbleSide', kind: 'pick', of: ['left', 'right'] },
      { key: 'density', kind: 'pick', of: ['compact', 'cozy', 'roomy'] },
      { key: 'bubblePaddingH', kind: 'slide', step: 1, as: 'px' },
      { key: 'bubblePaddingV', kind: 'slide', step: 1, as: 'px' },
      { key: 'fullWidthBubbles', kind: 'turn' },
      { key: 'bubbleMaxWidth', kind: 'slide', step: 1, as: '%', when: ({ layout }) => !layout.fullWidthBubbles },
      { key: 'gapAfterGroup', kind: 'slide', step: 1, as: 'px' },
      { key: 'bubbleShadow', kind: 'turn' },
      { key: 'bubbleShadowStrength', kind: 'slide', step: 0.05, as: '×', when: ({ layout }) => layout.bubbleShadow },
      { key: 'dimIncoming', kind: 'turn' },
    ],
  },
  {
    id: 'letters',
    knobs: [
      { key: 'fontFamily', kind: 'pick', of: ['system', 'inter', 'nunito', 'lora', 'space', 'jetbrains'] },
      { key: 'fontScale', kind: 'slide', step: 0.05, as: '×' },
      { key: 'letterSpacing', kind: 'slide', step: 0.1, as: 'px' },
      { key: 'lineHeightExtra', kind: 'slide', step: 1, as: 'px' },
      { key: 'boldOutgoing', kind: 'turn' },
      { key: 'groupSenderBold', kind: 'turn' },
      { key: 'linkUnderline', kind: 'turn' },
      { key: 'metaSize', kind: 'slide', step: 1, as: 'px' },
      { key: 'largeTimestamps', kind: 'turn' },
      { key: 'emojiScale', kind: 'slide', step: 0.05, as: '×' },
      { key: 'reactionScale', kind: 'slide', step: 0.05, as: '×' },
    ],
  },
  {
    id: 'chat',
    knobs: [
      { key: 'avatarPosition', kind: 'pick', of: ['left', 'right', 'hidden'] },
      { key: 'timestampInside', kind: 'turn' },
      { key: 'replyStyle', kind: 'pick', of: ['quote', 'bar', 'minimal'] },
      { key: 'datePillStyle', kind: 'pick', of: ['pill', 'text', 'hidden'] },
      { key: 'centerDatePills', kind: 'turn', when: ({ layout }) => layout.datePillStyle !== 'hidden' },
      { key: 'systemMsgStyle', kind: 'pick', of: ['pill', 'plain'] },
      { key: 'showTypingDots', kind: 'turn' },
      { key: 'showHeaderBorder', kind: 'turn' },
    ],
  },
  {
    id: 'write',
    knobs: [
      { key: 'composerStyle', kind: 'pick', of: ['rounded', 'flat'] },
      { key: 'inputRadius', kind: 'slide', step: 1, as: 'px' },
      { key: 'sendButtonStyle', kind: 'pick', of: ['circle', 'pill', 'icon'] },
      { key: 'attachSide', kind: 'pick', of: ['left', 'right'] },
    ],
  },
  {
    id: 'back',
    knobs: [
      { key: 'wallpaperAnimation', kind: 'pick', of: ['none', 'aurora', 'drift', 'pulse', 'liquid'] },
      { key: 'wallpaperDim', kind: 'slide', step: 5, as: '%', when: ({ chat }) => !!chat.wallpaperImage },
      { key: 'wallpaperBlur', kind: 'turn', when: ({ chat }) => !!chat.wallpaperImage },
      { key: 'glassChrome', kind: 'turn' },
      { key: 'glassIntensity', kind: 'slide', step: 5, as: '%', when: ({ layout }) => layout.glassChrome },
      { key: 'amoledBlack', kind: 'turn' },
    ],
  },
  {
    id: 'home',
    knobs: [
      {
        key: 'headerStyle',
        kind: 'pick',
        of: ['minimal', 'brand', 'colored'],
        when: ({ layout }) => !(layout.glassChrome && layout.wallpaperAnimation === 'liquid'),
      },
      { key: 'tabBarPosition', kind: 'pick', of: ['top', 'bottom'] },
      { key: 'tabBarLabels', kind: 'pick', of: ['both', 'icons', 'labels'] },
      { key: 'listAvatarSize', kind: 'slide', step: 2, as: 'px' },
      { key: 'unreadBadgeStyle', kind: 'pick', of: ['count', 'dot', 'none'] },
      { key: 'showOnlineDot', kind: 'turn' },
    ],
  },
  {
    id: 'icons',
    knobs: [
      { key: 'iconSet', kind: 'pick', of: ['outline', 'filled', 'sharp', 'material'] },
      { key: 'iconScale', kind: 'slide', step: 0.05, as: '×' },
    ],
  },
  {
    // These are felt with a hand on a phone, and not seen here.
    id: 'feel',
    knobs: [
      { key: 'swipeReply', kind: 'turn' },
      { key: 'hapticsOnReact', kind: 'turn' },
      { key: 'selectionHighlight', kind: 'turn' },
      { key: 'selectionCheckSide', kind: 'pick', of: ['left', 'right'] },
    ],
  },
];

export type Colour =
  { part: 'tokens'; key: keyof ThemeTokens; when?: (is: Is) => boolean } | { part: 'chat'; key: keyof ChatChrome; when?: (is: Is) => boolean };
const app = (key: keyof ThemeTokens): Colour => ({ part: 'tokens', key });
const chat = (key: keyof ChatChrome, when?: (is: Is) => boolean): Colour => ({ part: 'chat', key, when });

export const COLOURS: readonly { id: 'main' | 'grounds' | 'inks' | 'chat' | 'signs'; colours: readonly Colour[] }[] = [
  { id: 'main', colours: [app('primary'), app('onPrimary')] },
  { id: 'grounds', colours: [app('background'), app('surface'), app('surfaceElevated'), app('surfaceMuted'), app('border'), app('divider')] },
  { id: 'inks', colours: [app('text'), app('textSecondary'), app('textMuted')] },
  {
    id: 'chat',
    colours: [
      chat('wallpaper'),
      chat('bubbleMine'),
      chat('textMine'),
      chat('metaMine'),
      chat('bubbleTheirs'),
      chat('textTheirs'),
      chat('metaTheirs'),
      chat('datePillBg', ({ layout }) => layout.datePillStyle === 'pill'),
      chat('datePillText', ({ layout }) => layout.datePillStyle !== 'hidden'),
      chat('systemBg'),
      chat('systemText'),
      chat('inputBg'),
      chat('composerBg', ({ layout }) => layout.composerStyle === 'flat'),
      chat('selectionBg'),
      chat('linkMine'),
      chat('linkTheirs'),
      chat('headerBg'),
      chat('headerFg'),
      chat('sendBtnBg'),
      chat('replyBarBg'),
      chat('replyBarAccent'),
      chat('typingDot', ({ layout }) => layout.showTypingDots),
      chat('unreadBadge', ({ layout }) => layout.unreadBadgeStyle !== 'none'),
    ],
  },
  { id: 'signs', colours: [app('success'), app('warning'), app('danger'), app('info')] },
];
