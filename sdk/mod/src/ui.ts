/**
 * What a mod draws with. The app draws all of it with its own pieces, in the theme
 * of the person: without a single style it already looks like Zwo.
 */
import { ask, tell } from './runtime/app';
import { here, useHere, type Words } from './runtime/here';
import { screens, sheets } from './runtime/views';
import type { Component, Node } from './runtime/tree';

export {
  createContext, Fragment, h, memo, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState,
  type Component, type Context, type Element, type Node, type Setter,
} from './runtime/tree';
export type { Words } from './runtime/here';

/** A colour of the theme, with how much of it if you want (`"primary/20"`), or `#rrggbb`. */
export type Color = ThemeColor | `${ThemeColor}/${number}` | `#${string}`;
export type ThemeColor =
  | 'primary' | 'onPrimary' | 'text' | 'textSecondary' | 'textMuted'
  | 'background' | 'surface' | 'surfaceMuted' | 'surfaceElevated' | 'border' | 'divider'
  | 'success' | 'warning' | 'danger' | 'info';

/** Points, or a share of what is around it. */
export type Size = number | `${number}%`;

export type Style = {
  flex?: number;
  direction?: 'row' | 'column';
  wrap?: boolean;
  gap?: number;
  align?: 'start' | 'center' | 'end' | 'stretch' | 'baseline';
  justify?: 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';
  alignSelf?: 'start' | 'center' | 'end' | 'stretch';
  padding?: number; paddingX?: number; paddingY?: number; paddingTop?: number; paddingBottom?: number; paddingLeft?: number; paddingRight?: number;
  margin?: number; marginX?: number; marginY?: number; marginTop?: number; marginBottom?: number; marginLeft?: number; marginRight?: number;
  width?: Size; height?: Size; minWidth?: Size; minHeight?: Size; maxWidth?: Size; maxHeight?: Size;
  aspectRatio?: number;
  /** Over its brothers, held to the box around it by these sides. */
  position?: 'absolute';
  top?: Size; bottom?: Size; left?: Size; right?: Size;
  background?: Color;
  radius?: number;
  border?: number;
  borderColor?: Color;
  opacity?: number;
  /** What passes its edges is not seen. */
  clip?: boolean;
  x?: number; y?: number; scale?: number; rotate?: number;
};

type Box = { style?: Style; children?: Node; key?: string | number };

/** A box. Things go one under the other; with `direction: 'row'`, side by side. */
export const View = 'View' as unknown as Component<Box & {
  onPress?: () => void;
  onLongPress?: () => void;
  /** What a screen reader says of it. Needed with `onPress` when there are no words inside. */
  label?: string;
}>;

/** Like `View`, side by side and centred, with some room between. */
export const Row = 'Row' as unknown as Component<Box & { onPress?: () => void; label?: string }>;

/** A surface of the app, with its corners and its room. */
export const Card = 'Card' as unknown as Component<Box & { onPress?: () => void; label?: string }>;

export const ScrollView = 'ScrollView' as unknown as Component<Box & { horizontal?: boolean }>;

export type TextProps = {
  children?: Node;
  key?: string | number;
  /** `body` if not said. */
  kind?: 'title' | 'heading' | 'body' | 'label' | 'caption';
  weight?: 'regular' | 'medium' | 'bold';
  size?: number;
  color?: Color;
  align?: 'left' | 'center' | 'right';
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  /** At most this many lines, and then three dots. */
  lines?: number;
  style?: Style;
};
export const Text = 'Text' as unknown as Component<TextProps>;

export const Button = 'Button' as unknown as Component<{
  label: string;
  onPress?: () => void;
  /** `main` for the one thing to do here, `danger` for what cannot be undone. */
  kind?: 'main' | 'plain' | 'quiet' | 'danger';
  icon?: Icon;
  disabled?: boolean;
  /** Something is on its way: it turns, and cannot be pressed. */
  busy?: boolean;
  style?: Style;
  key?: string | number;
}>;

export const Input = 'Input' as unknown as Component<{
  /** With it, the input shows this and nothing else. */
  value?: string;
  /** What it begins with, when it keeps its own words. */
  start?: string;
  onChange?: (text: string) => void;
  onSubmit?: (text: string) => void;
  placeholder?: string;
  label?: string;
  kind?: 'text' | 'number' | 'decimal' | 'phone' | 'email';
  /** This many lines at first. It grows. */
  lines?: number;
  max?: number;
  autoFocus?: boolean;
  disabled?: boolean;
  error?: string;
  style?: Style;
  key?: string | number;
}>;

