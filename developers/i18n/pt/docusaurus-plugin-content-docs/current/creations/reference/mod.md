---
description: 'Tudo o que o @zwosocial/mod exporta: chat, ui, game, storage, net e device.'
title: 'Referência: @zwosocial/mod'
---

<!-- Made by scripts/gen-reference.ts. Change it in the code, and run "bun run gen:reference". -->

# `@zwosocial/mod`

Tudo o que um mod pode importar, módulo a módulo. O teu editor mostra as mesmas palavras quando apontas para um nome. Como se usa está nas [páginas dos mods](../mods/message.mdx).

## @zwosocial/mod/chat {#mod-chat}

A conversa em que o mod trabalha: mensagens, comandos, botões, e o que todos partilham.

### useChat {#usechat}

The same as `chat`, for a component: it is drawn again when somebody comes, goes or changes name.

```ts
function useChat(): Chat;
```

### ZwoError {#zwoerror}

What the app said no to. `code` says why: `denied` (the person, or a permission
that is not in the manifest), `limit` (too much, too often), `offline`, `unavailable`.

```ts
class ZwoError extends Error {
  readonly code: string;
  constructor(code: string, message: string);
}
```

### chat {#chat}

The chat that is open now.

```ts
const chat: Chat & {
  commands: {
    /** `/name` in this chat. Up to 32 letters, digits, `-` and `_`. */
    register(name: string, run: (e: CommandEvent) => unknown): void;
    register(name: string, about: {
      about?: Words;
      options?: readonly CommandOption[];
    }, run: (e: CommandEvent) => unknown): void;
  };
  composer: {
    /** A button in the "+" of the chat. */
    addButton(button: {
      id?: string;
      icon?: Icon;
      label?: Words;
      onPress: (e: {
        chat: Chat;
      }) => unknown;
    }): void;
    /**
     * Sees what this person wrote before it is sent, and may give back other words.
     * Needs the permission `message.compose`, which people think twice about.
     */
    transform(change: (text: string, chat: Chat) => string | null | undefined | Promise<string | null | undefined>): void;
    /** Puts words where the person writes. They send them, or not. */
    insert(text: string): void;
  };
  actions: {
    /** Something to do with a message, in the menu that opens on it. */
    add(action: {
      id?: string;
      icon?: Icon;
      label: Words;
      onPress: (e: {
        chat: Chat;
        message: Message;
      }) => unknown;
    }): void;
  };
  words: {
    /**
     * An effect when somebody writes one of these words. The app looks for them and
     * does it: the mod is not told, because it does not read messages.
     */
    on(words: readonly string[], effect: 'confetti' | 'shake' | {
      rain: string;
    }): void;
  };
  /** Something everybody in the chat has the same of. See `Shared`. */
  shared: typeof shared;
  on(when: When, run: (chat: Chat) => unknown): void;
};
```

### messages {#messages}

```ts
const messages: {
  /** A type of message of your own: how it is drawn in the chat, and what happens when it comes. */
  defineType<D extends Data = Data>(name: string, type: {
    render: (message: MessageOf<D>) => Node;
    /** What those who do not have the mod read, and what the list of chats and the notification say. */
    words?: (data: D) => Words;
    /** Once on each phone, when it arrives and the chat is open. The place for an effect. */
    onReceive?: (message: MessageOf<D>) => unknown;
  }): void;
};
```

### By {#by}

Who did something with what a chat shares, and when. Each action is given it.

```ts
type By = {
  /**
   * Who did it. The same on every phone. Their name is not here, because not every phone knows it: give it to the
   * action (`votes.add(chat.me.name)`), or look for the id in `chat.members` when you draw.
   */
  id: string;
  /** When, in milliseconds. The same on every phone. */
  at: number;
  /** From 0 to 1, the same on every phone, and nobody can know it before. Use it instead of `Math.random`. */
  random(): number;
};
```

### Shared {#shared}

Something that a whole chat shares: votes, a list, the pieces on a board. It
begins the same for everybody, and changes only through actions. Each action goes
sealed to everybody, the server says in which order, and every phone does the same
ones in the same order. So they all have the same thing, and nobody keeps it for
them.

