# ZwoSocial — Design System

> Single source of truth for visual language across mobile, web and desktop.

The design language is **clean, calm and trustworthy**: neutral chrome, a confident violet primary action, and vivid accents reserved for avatars / status / reactions. The interface should feel familiar to anyone fluent in WhatsApp, Telegram or Signal, then a notch more precise: one type scale, one control height, one shape per kind of control.

Tokens live in [`mobile/constants/theme.ts`](../../mobile/constants/theme.ts). This document is the human-readable companion — keep them in sync.

---

## 1. Color Palette

### 1.1 Brand (Violet)

The primary action color. Used for CTAs, links, focused inputs, the active tab indicator, and selection.

| Token | Hex | Usage |
|---|---|---|
| `brand.50`  | `#F2EFFF` | Subtle tinted backgrounds, hovered surfaces |
| `brand.100` | `#E6E0FF` | Soft chips, pressed-state highlights |
| `brand.200` | `#CEC2FF` | Disabled primary, dividers in branded sections |
| `brand.300` | `#B3A2FF` | Decorative accents |
| `brand.400` | `#9680FF` | **Dark-mode primary** |
| `brand.500` | `#7A5CFF` | Decorative only — fails contrast as a primary |
| `brand.600` | `#5B3DF5` | **Light-mode primary — CTA, links, focus ring** |
| `brand.700` | `#4A2FD1` | Hover / pressed primary |
| `brand.800` | `#3B26A6` | Headings on tinted backgrounds |
| `brand.900` | `#2E1F7D` | High-emphasis text on brand surfaces |

The hue comes from the logo: a Z in a speech bubble whose gradient runs
`#8C6EFF` → `#5235F0`.

Two shades carry the brand, not one, and neither is lifted from the gradient.
Measured against WCAG, the bubble's midpoint `#6F52F8` scores 4.95:1 with white
text and 3.87:1 on the dark background — it scrapes through in light mode and
fails in dark. `600` gives 6.12:1 with white text and 5.80:1 on the light
background; `400` gives 6.23:1 on dark. Same hue as the logo, moved for
legibility.

### 1.2 Neutral (Greys)

Backgrounds, surfaces, text and borders. The ramp carries a trace of the
brand hue (chroma well under 0.01), so the violet primary sits *in* the
interface rather than on top of a blue-grey one borrowed from somewhere else.

| Token | Hex | Usage |
|---|---|---|
| `neutral.0`    | `#FFFFFF` | Surface (cards, sheets, bottom bar) |
| `neutral.50`   | `#F8F8FB` | App background (light) |
| `neutral.100`  | `#F1F1F6` | Muted surface: chips, search fields, pressed rows |
| `neutral.200`  | `#E6E6EE` | Borders, dividers |
| `neutral.300`  | `#D2D2DD` | Disabled borders, skeleton |
| `neutral.400`  | `#8E8EA0` | Muted text, timestamps |
| `neutral.500`  | `#686879` | Secondary text, icon default |
| `neutral.600`  | `#4B4B5A` | Body emphasis |
| `neutral.700`  | `#363643` | Strong body text |
| `neutral.800`  | `#23232E` | Headings |
| `neutral.900`  | `#15151D` | Primary text |
| `neutral.1000` | `#0B0B10` | Deepest ground |

### 1.3 Accents

Reserved for **expressive surfaces**: avatar fills, reactions, sticker frames, badges, story rings. Never use accents for primary actions.

| Token | Hex |
|---|---|
| `accent.yellow` | `#FFD93D` |
| `accent.red`    | `#FF5A5F` |
| `accent.green`  | `#4ADE80` |
| `accent.pink`   | `#FF6FB5` |
| `accent.teal`   | `#22D3EE` |
| `accent.purple` | `#A78BFA` |

### 1.4 Semantic

| Token | Hex | Usage |
|---|---|---|
| `semantic.success` | `#10B981` | Online status, delivered/read, success toasts |
| `semantic.warning` | `#F59E0B` | Caution, rate-limit, unsynced |
| `semantic.danger`  | `#EF4444` | Destructive actions, errors, unread badge |
| `semantic.dangerFill` | `#C92A35` | Danger behind white words (5.4:1), or as words on a light sheet |
| `semantic.info`    | `#3B82F6` | Informational banners, tips |

---

## 2. Light & Dark Themes

Theme tokens map raw palette → semantic role. Components must consume **semantic** tokens (`Colors.light.surface`), not raw palette values, so dark mode flips automatically.

### Light

| Role | Token | Hex |
|---|---|---|
| Background | `neutral.50` | `#F8F8FB` |
| Surface | `neutral.0` | `#FFFFFF` |
| Surface muted | `neutral.100` | `#F1F1F6` |
| Border | `neutral.200` | `#E6E6EE` |
| Divider | `neutral.200` | `#E6E6EE` (drawn as a hairline) |
| Text | `neutral.900` | `#15151D` |
| Text secondary | `neutral.500` | `#686879` |
| Text muted | `neutral.400` | `#8E8EA0` |
| Primary | `brand.600` | `#5B3DF5` |
| On-primary | `neutral.0` | `#FFFFFF` |
| Icon | `neutral.500` | `#686879` |
| Tab icon (inactive) | `neutral.400` | `#8E8EA0` |
| Tab icon (active) | `brand.600` | `#5B3DF5` |

### Dark

| Role | Hex |
|---|---|
| Background | `#0E0F13` |
| Surface | `#191A21` |
| Surface elevated | `#23242D` |
| Surface muted | `#131419` |
| Border | `#2C2E38` |
| Divider | `#202129` |
| Text | `#ECEDF2` |
| Text secondary | `#9A9CA8` |
| Text muted | `#6C6E7A` |
| Primary | `#9680FF` |
| On-primary | `#FFFFFF` |