export const Switch = 'Switch' as unknown as Component<{ value: boolean; onChange?: (value: boolean) => void; label?: string; hint?: string; disabled?: boolean; key?: string | number }>;

export const Slider = 'Slider' as unknown as Component<{
  value: number; min?: number; max?: number; step?: number;
  onChange?: (value: number) => void;
  /** When the finger leaves it. */
  onEnd?: (value: number) => void;
  label?: string; disabled?: boolean; style?: Style; key?: string | number;
}>;

/** One of a few, side by side. */
export const Choice = 'Choice' as unknown as Component<{ options: readonly { value: string; label: string; icon?: Icon }[]; value?: string; onChange?: (value: string) => void; label?: string; style?: Style; key?: string | number }>;

/** `src` is a file of `resources/`, or a picture that `camera.photo()` gave. */
export const Image = 'Image' as unknown as Component<{ src: string; fit?: 'cover' | 'contain' | 'fill'; label?: string; onPress?: () => void; style?: Style; key?: string | number }>;

export type Icon =
  | 'add' | 'alarm' | 'arrow-back' | 'arrow-forward' | 'arrow-down' | 'arrow-up' | 'basket' | 'basketball' | 'bookmark' | 'bulb' | 'calendar' | 'camera' | 'card' | 'cart' | 'cash'
  | 'chatbubble' | 'checkmark' | 'checkmark-circle' | 'chevron-back' | 'chevron-down' | 'chevron-forward' | 'chevron-up' | 'close' | 'close-circle' | 'cloud' | 'color-palette' | 'copy' | 'create'
  | 'cube' | 'dice' | 'document' | 'ellipse' | 'ellipsis-horizontal' | 'eye' | 'eye-off' | 'film' | 'flag' | 'flame' | 'flash' | 'flower' | 'folder' | 'football' | 'game-controller' | 'gift' | 'globe'
  | 'grid' | 'hand-left' | 'happy' | 'heart' | 'help-circle' | 'home' | 'hourglass' | 'image' | 'infinite' | 'information-circle' | 'key' | 'language' | 'leaf' | 'link' | 'list' | 'location' | 'lock-closed'
  | 'map' | 'megaphone' | 'mic' | 'moon' | 'musical-notes' | 'notifications' | 'nutrition' | 'options' | 'paper-plane' | 'pause' | 'paw' | 'pencil' | 'people' | 'person' | 'pie-chart' | 'pin' | 'pizza'
  | 'planet' | 'play' | 'pricetag' | 'radio' | 'refresh' | 'remove' | 'restaurant' | 'ribbon' | 'rocket' | 'sad' | 'save' | 'school' | 'search' | 'send' | 'settings' | 'share' | 'shirt' | 'shuffle'
  | 'skull' | 'snow' | 'sparkles' | 'star' | 'stats-chart' | 'stop' | 'stopwatch' | 'sunny' | 'swap-horizontal' | 'thumbs-down' | 'thumbs-up' | 'thunderstorm' | 'ticket' | 'time' | 'timer' | 'today'
  | 'trash' | 'trophy' | 'umbrella' | 'videocam' | 'volume-high' | 'volume-mute' | 'walk' | 'wallet' | 'warning' | 'water' | 'wine';
export const Icon = 'Icon' as unknown as Component<{ name: Icon; size?: number; color?: Color; label?: string; key?: string | number }>;

/** The face of somebody of the chat, from `chat.members` or from a message. */
export const Avatar = 'Avatar' as unknown as Component<{ of: { id: string; name: string }; size?: number; key?: string | number }>;

/**
 * The name of somebody, inside a `Text` or by itself. The app writes it, so it is right also when the mod may not know
 * names (`chat.context`) and `name` is empty: `<Text><Name of={from} /> shook the chat</Text>`.
 */
export const Name = 'Name' as unknown as Component<{ of: { id: string; name: string }; key?: string | number }>;