```ts
type Shared<S, D> = {
  readonly [K in keyof D]: (...args: Args<D[K]>) => void;
} & {
  /** What it is now, in the chat that is open. */
  readonly state: S;
  /** The same in a component, which is drawn again when it changes. */
  use(): S;
};
```

### Person {#person}

```ts
type Person = {
  /** The same for this person every time, and only in this mod. */
  id: string;
  name: string;
  isMe: boolean;
};
```

### Words {#words}

The same words in the languages of Zwo, or one text for both.

```ts
type Words = string | {
  pt: string;
  en: string;
};
```

### Data {#data}

```ts
type Data = null | boolean | number | string | readonly Data[] | {
  readonly [key: string]: Data | undefined;
};
```

### Chat {#chat-type}

A chat, as a command or a button gets it.

```ts
type Chat = {
  readonly id: string;
  readonly kind: 'direct' | 'group';
  /** Known with the permission `chat.context`. */
  readonly name: string | null;
  /** Everybody in it, whoever uses this phone too. Without the permission `chat.context`, only them. */
  readonly members: readonly Person[];
  /** Whoever uses this phone. Their name is known with the permission `profile.basic`. */
  readonly me: Person | null;
  /** This person may write here. */
  readonly canSend: boolean;
  /**
   * Sends words, or a message of a type of yours (`messages.defineType`). It goes with
   * "via" and the name of the mod. `text` is what those who do not have the mod read.
   * It fails with a `ZwoError` when the person says no.
   */
  send(message: string | {
    type: string;
    data?: Data;
    text?: string;
  }): Promise<void>;
  openScreen(render: () => Node, options?: {
    title?: string;
  }): void;
  openSheet(render: () => Node, options?: {
    title?: string;
  }): void;
};
```

### CommandOption {#commandoption}

```ts
type CommandOption = {
  name: string;
  about?: Words;
  type?: 'text' | 'number' | 'person' | 'choice';
  required?: boolean;
  /** For `choice`. */
  options?: readonly {
    value: string;
    label: Words;
  }[];
};
```

### Message {#message}

A message, as the person who touched it gives it.

```ts
type Message = {
  id: string;
  text: string;
  from: Person;
  at: number;
  mine: boolean;
};
```

### MessageOf {#messageof}

```ts
type MessageOf<D> = {
  id: string;
  data: D;
  from: Person;
  mine: boolean;
  /** When it was sent, in milliseconds. */
  at: number;
};
```

### De que são feitos {#mod-chat-inside}

Aparecem nos tipos de cima, e não se exportam.

#### Action {#action}

```ts
type Action<S> = (state: S, by: By, ...args: never[]) => void;
```

#### Args {#args}

```ts
type Args<F> = F extends (state: never, by: never, ...args: infer A) => unknown ? A : never;
```

#### CommandEvent {#commandevent}

```ts
type CommandEvent = {
  chat: Chat; /** What was written after the name. */
  text: string;
  options: Record<string, string | number | Person | undefined>;
};
```

#### Key {#key}

Function components and hooks, as in React, for trees that somebody else draws.
What comes out is a list of small changes (`ops`), and the app applies them to
what it has on the screen:

  ['+', id, type, props]    there is a new node
  ['=', id, props]          these props of it changed; null takes one away
  ['>', id, [ids]]          these are its children now, in this order; 0 is the view
  ['-', [ids]]              these are gone, with everything inside them

A function in the props stays here. The app gets `true` in its place, and tells
when it is to be called.

```ts
type Key = string | number;
```

#### Kind {#kind}

```ts
type Kind = string | Component | Provider | typeof Fragment;
```

#### MARK {#mark}

```ts
const MARK: unique symbol;
```

#### Props {#props}

```ts
type Props = Record<string, unknown>;
```

#### Provider {#provider}

```ts
type Provider = {
  of: Context<unknown>;
};
```

#### shared {#shared-type}

```ts
function shared<S, D extends Record<string, Action<S>>>(name: string, kind: {
  start: S;
  do: D;
}): Shared<S, D>;
```

#### When {#when}

```ts
type When = 'open' | 'close';
```

## @zwosocial/mod/ui {#mod-ui}

O que se desenha: componentes, estilos, efeitos, perguntas e hooks.

### List {#list}