Brand is lightened in dark mode (`brand.400`) so contrast against the dark surface stays comfortable.

### 2.1 Themes on top of the tokens

The tables above are the *base*. What a screen actually paints with is resolved
at runtime by [`mobile/data/theme-store.ts`](../../mobile/data/theme-store.ts),
which layers, bottom to top:

1. base `Colors` (this document),
2. the active theme pack — semantic tokens, chat chrome, layout, icons,
3. the person's always-on personal overrides.

Screens read the result through `useTheme()`; a hardcoded hex or a bare
`<Ionicons>` is the one way to opt a surface out of theming. A theme may set:

| Layer | Type | Examples |
|---|---|---|
| Tokens | `ThemeTokens` | `primary`, `surface`, `text`, `danger` — the semantic set |
| Chat chrome | `ChatChrome` | bubble colours, wallpaper (solid or photo), header, composer |
| Layout | `ThemeLayout` | bubble shape and radius, density, font scale, typeface, tab bar position and content, attach side, ~55 knobs |
| Icons | `ThemeIcons` + `iconSet` | Ionicons outline / filled / sharp, MaterialIcons, or the person's own image per slot |

The shapes and their defaults live in
[`mobile/data/theme-model.ts`](../../mobile/data/theme-model.ts) — pure, no
state — and every choice is stored on-device, so a theme survives a restart.
Icon slots are a closed list in
[`mobile/data/theme-icons.ts`](../../mobile/data/theme-icons.ts); a call site
opts in by rendering `<AppIcon slot="…" />` instead of a literal glyph.

### 2.2 Default chrome

An unconfigured app uses a **neutral header** (`headerStyle: 'minimal'`) and a
**bottom navigation bar** (`tabBarPosition: 'bottom'`, `tabBarLabels: 'both'`).
That is where every current messenger keeps navigation, and where the thumb
is. The selected tab gets a primary-tinted pill behind its icon and a
semibold label; inactive tabs stay `textSecondary`, never a saturated colour.
The swipeable pager is kept — only the strip changes. The status bar follows
the header's foreground, so a pale header gets dark status icons.

Packs can still ask for the violet bar (`brand`, `colored`) and tabs on top;
the defaults moved, the knobs did not.