/** From 0 to 1. Without a value, it only says that something is going on. */
export const Progress = 'Progress' as unknown as Component<{ value?: number; color?: Color; label?: string; style?: Style; key?: string | number }>;
export const Spinner = 'Spinner' as unknown as Component<{ size?: 'small' | 'large'; key?: string | number }>;
export const Divider = 'Divider' as unknown as Component<{ key?: string | number }>;
/** Pushes what is around it apart. */
export const Spacer = 'Spacer' as unknown as Component<{ size?: number; key?: string | number }>;

type Moves = { x?: number; y?: number; scale?: number; rotate?: number; opacity?: number };
/** A box that moves by itself to where `to` says, each time that it changes. The app does the moving, so it is always smooth. */
export const Animated = 'Animated' as unknown as Component<Box & {
  /** Where it begins, when it appears. */
  from?: Moves;
  to?: Moves;
  /** `spring` if not said. In milliseconds, or like something soft. */
  how?: 'spring' | 'bounce' | number;
  delay?: number;
  /** Back and forth, for ever. */
  loop?: boolean;
  onEnd?: () => void;
}>;

/**
 * A list that scrolls. On the screen there is only what is seen, but each item counts for the 2,000 nodes of a view: of
 * something longer than a few hundred, show a part, and more when it is asked for.
 */
export function List<T>({ items, render, keyOf, empty, ...rest }: {
  items: readonly T[];
  render: (item: T, index: number) => Node;
  /** What tells one from another, so that they keep their place. Their place in the list, if not said. */
  keyOf?: (item: T, index: number) => string | number;
  /** What is shown when there is nothing. */
  empty?: Node;
  style?: Style;
  gap?: number;
  /** Pulled down from the top. */
  onRefresh?: () => void;
  key?: string | number;
}): Node {
  if (!items.length && empty !== undefined) return empty;
  return jsx('List', { ...rest, children: items.map((item, i) => jsx(Fragment, { children: render(item, i) }, keyOf ? keyOf(item, i) : i)) });
}

import { Fragment, jsx } from './runtime/tree';

export type Theme = { dark: boolean; colors: Record<ThemeColor, string>; lang: 'pt' | 'en'; calm: boolean; letters: number };
/** What the person uses now. A component that calls it is drawn again when it changes. */
export const useTheme = (): Theme => useHere().look;

/** The words for the language of the person: `t({ pt: 'Olá', en: 'Hello' })`. */
export const t = (words: Words): string => (typeof words === 'string' ? words : words[here.look.lang] ?? words.en);

/** A page of its own, over the chat. */
export const openScreen = (render: () => Node, options: { title?: string } = {}): void => void screens.open(render, options);
/** A sheet that comes from below. */
export const openSheet = (render: () => Node, options: { title?: string } = {}): void => void sheets.open(render, options);
/** Closes what this mod opened last. */
export const close = (): void => tell('close');

/** A line at the bottom that goes away by itself. */
export const toast = (text: string, kind: 'info' | 'success' | 'error' = 'info'): void => tell('toast', String(text), kind);
export const confirm = (question: { title: string; text?: string; yes?: string; no?: string; danger?: boolean }): Promise<boolean> => ask('confirm', question);

/** Over the chat, for a moment. Needs the permission `chat.effects`. */
export const effects = {
  shake: (options: { durationMs?: number } = {}): void => tell('effect', 'shake', options),
  confetti: (options: { colors?: Color[] } = {}): void => tell('effect', 'confetti', options),
  /** One or a few emoji that fall over the chat. */
  rain: (emoji: string, options: { durationMs?: number } = {}): void => tell('effect', 'rain', { ...options, emoji }),
  flash: (color: Color = 'primary'): void => tell('effect', 'flash', { color }),
  /** A file of `resources/`, up to 5 seconds of it. */
  sound: (file: string, options: { volume?: number } = {}): void => tell('effect', 'sound', { ...options, file }),
};
/** What the finger feels. */
export const haptic = (kind: 'light' | 'firm' | 'win' = 'light'): void => tell('haptic', kind);

/**
 * A place of its own in the list of mods, and behind "Open" on the page of this one.
 * Needs the permission `app.screens`.
 */
export const app = {
  addScreen: (id: string, screen: { title: Words; icon?: Icon; render: () => Node }): void => screens.add(id, screen),
};
