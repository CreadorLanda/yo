import { createContext, useContext, useState, type CSSProperties, type ReactNode } from 'react';
import { bubbleInk } from '@/data/bubble-ink';
import { barOf, sendOf, unreadOf } from '@/data/chat-wears';
import { soloEmojiSize } from '@/data/bubble-layout';
import { resolveIcon, type IconSlot, type ThemeIcons } from '@/data/theme-icons';
import { bubbleRadii, cardColor, withAlpha } from '@/data/theme-model';
import type { Lang } from '../../../src/types.ts';
import type { Screen } from '../../phones/devices.ts';
import { Liquid } from '../../phones/liquid.tsx';
import { colourOf, faceOf, NAMES } from '../../phones/people.ts';
import { wordsOf, type Words } from '../../words/index.ts';
import type { Worn } from './worn.ts';
import { IONICONS, MATERIAL } from './glyphs.ts';
import type { Shows } from './theme-phone.ts';

/**
 * The places of the app where a theme is seen, drawn with it: a chat, the list of
 * chats and the settings. The measures are those of mobile/app/chat/[id].tsx,
 * mobile/app/(tabs) and mobile/app/settings.tsx, and what each knob of a theme
 * does is worked out by the app's own modules.
 *
 * `data-is` says which colours of the theme something is painted with, for when
 * somebody looks for one of them here (design.ts, `finds`).
 */
type Here = { worn: Worn; w: Words['design']['app']; calm: boolean; letters: number; android: boolean; go: (to: Shows) => void };
const Now = createContext<Here>(null as unknown as Here);
const useHere = () => useContext(Now);

const FAMILIES: Record<string, string> = { inter: 't-inter', nunito: 't-nunito', lora: 't-lora', space: 't-space', jetbrains: 't-jetbrains' };

export function ThemeScreen({
  worn,
  shows,
  screen,
  android,
  lang,
  calm,
  letters,
  go,
}: {
  worn: Worn;
  shows: Shows;
  screen: Screen;
  android: boolean;
  lang: Lang;
  calm: boolean;
  letters: number;
  go: (to: Shows) => void;
}) {
  const [top, , bottom] = screen.safe;
  const family = FAMILIES[worn.layout.fontFamily];
  const at = {
    '--top': `${top}px`,
    '--bottom': `${bottom}px`,
    fontFamily: `${family ? `${family}, ` : ''}var(--sans)`,
    color: worn.colors.text,
    background: worn.colors.background,
  } as CSSProperties;
  const Shown = { chat: Chat, list: List, settings: Settings }[shows];
  return (
    <Now.Provider value={{ worn, w: wordsOf(lang).design.app, calm, letters, android, go }}>
      <div className="t-screen" style={at} data-is="background">
        <Shown />
      </div>
    </Now.Provider>
  );
}

function Glyph({ family = 'ionicons', name, size, color }: { family?: 'ionicons' | 'material'; name: string; size: number; color: string }) {
  const code = (family === 'material' ? MATERIAL : IONICONS)[name];
  return (
    <i aria-hidden className="t-glyph" style={{ fontFamily: `t-${family}`, fontSize: size, width: size, height: size, color }}>
      {code ? String.fromCodePoint(code) : ''}
    </i>
  );
}
/** An icon of the set that the theme asks for, or its own picture in the place of it. */
function SlotIcon({ slot, size, color }: { slot: IconSlot; size: number; color: string }) {
  const { worn } = useHere();
  const px = Math.round(size * worn.layout.iconScale);
  const got = resolveIcon(slot, worn.layout.iconSet, worn.icons as ThemeIcons);
  if (got.kind === 'image') return <img src={got.uri} alt="" style={{ width: px, height: px, objectFit: 'contain' }} />;
  return <Glyph family={got.glyph.family} name={got.glyph.name} size={px} color={color} />;
}
const Face = ({ id, size }: { id: number; size: number }) => (
  <img src={faceOf(id)} alt="" style={{ width: size, height: size, borderRadius: size, flex: 'none' }} />
);

/**
 * A bar over what scrolls under it: solid, or glass if the theme asks for it.
 * Android blurs nothing there, and the colour does the work instead (mobile/components/ui/glass-surface.tsx).
 */