A list that scrolls. On the screen there is only what is seen, but each item counts for the 2,000 nodes of a view: of
something longer than a few hundred, show a part, and more when it is asked for.

```ts
function List<T>({ items, render, keyOf, empty, ...rest }: {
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
}): Node;
```

### createContext {#createcontext}

```ts
function createContext<T>(initial: T): Context<T>;
```

### Fragment {#fragment}

```ts
const Fragment: unique symbol;
```

### h {#h}

With the children as arguments: for whoever does not write JSX.

```ts
function h(type: Kind, props: Props | null, ...children: Node[]): Element;
```

### memo {#memo}

The same component, not drawn again while its props are the same.

```ts
function memo<P>(component: Component<P>, still?: (was: P, now: P) => boolean): Component<P>;
```

### useCallback {#usecallback}

```ts
const useCallback: <F extends (...args: never[]) => unknown>(f: F, deps: readonly unknown[]) => F;
```

### useContext {#usecontext}

```ts
function useContext<T>(context: Context<T>): T;
```

### useEffect {#useeffect}

Runs after everything was drawn, that of what is inside first. What it returns runs before the next time, and at the end.

```ts
function useEffect(run: () => void | (() => void), deps?: readonly unknown[]): void;
```

### useMemo {#usememo}

```ts
function useMemo<T>(make: () => T, deps: readonly unknown[]): T;
```

### useReducer {#usereducer}

```ts
function useReducer<S, A>(reduce: (state: S, action: A) => S, initial: S): [S, (action: A) => void];
```

### useRef {#useref}

```ts
function useRef<T>(initial: T): {
  current: T;
};
function useRef<T = undefined>(): {
  current: T | undefined;
};
```

### useState {#usestate}

```ts
function useState<T>(initial: T | (() => T)): [T, Setter<T>];
function useState<T = undefined>(): [T | undefined, Setter<T | undefined>];
```

### View {#view}

A box. Things go one under the other; with `direction: 'row'`, side by side.

```ts
const View: Component<Box & {
  onPress?: () => void;
  onLongPress?: () => void;
  /** What a screen reader says of it. Needed with `onPress` when there are no words inside. */
  label?: string;
}>;
```

### Row {#row}

Like `View`, side by side and centred, with some room between.

```ts
const Row: Component<Box & {
  onPress?: () => void;
  label?: string;
}>;
```

### Card {#card}

A surface of the app, with its corners and its room.

```ts
const Card: Component<Box & {
  onPress?: () => void;
  label?: string;
}>;
```

### ScrollView {#scrollview}

```ts
const ScrollView: Component<Box & {
  horizontal?: boolean;
}>;
```

### Text {#text}

```ts
const Text: Component<TextProps>;
```

### Button {#button}

```ts
const Button: Component<{
  label: string;
  onPress?: () => void;
  /** `main` for the one thing to do here, `danger` for what cannot be undone. */
  kind?: "main" | "plain" | "quiet" | "danger";
  icon?: Icon;
  disabled?: boolean;
  /** Something is on its way: it turns, and cannot be pressed. */
  busy?: boolean;
  style?: Style;
  key?: string | number;
}>;
```

### Input {#input}

```ts
const Input: Component<{
  /** With it, the input shows this and nothing else. */
  value?: string;
  /** What it begins with, when it keeps its own words. */
  start?: string;
  onChange?: (text: string) => void;
  onSubmit?: (text: string) => void;
  placeholder?: string;
  label?: string;
  kind?: "text" | "number" | "decimal" | "phone" | "email";
  /** This many lines at first. It grows. */
  lines?: number;
  max?: number;
  autoFocus?: boolean;
  disabled?: boolean;
  error?: string;
  style?: Style;
  key?: string | number;
}>;
```

### Switch {#switch}

```ts
const Switch: Component<{
  value: boolean;
  onChange?: (value: boolean) => void;
  label?: string;
  hint?: string;
  disabled?: boolean;
  key?: string | number;
}>;
```

### Slider {#slider}

```ts
const Slider: Component<{
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange?: (value: number) => void;
  /** When the finger leaves it. */
  onEnd?: (value: number) => void;
  label?: string;
  disabled?: boolean;
  style?: Style;
  key?: string | number;
}>;
```