Chat bubbles default to a radius of 18, 12×8 padding, a 16/21 text size and a
faint shadow on the incoming side only (`bubbleShadowStrength: 0.2`). How a
thread is put together is in [2.2.1](#221-messages). The conversation list reads `listAvatarSize` (default 56), which it used to
ignore.

#### 2.2.1 Messages

The rules live in [`mobile/data/bubble-layout.ts`](../../mobile/data/bubble-layout.ts)
(pure, tested); the pieces in `mobile/components/chat/`.

- **Groups.** Messages in a row from one person are one group: 2 between them,
  `density` between groups (5, 10 or 14), and a 6 radius on the inner corners
  of that person's side. A pause of ten minutes, a new day, a call or a notice
  ends a group. The sender's name shows once, on the first.
- **Time.** After the last word when it fits there, on a line of its own when
  it does not. The text ends in a transparent spacer as wide as the time row,
  so the line breaks by itself. Right-to-left text, a closing code block and
  anything with a card under the words always use their own line.
- **Colour inside a bubble** comes from `bubbleInk()`, never from white or
  black at some opacity: text, details, accent, and `fill` for a box set into
  the bubble (quote, poll option, link card). On my own bubbles everything
  derives from `textMine`, so it holds in packs whose bubbles are pale.
- **No accent stripes.** A quote, a story reply and a link card are tinted
  boxes. The stripe remains only as the pack option `replyStyle: 'bar'`.
- **People.** `PersonColors` gives each member of a group a fixed colour for
  their name, at 4.5:1 or better on the incoming bubble.
- **Photos and videos** keep their own shape (up to 264 × 340) inside a 3
  frame, and a caption wraps to the photo's width. The size travels sealed in
  the message (`w`, `h`, and `ms` for a recording), so nothing jumps on load.
- **Emoji alone**, one to three, are drawn large with no bubble.
- **Reactions** share one capsule on the bubble's lower edge, at the corner
  the time is not in. Mine is tinted.
- **Days.** The first message of each day carries the date above it: today,
  yesterday, the weekday within a week, then the date.
- **Liquid, dark.** Incoming bubbles and pills are smoked glass
  (`LIQUID_SMOKE`), not the solid black of `amoledBlack`, so the moving ground
  shows through. `__tests__/bubble-colors.test.ts` checks the contrast of both
  sides over the palest and the darkest the ground gets.

### 2.3 Typeface, true black, glass and motion

Four knobs reach past colour and shape. All four default to off, so an app
nobody has configured looks exactly as it did.

**`fontFamily`** — `system` (the default), `inter`, `nunito`, `lora`, `space`,
`jetbrains`. The five named families are bundled as four weights each and load
from disk, so they work offline; `system` is the only value that leaves
`fontFamily` unset, which is what keeps iOS dynamic type working. React Native
0.81 exposes `Text` through a getter with no setter, so there is no global
patch point — screens import `Text` and `TextInput` from
[`mobile/components/ui/text.tsx`](../../mobile/components/ui/text.tsx), which
translates `fontWeight` into a named face (a bundled family does not respond
to numeric weight) and drops the weight afterwards to stop iOS double-bolding
an already-bold face. **A screen importing `Text` from `react-native` opts
itself out of the theme's typeface** — that is the one thing to remember.

**`amoledBlack`** — flattens dark backgrounds to `#000000` over whatever pack
is active, keeping its `primary`, `text` and semantic accents. A switch, not a
palette: someone on an OLED panel wants the power saving without giving up the
colours they chose. Ignored in light mode. Surfaces above the ground are
lifted to `#0A0A0A`/`#141414` so cards still have an edge.

**`glassChrome`** / **`glassIntensity`** — the chat header and composer become
frosted, via
[`GlassSurface`](../../mobile/components/ui/glass-surface.tsx). The header
floats over the thread rather than sitting above it, and the message list is
padded by its measured height; blur over a flat colour is that same flat
colour, so the content has to pass underneath for the effect to mean anything.
`GlassSurface` is opaque when the knob is off, which is what keeps that one
code path instead of two.

**`wallpaperAnimation`** — `none`, `aurora`, `drift`, `pulse`, `liquid`. The
first three are soft blobs of the theme's own colours drifting behind the
thread, on the Reanimated UI thread, no gradient library. `primary` and `info`
are the two hues, so `info` is the handle a pack author has on what the
animation does. Suppressed when the OS asks for reduced motion.

`liquid` is drawn differently: one SkSL fragment shader in
[`LiquidBackdrop`](../../mobile/components/ui/liquid-backdrop.tsx) warps the
plane by itself a few times, so the two hues fold into each other like ink in
water, with a thin caustic glint along the folds. It is drawn at a third of the
size, which looks the same because it is soft all over. It is one still picture
unless it gets `moves`, which only the wallpaper of a chat does: there it flows
at 20 frames a second while its screen is in front and the app is open, and
stops (to go on from there) otherwise, under reduced motion, and on a weak phone
([`phoneStrength()`](../../mobile/data/phone-strength.ts)). Do not drive it with
Skia's `useClock`: that never stops, and drew every covered screen again on each
beat of the display (#846). If the shader fails to compile, the plain background
remains.

**What only decorates must stop.** An animation without an end runs only while
its screen is focused and the app is open, and not at all on a weak phone.

The browser draws the same shader with WebGL
([`liquid-backdrop.web.tsx`](../../mobile/components/ui/liquid-backdrop.web.tsx)),
at a third of the size and 20 frames a second. One context off the page serves
every screen and is copied into a 2D canvas: Chrome cuts the hole for a video
upside down when the canvas under it is WebGL. Change both files together.

### 2.4 Liquid

With `wallpaperAnimation: 'liquid'` **and** `glassChrome: true`
(`isLiquidLayout`), liquid reaches past the chat:

- The tab shell draws the liquid behind everything; the header turns
  transparent and each of its buttons is a round of its own.
- Screens inside the shell paint their ground with `useTheme().canvas`, which
  is `transparent` under liquid and `background` otherwise. Pushed screens
  keep an opaque `background` (a transparent one would show the screen under
  them) and draw `<ScreenBackdrop />` as their first child: their own liquid,
  one still picture, and nothing under other themes. These screens are
  mostly text, so the flow is veiled with the theme's `background` at
  `SCREEN_VEIL` (0.45): on the bare flow even white only reached 4.2:1, under
  the veil white is over 9:1 and `textSecondary` over 4.5:1. The tab shell
  keeps the flow unveiled.
- Text fields (`TextField`) and the code boxes in sign-up use `card` too.
- Cards that sit on a screen's ground use `useTheme().card`
  (`cardColor()`): the plain `surface` normally, and under liquid the surface
  as glass, its alpha following `glassIntensity` (0.58 at the default 70,
  never under 0.45).
- Sheets, dialogs and menus sit over other content, so they draw
  `<SheetGlass color={…} />` as their first child and drop their own
  background (the container clips with `overflow: 'hidden'`). Under liquid
  that is a blur (Android included, via `dimezisBlurView`) under the surface
  at 86% (`sheetColor()`), readable over any content, with the tab bar's lit
  top rim (`text` at 14%); elsewhere it is the plain surface. Android draws
  elevation through glass as a dark band, so floating menus drop
  `elevation` under liquid.
- The bottom bar floats as a glass capsule with a lit top rim. Its selection
  is one shape driven by the pager's `position`, so it tracks a swipe under
  the finger and stretches (`scaleX` 1.32) halfway between tabs.
- On iOS 26 the bar is the system's own `UITabBar`, through
  [`SystemTabBar`](../../mobile/components/ui/system-tab-bar.tsx) (local module
  `zwo-tab-bar`), over our pager: its drop of glass goes with the finger from
  tab to tab and bends the icons it passes. Ask `systemTabBar`. With icons that
  a theme brings as images, or in a build without the module, the capsule below
  stays.
- On iOS 26 that capsule and the round buttons of the header are the system's own
  Liquid Glass, through [`AppleGlass`](../../mobile/components/ui/apple-glass.tsx)
  (`expo-glass-effect`): it bends what goes by behind it and lights its own
  edge, so there they carry no tint, border, rim or shadow of ours. Ask
  `appleGlass` before drawing it. It is false on Android, on the web, before
  iOS 26 and in a build made without the module, and there `GlassSurface`
  stays. Never fade it, or a parent of it, to an opacity of 0: the system stops
  drawing it. Glass does not go on glass.

**The Stories tab** opens with a horizontal row of circles in `StoryFaces`.
Each person appears once. The wide ring in the theme colours marks unseen
stories. It becomes a thin line once the stories have been seen. Close friends
keep the colour of their list. Only ordinary stories advance on a timer.

Below the circles, posts and reels stay visible for 1 to 72 hours, with a default of 24 hours. They use the same
`PostCard` as on the profile. Scroll vertically between posts and swipe
horizontally through the media in one post. A counter shows the current
position in a carousel. Reels show playback controls and comments.
Only one visible video plays at a time.

The official **ZwoSocial Liquid** pack (`official-liquid`) turns it on. Its
opaque surfaces stay opaque (sheets and dialogs use them); translucency lives
in `surfaceMuted`, `border`, `divider` and the bubbles, which only sit on the
liquid. The flow is kept deep in dark mode and pale in light, so text
contrast comes from the ground, not from where the colour happens to be.
In dark mode its `textMuted` is `#ADA7C2`: the earlier `#8A849F` measured
1.2:1 on the flow and hints could not be read.

On Android, `expo-blur` without an experimental blur method renders glass as
a translucent tint rather than a real blur.

### 2.5 The launcher icon

Deliberately *not* part of a pack. Applying a theme changes bubble colours;
it must not quietly rearrange somebody's home screen. It is a preference of
its own in
[`mobile/data/theme-app-icons.ts`](../../mobile/data/theme-app-icons.ts), and
the four alternates are recolourings of the same artwork, named for the packs
they were drawn for.

Changing it is not a repaint: it asks the OS to swap a component alias, needs
the `expo-alternate-app-icons` plugin to have run through a prebuild, and on
iOS shows a system dialog the person can decline. The store records the new
icon only once the swap has actually happened, and the picker is hidden
entirely where the native side is absent — Expo Go and web — because a row of
tiles that silently does nothing is worse than no row.

---

## 3. Spacing

4px base unit. Use tokens, never raw numbers.

| Token | px |
|---|---|
| `xxs` | 2 |
| `xs` | 4 |
| `sm` | 8 |
| `md` | 12 |
| `lg` | 16 |
| `xl` | 24 |
| `xxl` | 32 |
| `xxxl` | 48 |

---

## 4. Radii

| Token | px | Usage |
|---|---|---|
| `none` | 0 | — |
| `sm` | 6 | Tags, micro-chips |
| `md` | 10 | Inputs, small buttons |
| `lg` | 14 | Cards, list rows |
| `xl` | 20 | Toasts, banners, grouped rows in a dialog |
| `xxl` | 28 | Dialogs, bottom sheets (top corners) |
| `pill` | 999 | Avatars, chips, badges, icon buttons |

Buttons and text fields are **not** pills: primary buttons use `lg`, fields
`md`. Floating action buttons are rounded squares (`lg + 2`), the shape both
platforms' current guidelines give them.

---

## 5. Typography

System fonts by default (`Fonts.sans`); a theme can pick a bundled family.
The scale is tight (about 1.2 between steps) and body is 16, the size both
platforms read at. Headings track slightly negative, which system faces need
at display sizes.

| Style | Size / Line | Weight | Tracking | Usage |
|---|---|---|---|---|
| `title` | 34 / 41 | 800 | -0.9 | The name of a tab, at the top of it |
| `display` | 30 / 36 | 700 | -0.6 | Onboarding hero |
| `h1` | 26 / 32 | 700 | -0.5 | Step titles, large screen titles |
| `h2` | 21 / 26 | 700 | -0.3 | Wordmark, profile name |
| `h3` | 17 / 22 | 600 | -0.2 | Screen header titles, sheet titles |
| `body` | 16 / 22 | 400 | 0 | Default body, row labels |
| `name` | 17 / 22 | 700 | -0.2 | Who a row is about |
| `bodyStrong` | 16 / 22 | 600 | 0 | Conversation name, buttons |
| `callout` | 15 / 20 | 400 | 0 | Message preview, row values |
| `caption` | 13 / 18 | 400 | 0 | Helper text, hints |
| `label` | 13 / 16 | 600 | 0 | Chips, segmented controls, sender names |
| `micro` | 12 / 16 | 500 | 0 | Timestamps, badges, uppercase section headers |

Numbers that change in place (timestamps, counters, OTP cells) use
`fontVariant: ['tabular-nums']` so they do not jitter.

Unread state is carried by the time and badge turning primary, not by
bolding the name and preview further.

---

## 5.1 Sizes and elevation

`Sizes` fixes the dimensions that must match from screen to screen.

| Token | px | Usage |
|---|---|---|
| `hitTarget` | 44 | Minimum touch target, header icon buttons on the home screen |
| `iconButton` | 40 | Back buttons and header actions elsewhere |
| `control` | 52 | Primary buttons, single-line fields, settings rows |
| `listAvatar` | 56 | Conversation and contact rows (fallback for `listAvatarSize`) |
| `headerAvatar` | 44 | Avatar in a header |
| `tabBar` | 64 | Bottom bar, excluding the home-indicator inset |

`Shadows` has two steps, both neutral black: `sm` for small floating
controls, `md` for the FAB. No coloured glows under buttons: the colour
already says "this is the action".

---

## 5.2 Calls and lives

A call and a live follow the theme, through `useLiveLook` (`data/live-look.ts`). They stand on one of two things:

| Ground | Look |
|--------|------|
| No picture: a voice call, a camera that is off, a group's grid | The theme's own ground, text and glass, light or dark |
| A camera filling the screen | White on a shade; only the accents are the theme's |

The component that knows which one it is wraps the rest in `LiveGround`. Hanging up and declining are the same red (`CALL_RED`) in every theme.

`CallColors` keeps only `scrim` (behind a dialog over a picture) and `speaking` (whoever is talking at a game table).

## 5.3 Camera colours

`CameraColors` in `constants/theme.ts`. The camera, the story editor's tools and the story viewer are dark whatever the app's theme is: their chrome sits on a picture.

**What has no picture under it follows the theme.** Where a story, a post or a live is set up (who sees it, for how long, the close-friends list), and every sheet that opens over a story to be read (views, answers, comments, all the reactions, a mention, the anonymous inbox), is a screen of the app like any other. The pieces are in `components/story/story-panel.tsx`: `PanelGround` for a full screen, `PanelGlass` as the first child of a sheet, and `usePanel()` / `usePanelStyles(make)` for the colours, which are the ones of a game table (§5.5) and read at 4.5:1 in every theme. `components/live/live-setup-form.tsx` is used both ways, so it takes its colours from `useLiveLook()`. Over a colour someone picked, like the ring of a close-friends list, `inkOn(color)` (`data/ink-on.ts`) says whether to write in white or dark. `__tests__/story-panel.test.ts` keeps fixed colours out of these files.

| Token | Use |
|-------|-----|
| `stage` | Behind the viewfinder and behind a post being viewed |
| `surface` | The editor's own panels, over the picture |
| `onStage`, `onStageMuted`, `onStageFaint` | Text and icons over the picture: active, inactive, hint |
| `control`, `controlActive` | Round buttons over the picture, resting and switched on |
| `hairline` | Borders and dividers on the stage |
| `scrim` | Behind text that has to stay readable over any picture |
| `mask` | The area outside the 4:5 frame in post mode |
| `recording` | Shutter and timer while a video is being recorded |
| `live` | The Go live action and the live badge |

**The story dock.** The story editor has one panel at the bottom (`components/camera/story-dock.tsx`), and nothing else sits over the picture but the close button. At rest it shows every tool in one row, those in use filled with `primary`, above the share bar. Opening a tool puts its choices in that same panel, with its name on the left and *Done* on the right (`ToolPanel`); chips and colour dots come from `ChoiceRow`, `Chip` and `ColorDot`. A new tool goes in the row, never in a button of its own over the picture.

## 5.4 QR colours

`QRColors` in `constants/theme.ts`. A QR code (the profile card, #570) is `ink` on a `plate` in light and dark theme alike: camera scanners expect dark modules on a light ground, and many cannot read an inverted code.

## 5.5 Live colours

`liveLook(colors, layout, dark, picture)` in `mobile/data/live-look.ts`, read through `useLiveLook()` inside `<LiveGround>`. A live stands on the theme's own ground, in light and dark, Liquid and flat. With a picture behind it (a camera, a shared screen, a cover) the parts over it turn to light text on dark glass, since no theme can know what the picture holds; its sheets keep the theme.

| Token | Use |
|---|---|
| `ground`, `sheet` | Behind everything, and behind the tools |
| `text`, `soft` | Words and icons, and the quieter ones |
| `chip`, `chipOn`, `line`, `field` | Pills and round buttons, one that is on, their border, the comment field |
| `main`, `mainInk` | The one main action |
| `live`, `liveInk` | The LIVE badge, in every theme |
| `speaking` | The ring around whoever is speaking |
| `off`, `offInk` | A microphone or camera that is off |

`__tests__/live-look.test.ts` keeps text over 4.5:1 in every combination.

| Token | Use |
|-------|-----|
| `plate` | The light square behind the code, with its quiet zone |
| `ink` | The code's modules |

## 5.5 Game table colours

A table is clean: the ground, the faces, the board, the text and the buttons are the theme's, and only the cards and the pieces belong to the game. What is African is in the pieces themselves (a soba and a palanca, bottle caps, shirt buttons) and in one thin line of stepped diamonds that finishes an edge. No patterned grounds, no second accent.

Colours at a table come from `useTable()` ([`components/play/table-theme.tsx`](../../mobile/components/play/table-theme.tsx)), which works them out of the theme in `tableColors()` ([`data/play-theme.ts`](../../mobile/data/play-theme.ts)), once per theme. Never write a colour at a table by hand. The same colours dress everything that leads to one: the GAMES corner, the list, the card in a chat, the notices and the `/play` page.

| `useTable()` | Use | Reads at |
|-------|-----|-----|
| `ground`, `veil` | Under everything, and how much of it lies over the flow under Liquid | |
| `text`, `soft` | Text, and its second line. Under Liquid `soft` is the text let through: the theme's fixed grey fell to 2.8:1 on tinted glass | 4.5:1 on the ground, a pane, a card and a sheet |
| `pane`, `card`, `sheet` | Faces, chips and the result; a game's own card; what opens over the game, opaque under Liquid too | |
| `line`, `quiet`, `on`, `onInk` | Hairlines, a quiet button, a control that is on and its icon | 4.5:1 for what is written on them |
| `main`, `mainInk` | The main button, the GAMES corner and the bar that folds the list away | 4.5:1 |
| `focus` | Around what the keyboard is on | 3:1 on the ground |
| `error`, `clockLow`, `win` | Something wrong on a sheet, time running out, winning | 4.5:1 |
| `gold`, `goldInk` | The one shout of a game: the Maka! button, somebody down to one card, a strike. A ground or a mark, never the colour of letters on something light | 10.6:1 |
| `page`, `tile` | Under the list of the games, and a game on it: two plain tones of the theme, both opaque | 1.05:1 between them, 4.5:1 for what is written on them |
| `band` | The line of diamonds, the edge of a tile somebody waits in, and the ring round whose turn it is | 3:1 on `page`, `tile` and `sheet` |
| `turnLow` | The last stretch of that ring | 3:1 on `page` |
| `backFrom`, `backTo`, `backInk` | The back of a card, in the theme's own hue | 3.2:1 on the card's paper |
| `boardBase`, `squareLight`, `squareDark`, `rack`, `rackRim`, `rackHole` | The boards: two strengths of glass over the flow under Liquid, the theme's `primary` printed on paper elsewhere. An empty hole is the rack's own colour, darker | 3:1 between a hole and either button |

The sums run in this order, because each gives way to the one before it:

1. The text is measured on the ground. Under Liquid that means the brightest and the darkest the flow can get, and the veil over it thickens until the text reads.
2. Panes, cards and sheets move towards the ground until the text reads on them.
3. The second line is tuned to all of those, or becomes the text let through.
4. The page and the tiles are the theme's ground and card, moved apart where a theme makes them one colour. The buttons, the band and the holes are tuned last, each to its own minimum in the table.

A colour only moves in lightness, never in hue, and by the least that reaches its minimum. A theme someone made by hand gets the same guarantees: colours that cancel out (text the same as the ground, a see-through surface, `onPrimary` equal to `primary`) still end in something that can be read. `__tests__/play-theme.test.ts` checks every role in the app's twenty themes, in light, dark and black, over the extremes of the flow, and with colours made up on purpose to break it.

`PlayColors` in `constants/theme.ts` keeps what belongs to a game or sits over a camera, the same in every theme:

| Token | Use |
|-------|-----|
| `flat` | One flat colour for each game, under white letters: only for a message that an app without these games shows |
| `force`, `chessmen`, `cap`, `sewn`, `pin`, `ball`, `van`, `shell` | The games' own drawings, the same in the list and at the table: the four forces (flower, sun, leaf, moon) of Maka's cards and of where each colour comes out at Ludo, the chess pieces, bottle caps, shirt buttons, a pin and a ball, Kota's vans and its shell of money |
| `deck`, `donkey` | The French cards of Burro and Sueca and their people, and the donkey of Burro |
| `gold`, `goldInk`, `cardPaper`, `clothShade` | The house gold and its ink, what cards are printed on, the shadow of the list as it is pulled |
| `paper`, `ink` | A light ground for a board, and what is printed on it |
| `scrim`, `onScrim`, `onScrimMuted` | Names, clocks and card counts over a camera |
| `lastMove`, `check` | Where the last move went, a king in check |
| `clockLow`, `win`, `leave` | Over a camera: time running out, the result, leaving the table |

A game is shown the same way everywhere, by its own pieces, few and large, over its name: `<GameTile>` in the list and on `/play`, `<GameCard>` in a chat, `<GameMark>` where there is room for one piece only. The drawings are in `components/play/drawings/`, as text, and `pose()` says where each one goes. `<Band>` is the line of diamonds. Kota's road is squares in the board's own shades with the stops in the accent; its six vans differ by the mark on the door as well as by colour. Names of games keep the theme's letter; Ojuju 800 is only for what is printed on a card, and is there as outlines, not as a typeface.

A call and a live follow the theme, and so does a game in one: `<PlaceGround />` replaces the video, the faces move into the tiles, and the call's or the live's own controls stay where they were. When the keyboard leaves too little height for the game, only the faces and whose turn it is stay. Only a story is dark whatever the theme is, and `<DarkTable>` makes `useTable()` answer in dark there.

Colour is never the only sign: each force of Maka also has its own shape, and squares and pieces are named for screen readers. Board squares are sized in whole device pixels and placed, not wrapped, so no hairline shows between them.

## 5.6 Bowling colours

The lane is the same table as the others: clean, in the colours of the theme in force. `sceneColors()` ([`data/bowling/paint.ts`](../../mobile/data/bowling/paint.ts)) takes them from `useTable()`, and there is nothing in the scene that a theme did not colour, except the pins.

| In the scene | Comes from |
|-------|-----|
| The room | `ground` |
| The lane | `card`, moved towards `text` until it stands 1.12:1 off the ground, so that the black theme has a lane too |
| The lights along the rails, and the beads that show the aim | `main`, tuned to 2.4:1 on the lane |
| The panel behind the pins | `backFrom` and `backTo`, the back of our cards |
| The arrows and the foul line | `soft` |
| The ball | `main`, with one band in `cardPaper` |

The board of Ludo is an object of its own, like that of chess: the full colours of `force` in the corners, white squares with a firm line (`ludo` in `PlayColors`) and a frame of wood, the same in every theme and only a little dimmer in the dark. Its pieces are four animals (a rooster, a lion, an elephant, a frog), told apart by their outline and not only by colour. Its die crosses the whole screen (`data/die-roll.ts`) and comes back to its place with what fell.

The table of Não te irrites is a cloth (`sack` in `PlayColors`): raw cotton with a fringe, the corners dyed in the colours of `force`, and the squares and their numbers drawn by hand in charcoal. The pieces are caps of soda bottles seen from above, drawn by the same hand: a band of triangles after samakaka, the cloth of the south of Angola, and a sign for each colour (a palanca negra, the sun, a drum, an embondeiro), told apart by their outline and not only by colour. No brand is on them.

A card of Maka has a moment of its own on the whole table ([`maka-moment.tsx`](../../mobile/components/play/maka-moment.tsx)), as strong as what it does: a number throws a few slivers, a +4 floods the table. It lies over the table, takes no touch, delays no move, is gone in under two seconds and gives way to the next one. With reduced motion there is only the stamp on whoever it is done to. On an iPhone, never make a Skia canvas larger with a `scale` in its style to save pixels: its picture is made larger twice.

`BowlingColors.balls` in `constants/theme.ts` holds the only colours of its own: the three cloths a person may choose for their ball (samakaka, kente, bogolan), as resin, band and the two threads of its figures. Use a cloth whole; do not mix threads between them. This is the African touch of the game: one band on the ball, and nothing on the lane, the walls or the pins.

`PlayColors.pin` and `PlayColors.ball` are for the flat drawing in the GAMES list and on the invite. `__tests__/bowling-scene.test.ts` checks the lane in every theme.

---

## 5.7 Motion

One rule: **what the finger holds is sprung, what only appears is timed.** The two sets are in [`constants/motion.ts`](../../mobile/constants/motion.ts). Use `Springs.settle` for a page, a sheet or a photo reaching its place, `Springs.pop` for something small coming up under the finger, and `Times` for the rest. Do not write a spring or a duration by hand. Reduced motion needs no code: Reanimated goes straight to the end of both.

What opens comes out of what was touched and goes back into it. A screen that would otherwise cover everything grows from its card or its bubble, follows the finger while it is pulled, and either returns or leaves at the speed it was thrown.

| To move | Use | It does |
|-------|-----|-----|
| A sheet from the bottom | `SheetModal`, with the `ScrollView` and `FlatList` of [`components/ui/sheet.tsx`](../../mobile/components/ui/sheet.tsx) | The page darkens where it is while the sheet rises, and the finger pulls it down. A list on it keeps the finger until it is at the top |
| A photo out of its bubble | `useSpot(photoKey(id))` on the bubble, `usePhotoStage` in the viewer | Goes back to the bubble of the photo on screen, not of the one that was opened |
| A story out of its card | `useZoomFrom` on the card, `ZoomStage` on the page | The same, for a route. Between people the page turns like a cube |
| A panel where the keyboard is | `KeyboardLift` with `useDock` ([`keyboard-lift.tsx`](../../mobile/components/chat/keyboard-lift.tsx)) | As tall as the keyboard was, so what is above it stays still while one takes the other's place. The finger pulls it down to close it, and up where there is more to see |
| A button that turns into another | `SwapIcon` | A quarter turn from one drawing to the other |
| Words that change in place | `CrossFade` | One fades over the other, with no jump |
| Something small, or a row one by one | `Pop`, `OneByOne` | |
| A piece on a game board | `BoardPiece` and `usePieces`, with `useCarry` for the finger | A move of mine is seen at once; everyone else's slides from where it was. What is taken fades where it stood |
| A card in my hand | `HandCard` with `useFlying`, and `Lands` where it ends up | Follows the finger, and flies to the table by itself when it is let go, without waiting for the screen to be drawn again |
| Someone else's card, and one from the stock | `Arrive`, `Flights` | From a face or the stock, with a small arc |

A sheet needs a `SheetGlass`, a `PanelGlass` or a `SheetEdge` in it, which say how tall it is, and no colour of its own behind it. When what it shows is gone before it has left the screen, `useLast` keeps the last of it. A sheet with a map or a long text field takes `grip="top"`, so that only its top edge moves it. `EmojiGrid` is the one way to show the whole list of emoji: there are thousands, and drawn at once they hold a sheet for seconds.

What goes with writing opens in the keyboard's place, not in a sheet over the conversation: what is being answered stays in sight, and the same button gives the keyboard back. A panel is up before the heavy things in it are drawn.

What has many shapes and does not change is shown as a picture of itself: `Painted` ([`components/ui/painted.tsx`](../../mobile/components/ui/painted.tsx)) paints an SVG once, at the size it is seen, and it is a file from then on. The faces of those with no photo and every piece in `components/play/drawings/` go through it. As SVG each shape is a view that the thread moving the screen fills in, and a page of faces held it for a third of a second. Letters in such a drawing are outlines, in `drawings/glyphs.ts`. `react-native-svg` by itself is for what changes as it moves, such as a ring that empties, and for something as large as a board: there the part that changes is a view of its own, so that the board is drawn once.

What cannot be drawn without knowing its room gets it from `useSize` ([`hooks/use-size.ts`](../../mobile/hooks/use-size.ts)), never from `onLayout` alone: that answers once the empty room is already on the screen, and a table takes a moment to draw. Where the room can be worked out, as what the faces leave, it is given as the guess, and there is no empty step at all.

On Android, a page that opens over another and can be pulled to refresh calls `useSettledPage()`. Taken off the screen while it is still coming in, the system's refresh control closes the app.

In a game, nobody waits for the network to see their own move. `foresee` (`data/play-ahead.ts`) works out what the board looks like after it, the table draws that, and the server's answer takes its place; if the server says no, it goes back. What only the server knows, such as a die or the next card, is never guessed. A board that has to give up room at the end is scaled as it is, not drawn again at another size: its pieces are dozens of drawings. An effect says something that happened (cards given, a turn lost, the way the game goes, a win), lasts under a second and never covers what is to be read.

`__tests__/sheets-everywhere.test.ts` keeps every sheet to these rules.

## 5.8 The gallery, tests, developer mode and the review

These pages take their colours from `useTable()` ([`table-theme.ts`](../../mobile/components/play/table-theme.ts)) and not from `useTheme()`: the same theme, with each pair already far enough apart to be read, whatever theme somebody made.

**The thread is the one sign of the platform.** It is the gold line of the web games, and it always means the same: a light runs along it while something is on its way, a knot is tied where something is done, it is slack where there is nothing yet, and it breaks where something failed. There is no other spinner, tick or illustration on these pages.

| To say | Use |
|---|---|
| A place with nothing in it, that failed, or that is coming | `ThreadNote` with `empty`, `broken` or `waiting`, and `AskedNote` for an answer of the server |
| How much of something came | `ProgressThread` |
| How far a version has got | `VersionWay`: a knot for each step, and a break where it was refused |
| Who invites whom | `HeldOut`: held out until there is a yes, and tied with it |

- **A creation shows itself.** `Scene` draws a game by its cover, a theme as a chat that wears it (`Wear`), a filter on a picture and a mod by what it puts in a chat, always in the shape of `scene-shape.ts`, so that no list moves when a picture arrives. A page grows out of its tile (`partFrame`) and goes back into the tile of whichever is on the glass.
- **`Wear`** dresses what is inside in a theme that is not in force: `useTheme()` answers with that one.
- **One edge.** `useEdge()` is where the content of the gallery begins, on any width. Pages of words and rows are a `PlainScreen`: one column of 640, with what there is to do pinned under it.
- **What nobody of the team looked at says so**, wherever it is seen, with `TestMark`.
- **`Movable`** is for something small over any page that goes where the finger puts it, as the tools of whoever makes something and the way back from a theme on trial.
- Lines of code, codes and addresses are in `Code`.

---

## 5.8 Introduction cards

`IntroHues` and `IntroPictures` in `constants/theme.ts`, drawn by [`components/intro/`](../../mobile/components/intro). The welcome and what is new are one sheet whose cards go by with the finger. A card has a colour of its own, the same in every theme, like a badge: `from` is the ground of its button and `ink` the words on it (4.5:1 or more, kept by `__tests__/intro-cards.test.ts`), and `from` → `to` colour its drawing and the wash at the top of the sheet.

A scene is a few things laid out on a stage of 320 by 216, back to front. Each says how `near` it is, and what is nearer moves more with the finger and floats more. Everything stands still when the phone asks for reduced motion.

To announce something new:

1. Put a card at the top of `NEWS` in `data/intro-cards.ts`, with an id never used before.
2. Write `intro.news.<id>.title`, `.body` and, if it leads somewhere, `.go`, in both languages.
3. Draw `news.<id>` in `components/intro/scenes.tsx`, with the pieces in `drawings.ts` or the app's own.

Only announce what every server has turned on: a card about something that is not there is worse than none.

---

## 6. Component recipes

These are *examples* showing how tokens compose. Implement once in `mobile/components/ui/`.

### Primary CTA

Use `<PrimaryButton>`; do not rebuild it per screen.

```tsx
backgroundColor:   colors.primary,     // flat, no shadow
color:             colors.onPrimary,
borderRadius:      Radii.lg,           // 14
minHeight:         Sizes.control,      // 52
paddingHorizontal: Spacing.xl,         // 24
...Typography.bodyStrong
// pressed: opacity 0.88, scale 0.985
```

### Text field

`<TextField>`: `Radii.md`, `Sizes.control` tall, a 1px border that becomes a
2px primary ring on focus (padding gives back the extra pixel so the text does
not move). Label above in `label`, hint or error below in `caption`.

### Filter chip

32 tall, pill, no border. Inactive: `surfaceMuted` with `textSecondary`.
Active: primary at 14% opacity with `primary` text, never a solid fill.

### Secondary / text button ("Restore" in the reference)

```tsx
backgroundColor: 'transparent',
color:           Colors.light.text,
...Typography.bodyStrong
```

### Chat list row

```tsx
minHeight: 76, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
// avatar: layout.listAvatarSize (52), pill
// name:      colors.text,          ...Typography.bodyStrong
// preview:   colors.textSecondary, ...Typography.callout (text when unread)
// timestamp: colors.textMuted,     ...Typography.micro (primary when unread)
// unread badge: 22 tall, colors.primary / colors.onPrimary
// separator: hairline, inset to the text column
```

### Settings row

`Sizes.control` minimum height, 21px icon in `textSecondary`, label in
`body`, value in `callout`, chevron in `textMuted`. Dividers are hairlines
inset to the label so the icons read as one column; groups are hairline-
bordered `Radii.lg` cards under an uppercase `micro` header.

### Phone number

Every place that asks for a phone number uses `<PhoneField>`
(`components/ui/phone-field.tsx`), never a field of its own. The country is
chosen in `CountrySheet`, by name or by code, and the value is a `PhoneEntry`:
the country's two letters and what was typed. `toE164` (`data/phone-number.ts`)
turns it into what the server takes, or null while it is not a number. A zero
typed at the start is kept, because accounts are found by the exact number.

### Dialog

Every alert in the app is `appAlert` or `appPrompt` (`data/dialog-store.ts`),
drawn by the one `<DialogHost>`. Never build a confirm card in a screen: the
shape follows from what is asked.

- **Notice or question** (at most one thing to do): a 360 wide card in the
  middle, `h2` title and `body` message aligned left. The action is filled,
  `primary` or `dangerFill`; the way out is quiet (`text` at 8%) on its left.
  When the two labels do not fit side by side they stack, action first.
- **Choices** (two or more things to do): a sheet from the bottom with one
  grouped list of `Sizes.control` rows, and Cancel under it. Cancel is always
  there, given or not. In a list of settings mark the one in force with
  `selected: true`; do not write a tick in the label. From 600 wide it is a
  card in the middle.
- **Prompt**: the card with a framed field. When `onSubmit` returns false the
  prompt stays open and the notice the caller raised is shown under the
  field in danger.
- Mark the way out with `style: 'cancel'`: a tap outside and Android's back
  button answer it, handler included. Typed text is not lost to a tap outside.

### Toast and banners

`showToast` is a `SheetGlass` pane above the tab bar, beside the round button,
in `callout`. Only the icon carries the tone, and a toast that stays until its
job ends shows a spinner. Tap to dismiss. Banners from the top (a message, a
live, a game) use the same pane.

### Online status dot

```tsx
backgroundColor: Colors.light.success,  // #10B981
borderRadius:    Radii.pill,
width: 10, height: 10
```

---

## 7. Accessibility

- **Contrast** — body text on background ≥ 4.5:1 (WCAG AA). `neutral.900` on `neutral.50` ≈ 16:1 ✓. `brand.500` on white ≈ 5.9:1 ✓.
- **Touch targets** — minimum 44×44 px on iOS, 48×48 dp on Android. `Sizes.hitTarget` and `Sizes.control` exist so nobody has to remember the number.
- **Color is never the only signal** — pair online-green with a label, unread red with a count, etc.

---

## 8. Do / Don't

**Do**
- Use **primary** for *one* primary action per screen.
- Use **accents** only for content/identity (avatars, reactions, story rings).
- Compose new components from semantic tokens, not raw palette values.

**Don't**
- Don't introduce new hex values in components. Add to the palette first.
- Don't use a semantic color for decoration (e.g. `danger` for a divider).
- Don't mix accent colors and brand in the same control.

---

## 9. Source of truth

- Code: [`mobile/constants/theme.ts`](../../mobile/constants/theme.ts) — `Palette`, `Colors`, `Spacing`, `Radii`, `Typography`, `Sizes`, `Shadows`, `Fonts`.
- This document: human-readable rules and rationale.

When adding a token, update **both** in the same PR.