const glass = ({ layout }: Worn, color: string, android: boolean, least = 0): CSSProperties => {
  if (!layout.glassChrome) return { background: color };
  const much = Math.max(10, Math.min(100, layout.glassIntensity));
  return android
    ? { background: withAlpha(color, Math.max(least, 0.84)) }
    : { background: withAlpha(color, Math.max(least, 0.72 - (much / 100) * 0.42)), backdropFilter: `blur(${much / 4}px) saturate(1.4)` };
};

// ---- a chat

type Says = { by: number; text: string; at: string; quote?: { by: number; text: string }; link?: string; reaction?: string; solo?: boolean };

function Chat() {
  const { worn, w, go, android } = useHere();
  const { colors, chat, layout } = worn;
  const bar = barOf(chat, colors, layout);
  const says: Says[] = [
    { by: 3, text: w.chat[0], at: '18:02' },
    { by: 3, text: w.chat[1], at: '18:02', reaction: '❤️' },
    { by: 1, text: w.chat[2], at: '18:03', quote: { by: 3, text: w.chat[0] } },
    { by: 2, text: w.chat[3], link: 'zwosocial.com', at: '18:04' },
    { by: 1, text: w.chat[4], at: '18:06' },
    { by: 1, text: '🔥', solo: true, at: '18:06' },
    { by: 4, text: w.chat[5], at: '18:07' },
  ];
  return (
    <>
      <Wallpaper over />
      <header
        className="t-header"
        style={{ ...glass(worn, bar.ground, android, bar.least), borderBottomColor: bar.line }}
        data-is="headerBg headerFg"
      >
        <button type="button" tabIndex={-1} onClick={() => go('list')} aria-label={w.back}>
          <Glyph name="chevron-back" size={24} color={bar.ink} />
        </button>
        <Face id={2} size={40} />
        <p style={{ color: bar.ink }}>
          <strong>Bairro</strong>
          <span style={{ color: bar.soft }}>{w.members}</span>
        </p>
        {(['search', 'call-outline', 'game-controller-outline', 'ellipsis-vertical'] as const).map((name) => (
          <b key={name}>
            <Glyph name={name} size={20} color={bar.ink} />
          </b>
        ))}
      </header>
      <div className="t-thread">
        <div>
          {layout.datePillStyle === 'hidden' ? null : (
            <p className="t-day" style={{ justifyContent: layout.centerDatePills ? 'center' : 'flex-start' }}>
              <span
                data-is="datePillBg datePillText"
                style={{
                  color: chat.datePillText || colors.textSecondary,
                  background: layout.datePillStyle === 'text' ? 'none' : chat.datePillBg || colors.surface,
                }}
              >
                {w.today}
              </span>
            </p>
          )}
          <p className="t-notice">
            <span
              data-is="systemBg systemText"
              style={{
                color: chat.systemText || colors.textSecondary,
                background: layout.systemMsgStyle === 'plain' ? 'none' : chat.systemBg || colors.surface,
              }}
            >
              {w.arrived('Weza')}
            </span>
          </p>
          {says.map((m, i) => (
            <Bubble key={i} says={m} first={says[i - 1]?.by !== m.by} last={says[i + 1]?.by !== m.by} />
          ))}
          {layout.showTypingDots ? <Typing /> : null}
        </div>
      </div>
      <Composer />
    </>
  );
}

/** What is behind a chat (`over`: with its picture), or behind the other screens when the theme flows. */
function Wallpaper({ over = false }: { over?: boolean }) {
  const { worn, calm } = useHere();
  const { colors, chat, layout, dark } = worn;
  const wall = over ? chat.wallpaper || colors.surfaceMuted : colors.background;
  const moves = layout.wallpaperAnimation;
  return (
    <div className="t-wall" style={{ background: wall }} data-is={over ? 'wallpaper' : 'background'}>
      {over && chat.wallpaperImage ? (
        <img
          key={chat.wallpaperImage}
          src={chat.wallpaperImage}
          alt=""
          style={layout.wallpaperBlur ? { filter: 'blur(12px)', transform: 'scale(1.08)' } : undefined}
          onError={(e) => (e.currentTarget.hidden = true)}
        />
      ) : null}
      {moves === 'liquid' ? (
        <Liquid tint={colors.primary} accent={colors.info} base={wall} dark={dark} calm={calm} />
      ) : moves !== 'none' ? (
        <div className={`t-moves ${moves}`} data-calm={calm || undefined}>
          <i style={{ background: withAlpha(colors.primary, { aurora: 0.18, drift: 0.16, pulse: 0.14 }[moves]) }} />
          {moves === 'aurora' ? <i style={{ background: withAlpha(colors.info, 0.16) }} /> : null}
        </div>
      ) : null}
      {over && chat.wallpaperImage ? <div style={{ background: '#000', opacity: layout.wallpaperDim / 100 }} /> : null}
    </div>
  );
}