### Choice {#choice}

One of a few, side by side.

```ts
const Choice: Component<{
  options: readonly {
    value: string;
    label: string;
    icon?: Icon;
  }[];
  value?: string;
  onChange?: (value: string) => void;
  label?: string;
  style?: Style;
  key?: string | number;
}>;
```

### Image {#image}

`src` is a file of `resources/`, or a picture that `camera.photo()` gave.

```ts
const Image: Component<{
  src: string;
  fit?: "cover" | "contain" | "fill";
  label?: string;
  onPress?: () => void;
  style?: Style;
  key?: string | number;
}>;
```

### Icon {#icon}

```ts
type Icon = 'add' | 'alarm' | 'arrow-back' | 'arrow-forward' | 'arrow-down' | 'arrow-up' | 'basket' | 'basketball' | 'bookmark' | 'bulb' | 'calendar' | 'camera' | 'card' | 'cart' | 'cash' | 'chatbubble' | 'checkmark' | 'checkmark-circle' | 'chevron-back' | 'chevron-down' | 'chevron-forward' | 'chevron-up' | 'close' | 'close-circle' | 'cloud' | 'color-palette' | 'copy' | 'create' | 'cube' | 'dice' | 'document' | 'ellipse' | 'ellipsis-horizontal' | 'eye' | 'eye-off' | 'film' | 'flag' | 'flame' | 'flash' | 'flower' | 'folder' | 'football' | 'game-controller' | 'gift' | 'globe' | 'grid' | 'hand-left' | 'happy' | 'heart' | 'help-circle' | 'home' | 'hourglass' | 'image' | 'infinite' | 'information-circle' | 'key' | 'language' | 'leaf' | 'link' | 'list' | 'location' | 'lock-closed' | 'map' | 'megaphone' | 'mic' | 'moon' | 'musical-notes' | 'notifications' | 'nutrition' | 'options' | 'paper-plane' | 'pause' | 'paw' | 'pencil' | 'people' | 'person' | 'pie-chart' | 'pin' | 'pizza' | 'planet' | 'play' | 'pricetag' | 'radio' | 'refresh' | 'remove' | 'restaurant' | 'ribbon' | 'rocket' | 'sad' | 'save' | 'school' | 'search' | 'send' | 'settings' | 'share' | 'shirt' | 'shuffle' | 'skull' | 'snow' | 'sparkles' | 'star' | 'stats-chart' | 'stop' | 'stopwatch' | 'sunny' | 'swap-horizontal' | 'thumbs-down' | 'thumbs-up' | 'thunderstorm' | 'ticket' | 'time' | 'timer' | 'today' | 'trash' | 'trophy' | 'umbrella' | 'videocam' | 'volume-high' | 'volume-mute' | 'walk' | 'wallet' | 'warning' | 'water' | 'wine';
const Icon: Component<{
  name: Icon;
  size?: number;
  color?: Color;
  label?: string;
  key?: string | number;
}>;
```

### Avatar {#avatar}

The face of somebody of the chat, from `chat.members` or from a message.

```ts
const Avatar: Component<{
  of: {
    id: string;
    name: string;
  };
  size?: number;
  key?: string | number;
}>;
```

### Name {#name}

The name of somebody, inside a `Text` or by itself. The app writes it, so it is right also when the mod may not know
names (`chat.context`) and `name` is empty: `<Text><Name of={from} /> shook the chat</Text>`.

```ts
const Name: Component<{
  of: {
    id: string;
    name: string;
  };
  key?: string | number;
}>;
```

### Progress {#progress}

From 0 to 1. Without a value, it only says that something is going on.

```ts
const Progress: Component<{
  value?: number;
  color?: Color;
  label?: string;
  style?: Style;
  key?: string | number;
}>;
```

### Spinner {#spinner}

```ts
const Spinner: Component<{
  size?: "small" | "large";
  key?: string | number;
}>;
```

### Divider {#divider}

```ts
const Divider: Component<{
  key?: string | number;
}>;
```

### Spacer {#spacer}

Pushes what is around it apart.

```ts
const Spacer: Component<{
  size?: number;
  key?: string | number;
}>;
```

### Animated {#animated}

A box that moves by itself to where `to` says, each time that it changes. The app does the moving, so it is always smooth.