function Bubble({ says: { by, text, at, quote, link, reaction, solo }, first, last }: { says: Says; first: boolean; last: boolean }) {
  const { worn, letters } = useHere();
  const { colors, chat, layout, metrics, dark } = worn;
  const mine = by === 1;
  const right = mine === (layout.myBubbleSide === 'right');
  const ink = bubbleInk(colors, chat, mine);
  const beside = !mine && layout.avatarPosition !== 'hidden';
  const face = beside ? last ? <Face id={by} size={26} /> : <i style={{ width: 26, flex: 'none' }} /> : null;
  const meta = (
    <span
      className={solo ? 't-meta float' : layout.timestampInside ? 't-meta' : 't-meta under'}
      style={{
        color: solo ? chat.datePillText || colors.textSecondary : ink.meta,
        background: solo ? chat.datePillBg || colors.surface : undefined,
        fontSize: metrics.metaSize * letters,
      }}
    >
      {at}
      {mine ? (
        <Glyph name="checkmark-done" size={metrics.metaSize * letters + 4} color={solo ? chat.datePillText || colors.textSecondary : ink.text} />
      ) : null}
    </span>
  );
  const who = (id: number) => (mine ? ink.text : colourOf(id, dark));
  return (
    <div className="t-row" style={{ justifyContent: right ? 'flex-end' : 'flex-start', marginBottom: last ? metrics.rowGap : metrics.groupedGap }}>
      {layout.avatarPosition !== 'right' ? face : null}
      <div className="t-bubble" style={{ maxWidth: `${metrics.maxWidthPct}%`, alignItems: right ? 'flex-end' : 'flex-start' }}>
        {solo ? (
          <p style={{ fontSize: soloEmojiSize(1, metrics.emojiScale), lineHeight: 1.2 }}>
            {text} {meta}
          </p>
        ) : (
          <div
            data-is={mine ? 'bubbleMine textMine metaMine' : 'bubbleTheirs textTheirs metaTheirs'}
            style={{
              ...bubbleRadii(layout, mine, last, layout.myBubbleSide, first),
              background: mine ? chat.bubbleMine || colors.primary : chat.bubbleTheirs || colors.surface,
              padding: `${metrics.bubblePaddingV}px ${metrics.bubblePaddingH}px`,
              paddingBottom: metrics.bubblePaddingV + (reaction ? 5 : 0),
              opacity: !mine && layout.dimIncoming ? 0.88 : 1,
              boxShadow: metrics.shadowOpacity ? `0 1px 5px rgb(0 0 0 / ${metrics.shadowOpacity})` : undefined,
              color: ink.text,
              fontSize: metrics.fontSize * letters,
              lineHeight: `${metrics.lineHeight * letters}px`,
              letterSpacing: metrics.letterSpacing,
              fontWeight: mine && layout.boldOutgoing ? 700 : 400,
            }}
          >
            {!mine && first ? (
              <b className="t-name" style={{ color: colourOf(by, dark), fontWeight: layout.groupSenderBold ? 700 : 500, fontSize: 13 * letters }}>
                {NAMES[by - 1]}
              </b>
            ) : null}
            {quote ? (
              <blockquote
                className={`q-${layout.replyStyle}`}
                style={layout.replyStyle === 'minimal' ? undefined : { background: ink.fill, borderRadius: Math.max(6, layout.bubbleRadius - 9) }}
              >
                {layout.replyStyle === 'bar' ? <i style={{ background: who(quote.by) }} /> : null}
                <span style={{ fontSize: 13 * letters }}>
                  <b style={{ color: who(quote.by) }}>
                    {layout.replyStyle === 'minimal' ? <Glyph name="arrow-undo" size={11} color={who(quote.by)} /> : null}
                    {NAMES[quote.by - 1]}
                  </b>
                  <em style={{ color: ink.soft }}>{quote.text}</em>
                </span>
              </blockquote>
            ) : null}
            {text}
            {link ? <u data-is={mine ? 'linkMine' : 'linkTheirs'} style={{ color: ink.link, textDecorationLine: layout.linkUnderline ? 'underline' : 'none' }}> {link}</u> : null}
            {meta}
          </div>
        )}
        {reaction ? (
          <span
            className="t-reaction"
            data-is="bubbleTheirs border"
            style={{
              backgroundColor: colors.surfaceElevated,
              backgroundImage: `linear-gradient(${chat.bubbleTheirs || colors.surface} 0 0)`,
              borderColor: colors.border,
              fontSize: 14 * metrics.reactionScale,
              lineHeight: `${19 * metrics.reactionScale}px`,
            }}
          >
            {reaction}
          </span>
        ) : null}
      </div>
      {layout.avatarPosition === 'right' ? face : null}
    </div>
  );
}

function Typing() {
  const { worn, calm } = useHere();
  const { colors, chat, layout } = worn;
  return (
    <div className="t-row" style={{ justifyContent: layout.myBubbleSide === 'right' ? 'flex-start' : 'flex-end', marginBottom: 6 }}>
      <div
        className="t-typing"
        data-calm={calm || undefined}
        data-is="bubbleTheirs typingDot"
        style={{ background: chat.bubbleTheirs || colors.surface, ...bubbleRadii(layout, false, true, layout.myBubbleSide) }}
      >
        {[0, 1, 2].map((i) => (
          <i key={i} style={{ background: chat.typingDot || colors.textMuted, animationDelay: `${i * 160}ms` }} />
        ))}
      </div>
    </div>
  );
}

/** Touched, it has something written in it, and the way to say it comes in the place of the one to speak. */
function Composer() {
  const { worn, w, letters, android } = useHere();
  const { colors, chat, layout } = worn;
  const [writes, setWrites] = useState(false);
  const send = sendOf(chat, colors, layout);
  const field = { background: withAlpha(chat.inputBg || colors.surface, 0.72), backdropFilter: 'blur(10px)' };
  return (
    <footer
      className="t-composer"
      style={layout.composerStyle === 'flat' ? glass(worn, chat.composerBg || colors.surfaceMuted, android) : undefined}
      data-is={layout.composerStyle === 'flat' ? 'composerBg' : undefined}
    >
      {layout.attachSide === 'left' ? (
        <span className="t-round" style={field} data-is="inputBg text">
          <Glyph name="add" size={26} color={colors.text} />
        </span>
      ) : null}
      <span className="t-field" style={{ ...field, borderRadius: layout.inputRadius, fontSize: 16 * letters }} data-is="inputBg textMuted" onClick={() => setWrites(!writes)}>
        <em style={{ color: writes ? colors.text : colors.textMuted }}>{writes ? w.writes : w.write}</em>
        {writes ? null : (
          <>
            {layout.attachSide === 'right' ? <SlotIcon slot="attach" size={22} color={colors.text} /> : null}
            <SlotIcon slot="camera" size={22} color={colors.text} />
          </>
        )}
        <Glyph name="happy-outline" size={24} color={colors.text} />
      </span>
      {writes ? (
        <span className="t-round" style={{ width: send.width, background: send.ground ?? withAlpha(chat.inputBg || colors.surface, 0.9) }} data-is="sendBtnBg">
          <SlotIcon slot="send" size={send.ground ? 20 : 24} color={send.ink} />
        </span>
      ) : (
        <span className="t-round" style={{ width: send.width, background: withAlpha(chat.inputBg || colors.surface, 0.9) }} data-is="inputBg text">
          <SlotIcon slot="mic" size={23} color={colors.text} />
        </span>
      )}
    </footer>
  );
}

// ---- the list of chats

const TABS: readonly IconSlot[] = ['chats', 'stories', 'discover', 'activity'];