```ts
const Animated: Component<Box & {
  /** Where it begins, when it appears. */
  from?: Moves;
  to?: Moves;
  /** `spring` if not said. In milliseconds, or like something soft. */
  how?: "spring" | "bounce" | number;
  delay?: number;
  /** Back and forth, for ever. */
  loop?: boolean;
  onEnd?: () => void;
}>;
```

### useTheme {#usetheme}

What the person uses now. A component that calls it is drawn again when it changes.

```ts
const useTheme: () => Theme;
```

### t {#t}

The words for the language of the person: `t({ pt: 'Olá', en: 'Hello' })`.

```ts
const t: (words: Words) => string;
```

### openScreen {#openscreen}

A page of its own, over the chat.

```ts
const openScreen: (render: () => Node, options?: {
  title?: string;
}) => void;
```

### openSheet {#opensheet}

A sheet that comes from below.

```ts
const openSheet: (render: () => Node, options?: {
  title?: string;
}) => void;
```

### close {#close}

Closes what this mod opened last.

```ts
const close: () => void;
```

### toast {#toast}

A line at the bottom that goes away by itself.

```ts
const toast: (text: string, kind?: "info" | "success" | "error") => void;
```

### confirm {#confirm}

```ts
const confirm: (question: {
  title: string;
  text?: string;
  yes?: string;
  no?: string;
  danger?: boolean;
}) => Promise<boolean>;
```

### effects {#effects}

Over the chat, for a moment. Needs the permission `chat.effects`.

```ts
const effects: {
  shake: (options?: {
    durationMs?: number;
  }) => void;
  confetti: (options?: {
    colors?: Color[];
  }) => void;
  /** One or a few emoji that fall over the chat. */
  rain: (emoji: string, options?: {
    durationMs?: number;
  }) => void;
  flash: (color?: Color) => void;
  /** A file of `resources/`, up to 5 seconds of it. */
  sound: (file: string, options?: {
    volume?: number;
  }) => void;
};
```

### haptic {#haptic}

What the finger feels.

```ts
const haptic: (kind?: "light" | "firm" | "win") => void;
```

### app {#app}

A place of its own in the list of mods, and behind "Open" on the page of this one.
Needs the permission `app.screens`.

```ts
const app: {
  addScreen: (id: string, screen: {
    title: Words;
    icon?: Icon;
    render: () => Node;
  }) => void;
};
```

### Component {#component}

```ts
type Component<P = Props> = (props: P) => Node;
```

### Context {#context}

```ts
type Context<T> = {
  Provider: Component<{
    value: T;
    children?: Node;
  }>;
  initial: T;
};
```

### Element {#element}

```ts
type Element = {
  readonly $: typeof MARK;
  type: Kind;
  props: Props;
  key: Key | null;
};
```

### Node {#node}

```ts
type Node = Element | string | number | boolean | null | undefined | readonly Node[];
```

### Setter {#setter}

```ts
type Setter<T> = (next: T | ((was: T) => T)) => void;
```

### Color {#color}

A colour of the theme, with how much of it if you want (`"primary/20"`), or `#rrggbb`.