function List() {
  const { worn, w, go, letters, android } = useHere();
  const { colors, chat, layout, dark, liquid } = worn;
  const badge = unreadOf(chat, colors);
  const plain = liquid || layout.headerStyle === 'minimal';
  const loud = layout.headerStyle === 'colored' || !dark;
  const ground = liquid ? 'transparent' : plain ? colors.background : loud ? colors.primary : colors.surface;
  const ink = plain ? colors.text : loud ? colors.onPrimary : colors.text;
  const quiet = plain ? colors.textMuted : loud ? 'rgba(255,255,255,0.65)' : colors.textMuted;
  const head = plain ? 'background text' : loud ? 'primary onPrimary' : 'surface text';
  const bottom = layout.tabBarPosition === 'bottom';
  const showIcons = layout.tabBarLabels !== 'labels';
  const showLabels = layout.tabBarLabels !== 'icons';
  const face = layout.listAvatarSize || 52;
  const rows = [
    { id: 2, name: 'Bairro', text: w.list[0], at: '18:07', waits: 3, group: true },
    { id: 3, name: 'Nzinga', text: w.list[1], at: '17:40', waits: 1, here: true },
    { id: 4, name: 'Ndalu', text: w.list[2], at: '15:12', pinned: true },
    { id: 5, name: 'Weza', text: w.list[3], at: w.yesterday, here: true },
    { id: 6, name: 'Zola', text: w.list[4], at: w.yesterday, muted: true },
    { id: 7, name: 'Luena', text: w.list[5], at: w.monday },
    { id: 8, name: 'Mauro', text: w.list[6], at: w.monday },
  ];
  const tabs = TABS.map((slot, i) => {
    const on = i === 0;
    const icon = bottom ? (on ? colors.primary : colors.textSecondary) : on ? ink : quiet;
    return (
      <span
        key={slot}
        data-on={on || undefined}
        style={
          {
            color: bottom ? (on ? colors.text : colors.textSecondary) : icon,
            '--mark': plain || dark ? colors.primary : colors.onPrimary,
            '--lit': withAlpha(colors.primary, liquid ? 0.2 : 0.14),
            '--rim': withAlpha(colors.primary, 0.35),
          } as CSSProperties
        }
      >
        {showIcons ? (
          <i>
            <SlotIcon slot={slot} size={20} color={icon} />
            {slot === 'activity' ? (
              <b data-is="danger onPrimary" style={{ background: colors.danger, color: colors.onPrimary, borderColor: colors.surface }}>
                2
              </b>
            ) : null}
          </i>
        ) : null}
        {showLabels ? <small>{w.tabs[i]}</small> : null}
      </span>
    );
  });
  return (
    <>
      {liquid ? <Wallpaper /> : null}
      <header className="t-brand" style={{ background: ground, color: ink }} data-is={head}>
        <Face id={1} size={36} />
        <strong>ZwoSocial</strong>
        <div
          style={liquid ? { ...glass(worn, colors.surface, android), borderColor: withAlpha(colors.text, 0.12) } : undefined}
          className={liquid ? 'capsule' : undefined}
        >
          <b>
            <SlotIcon slot="search" size={22} color={ink} />
          </b>
          <b>
            <Glyph name="game-controller-outline" size={23} color={ink} />
          </b>
          <b>
            <SlotIcon slot="calls" size={22} color={ink} />
          </b>
          <button type="button" tabIndex={-1} onClick={() => go('settings')} aria-label={w.settings}>
            <SlotIcon slot="settings" size={21} color={ink} />
          </button>
        </div>
      </header>
      {bottom ? null : (
        <nav className="t-tabs top" style={{ background: ground, borderColor: liquid ? 'transparent' : colors.divider }} data-is={head}>
          {tabs}
        </nav>
      )}
      <div className="t-list">
        <p className="t-chips">
          {w.chips.map((chip, i) => (
            <span
              key={chip}
              data-is={i ? 'surfaceMuted textSecondary' : 'primary'}
              style={
                i
                  ? { background: colors.surfaceMuted, color: colors.textSecondary }
                  : { background: withAlpha(colors.primary, 0.14), color: colors.primary }
              }
            >
              {chip}
            </span>
          ))}
        </p>
        {rows.map((r) => (
          <button
            key={r.id}
            type="button"
            tabIndex={-1}
            onClick={() => go('chat')}
            style={{ '--from': `${16 + face + 12}px`, '--line': colors.divider } as CSSProperties}
            data-is="background text textSecondary textMuted divider"
          >
            <span className="t-face">
              <Face id={r.id} size={face} />
              {r.group ? (
                <i className="t-group" style={{ background: colors.primary, borderColor: colors.background }}>
                  <Glyph name="people" size={11} color={colors.onPrimary} />
                </i>
              ) : r.here && layout.showOnlineDot ? (
                <i className="t-here" data-is="success" style={{ background: colors.success, borderColor: colors.background }} />
              ) : null}
            </span>
            <span className="t-said">
              <b style={{ fontSize: 16 * letters }}>
                {r.name}
                <small style={{ color: r.waits ? colors.primary : colors.textMuted, fontWeight: r.waits ? 600 : 500 }}>{r.at}</small>
              </b>
              <span style={{ color: r.waits ? colors.text : colors.textSecondary, fontSize: 15 * letters }}>
                <em>{r.text}</em>
                {r.pinned ? <Glyph name="pin" size={14} color={colors.textMuted} /> : null}
                {r.muted ? <Glyph name="volume-mute" size={14} color={colors.textMuted} /> : null}
                {r.waits && layout.unreadBadgeStyle !== 'none' ? (
                  <i
                    data-is="unreadBadge"
                    className={layout.unreadBadgeStyle === 'dot' ? 'dot' : undefined}
                    style={{ background: badge.ground, color: badge.ink }}
                  >
                    {layout.unreadBadgeStyle === 'dot' ? null : r.waits}
                  </i>
                ) : null}
              </span>
            </span>
          </button>
        ))}
      </div>
      <div className={!bottom ? 't-new' : liquid ? 't-new high' : 't-new above'}>
        <span data-is="surfaceElevated border primary" style={{ background: colors.surfaceElevated, borderColor: colors.border }}>
          <Glyph name="people" size={20} color={colors.primary} />
        </span>
        <span data-is="primary onPrimary" style={{ background: colors.primary }}>
          <Glyph name="create-outline" size={24} color={colors.onPrimary} />
        </span>
      </div>
      {bottom ? (
        <nav
          className={liquid ? 't-tabs bottom liquid' : 't-tabs bottom'}
          style={
            liquid
              ? { ...glass(worn, colors.surface, android), borderColor: colors.border }
              : { background: colors.surface, borderColor: colors.divider }
          }
          data-is="surface divider primary textSecondary"
        >
          {tabs}
        </nav>
      ) : null}
    </>
  );
}

// ---- the settings

function Settings() {
  const { worn, w, go, letters } = useHere();
  const { colors, layout, liquid } = worn;
  const card = { background: cardColor(colors.surface, layout), borderColor: colors.border };
  const goes = <Glyph name="chevron-forward" size={18} color={colors.textMuted} />;
  const value = (says: string) => (
    <>
      <small style={{ color: colors.textSecondary }}>{says}</small>
      {goes}
    </>
  );
  const turned = (on: boolean) => (
    <i className="t-switch" data-on={on || undefined} data-is="primary border" style={{ background: on ? colors.primary : colors.border }} />
  );
  const group = (name: string, rows: [icon: string, says: string, end: ReactNode, danger?: boolean][]) => (
    <section>
      <h4 style={{ color: colors.textSecondary }}>{name}</h4>
      <ul style={card} data-is="surface border text textSecondary divider">
        {rows.map(([icon, says, end, danger]) => (
          <li
            key={says}
            style={{ '--line': colors.divider, color: danger ? colors.danger : colors.text } as CSSProperties}
            data-is={danger ? 'danger' : undefined}
          >
            <Glyph name={icon} size={21} color={danger ? colors.danger : colors.textSecondary} />
            <span style={{ fontSize: 16 * letters }}>{says}</span>
            {end}
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <>
      {liquid ? (
        <>
          <Wallpaper />
          <div className="t-veil" style={{ background: withAlpha(colors.background, 0.45) }} />
        </>
      ) : null}
      <header className="t-bar" style={{ borderColor: colors.divider }}>
        <button type="button" tabIndex={-1} onClick={() => go('list')} aria-label={w.back}>
          <Glyph name="chevron-back" size={26} color={colors.text} />
        </button>
        <strong>{w.settings}</strong>
      </header>
      <div className="t-set">
        <div className="t-me" style={card} data-is="surface border text textSecondary">
          <Face id={1} size={56} />
          <p>
            <strong>Yara</strong>
            <span style={{ color: colors.textSecondary }}>yara</span>
          </p>
          {goes}
        </div>
        {group(w.sections[0], [
          ['call-outline', w.rows[0], value(w.values[0])],
          ['color-palette-outline', w.rows[1], value(w.values[1])],
          ['trash-outline', w.rows[2], null, true],
        ])}
        {group(w.sections[1], [
          ['eye-outline', w.rows[3], value(w.values[2])],
          ['image-outline', w.rows[4], value(w.values[2])],
          ['people-outline', w.rows[5], turned(true)],
          ['notifications-outline', w.rows[6], turned(false)],
          ['cloud-done-outline', w.rows[7], goes],
        ])}
      </div>
    </>
  );
}