```ts
type Color = ThemeColor | `${ThemeColor}/${number}` | `#${string}`;
```

### ThemeColor {#themecolor}

```ts
type ThemeColor = 'primary' | 'onPrimary' | 'text' | 'textSecondary' | 'textMuted' | 'background' | 'surface' | 'surfaceMuted' | 'surfaceElevated' | 'border' | 'divider' | 'success' | 'warning' | 'danger' | 'info';
```

### Size {#size}

Points, or a share of what is around it.

```ts
type Size = number | `${number}%`;
```

### Style {#style}

```ts
type Style = {
  flex?: number;
  direction?: 'row' | 'column';
  wrap?: boolean;
  gap?: number;
  align?: 'start' | 'center' | 'end' | 'stretch' | 'baseline';
  justify?: 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';
  alignSelf?: 'start' | 'center' | 'end' | 'stretch';
  padding?: number;
  paddingX?: number;
  paddingY?: number;
  paddingTop?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  paddingRight?: number;
  margin?: number;
  marginX?: number;
  marginY?: number;
  marginTop?: number;
  marginBottom?: number;
  marginLeft?: number;
  marginRight?: number;
  width?: Size;
  height?: Size;
  minWidth?: Size;
  minHeight?: Size;
  maxWidth?: Size;
  maxHeight?: Size;
  aspectRatio?: number;
  /** Over its brothers, held to the box around it by these sides. */
  position?: 'absolute';
  top?: Size;
  bottom?: Size;
  left?: Size;
  right?: Size;
  background?: Color;
  radius?: number;
  border?: number;
  borderColor?: Color;
  opacity?: number;
  /** What passes its edges is not seen. */
  clip?: boolean;
  x?: number;
  y?: number;
  scale?: number;
  rotate?: number;
};
```

### TextProps {#textprops}

```ts
type TextProps = {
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
```

### Theme {#theme}

```ts
type Theme = {
  dark: boolean;
  colors: Record<ThemeColor, string>;
  lang: 'pt' | 'en';
  calm: boolean;
  letters: number;
};
```

### De que são feitos {#mod-ui-inside}

Aparecem nos tipos de cima, e não se exportam.

#### Box {#box}

```ts
type Box = {
  style?: Style;
  children?: Node;
  key?: string | number;
};
```

#### Moves {#moves}

```ts
type Moves = {
  x?: number;
  y?: number;
  scale?: number;
  rotate?: number;
  opacity?: number;
};
```

## @zwosocial/mod/game {#mod-game}

Um canvas, imagens e sons, para jogos pequenos.

### image {#image-type}

A picture of `resources/`, ready to be drawn.

```ts
function image(name: string): Picture;
```

### sound {#sound}

A sound of `resources/`, or one that `mic.record()` gave.

```ts
function sound(name: string): Sound;
```

### Canvas {#canvas}

Draws many times a second, while it is on the screen.

```ts
const Canvas: Component<{
  onFrame: (ctx: Context2D, frame: Frame) => void;
  onTouch?: (touch: Touch) => void;
  /** Stands still, which saves battery. It is drawn once more each time that the component around it is. */
  paused?: boolean;
  /** What a screen reader says of it. */
  label?: string;
  style?: Style;
  key?: string | number;
}>;
```

### Context2D {#context2d}

The drawing of the web, without what a small game does not need.

```ts
class Context2D {
  readonly canvas: {
    width: number;
    height: number;
  };
  private looks;
  private kept;
  private size;
  private weight;
  constructor(canvas: {
    width: number;
    height: number;
  });
  /** Not for creators: every frame begins clean. */
  begin(): void;
  get fillStyle(): string | Gradient;
  set fillStyle(v: string | Gradient);
  get strokeStyle(): string | Gradient;
  set strokeStyle(v: string | Gradient);
  private paint;
  get lineWidth(): number;
  set lineWidth(v: number);
  get globalAlpha(): number;
  set globalAlpha(v: number);
  set lineCap(v: 'butt' | 'round' | 'square');
  set lineJoin(v: 'miter' | 'round' | 'bevel');
  set globalCompositeOperation(v: 'source-over' | 'lighter' | 'multiply' | 'screen' | 'destination-out' | 'overlay');
  /** Like `bold 24px sans-serif`. The letters are the ones of the app: only the size and the weight count. */
  get font(): string;
  set font(v: string);
  get textAlign(): Looks["textAlign"];
  set textAlign(v: Looks['textAlign']);
  get textBaseline(): Looks["textBaseline"];
  set textBaseline(v: Looks['textBaseline']);
  /** A soft shadow under what is drawn next. `null` takes it away. */
  setShadow(shadow: {
    color: string;
    blur: number;
    x?: number;
    y?: number;
  } | null): void;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  rotate(angle: number): void;
  scale(x: number, y: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
  bezierCurveTo(ax: number, ay: number, bx: number, by: number, x: number, y: number): void;
  arc(x: number, y: number, r: number, from: number, to: number, back?: boolean): void;
  ellipse(x: number, y: number, rx: number, ry: number, turn: number, from: number, to: number, back?: boolean): void;
  rect(x: number, y: number, w: number, h: number): void;
  roundRect(x: number, y: number, w: number, h: number, r?: number): void;
  closePath(): void;
  fill(): void;
  stroke(): void;
  clip(): void;
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): Gradient;
  createRadialGradient(x0: number, y0: number, r0: number, x: number, y: number, r: number): Gradient;
  drawImage(it: Picture, x: number, y: number): void;
  drawImage(it: Picture, x: number, y: number, w: number, h: number): void;
  drawImage(it: Picture, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number, most?: number): void;
  /** Close to how wide it will be. To centre words, `textAlign = 'center'` is exact. */
  measureText(text: string): {
    width: number;
  };
}
```

### now {#now}

Now, in milliseconds, for measuring.

```ts
const now: () => number;
```

### Picture {#picture}

```ts
type Picture = {
  readonly name: string;
  readonly width: number;
  readonly height: number;
};
```

### Sound {#sound-type}

```ts
type Sound = {
  play(options?: {
    volume?: number;
    rate?: number;
    loop?: boolean;
  }): void;
  stop(): void;
};
```

### Touch {#touch}

```ts
type Touch = {
  kind: 'down' | 'move' | 'up' | 'cancel'; /** Which finger. */
  id: number;
  x: number;
  y: number;
};
```

### Frame {#frame}

```ts
type Frame = {
  /** Seconds since the frame before: at most 0.05, so that nothing jumps after a pause. */
  dt: number;
  /** Seconds since the first one. */
  time: number;
  width: number;
  height: number;
};
```

### Gradient {#gradient}

```ts
type Gradient = {
  addColorStop(at: number, color: string): void;
};
```

### De que são feitos {#mod-game-inside}

Aparecem nos tipos de cima, e não se exportam.

#### Looks {#looks}

```ts
type Looks = {
  fillStyle: string | Gradient;
  strokeStyle: string | Gradient;
  lineWidth: number;
  globalAlpha: number;
  font: string;
  textAlign: 'left' | 'center' | 'right';
  textBaseline: 'alphabetic' | 'top' | 'middle' | 'bottom';
};
```

## @zwosocial/mod/storage {#mod-storage}

O que fica neste telemóvel.

### useStored {#usestored}

Like `useState`, and it is still there the next time. Every component that uses the same key shows the same.

```ts
function useStored<T>(key: string, initial: T): [T, Setter<T>];
```

### storage {#storage}

```ts
const storage: {
  /** What was kept, or `other`. */
  get<T>(key: string, other: T): T;
  set(key: string, value: unknown): void;
  remove(key: string): void;
  keys: () => string[];
  clear(): void;
};
```

## @zwosocial/mod/net {#mod-net}

Perguntar a um site.

### fetch {#fetch}

Up to 1 MB for each answer, and 30 a minute. Fails with a `ZwoError` when there is no network.

```ts
function fetch(url: string, { method, headers, body, json, query }?: Request): Promise<Answer>;
```

### Request {#request}

```ts
type Request = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  headers?: Record<string, string>;
  /** Text. For JSON, `json` is easier. */
  body?: string;
  json?: unknown;
  /** Added to the address: `{ q: 'Luanda' }` gives `?q=Luanda`. */
  query?: Record<string, string | number | boolean>;
};
```

### Answer {#answer}

```ts
type Answer = {
  readonly status: number;
  /** From 200 to 299. */
  readonly ok: boolean;
  readonly headers: Record<string, string>;
  text(): Promise<string>;
  json<T = unknown>(): Promise<T>;
};
```

## @zwosocial/mod/device {#mod-device}

Uma foto, uma gravação, uma posição.

### camera {#camera}

```ts
const camera: {
  /** Null when the person gives none. `src` goes in `<Image>`, and lasts while the mod is open. */
  photo: () => Promise<{
    src: string;
    width: number;
    height: number;
  } | null>;
};
```

### mic {#mic}

```ts
const mic: {
  /** `src` goes in `sound()`. */
  record: (options?: {
    seconds?: number;
  }) => Promise<{
    src: string;
    seconds: number;
  } | null>;
};
```

### location {#location}

```ts
const location: {
  now: () => Promise<{
    latitude: number;
    longitude: number; /** In metres. */
    accuracy: number;
  } | null>;
};
```

## @zwosocial/mod {#mod}

O que um compilador pede sozinho. Não precisas de nada disto.
