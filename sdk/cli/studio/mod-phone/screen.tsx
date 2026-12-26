import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { ModEffects } from '@/components/mods/effects';
import { glyph } from '@/components/mods/glyph';
import { ModView } from '@/components/mods/mod-view';
import { Avatar } from '@/components/ui/avatar';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { bubbleInk } from '@/data/bubble-ink';
import type { What } from '@/data/mods/host';
import { isLiquidLayout, sheetColor } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import type { Message } from './line';
import { address, closeSurface, inMessages, listen, openScreen, pressButton, pressedIn, put, read, runAction, runCommand, say, tell, views, type State, type Surface } from './phone';

const usePhone = (): State => useSyncExternalStore(listen, read, read);
const clock = (at: number, lang: 'pt' | 'en') => new Date(at).toLocaleTimeString(lang === 'pt' ? 'pt-PT' : 'en-GB', { hour: '2-digit', minute: '2-digit' });

/** Something the mod draws, for as long as it is here. */
function Drawn({ what, style, coming, picture }: { what: What; style?: object; coming?: ReactNode; picture?: object }) {
  const { mod, place, round } = usePhone();
  const said = JSON.stringify(what);
  const [view, setView] = useState<ReturnType<NonNullable<typeof mod>['open']> | null>(null);
  useEffect(() => {
    if (!mod) return setView(null);
    const own = JSON.parse(said) as What;
    const opened = mod.open(own);
    const it = 'message' in own
      ? { ...opened, touch: (node: number, on: string, value?: unknown) => {
          if (on === 'onPress') pressedIn(own.message.id, opened, node);
          opened.touch(node, on, value);
        } }
      : opened;
    if ('message' in own) inMessages.set(own.message.id, opened);
    views.add(it);
    setView(it);
    return () => {
      views.delete(it);
      if ('message' in own && inMessages.get(own.message.id) === opened) inMessages.delete(own.message.id);
      it.close();
    };
  }, [mod, said, round]);
  if (!view || !mod) return <>{coming}</>;
  return (
    <ModView
      view={view}
      file={address}
      face={(id) => {
        const p = place.people.find((x) => x.id === id);
        return p ? { id: p.id, uri: p.avatar, username: p.name, name: p.name } : undefined;
      }}
      word={mod.word}
      still={false}
      onFrame={(ms) => tell({ say: 'frame', ms })}
      style={style}
      picture={picture}
      fallback={coming}
    />
  );
}

export function Screen() {
  const { place, surfaces, effect, toast, over, script, look } = usePhone();
  const { colors, isDark, layout } = useTheme();
  const pages = surfaces.filter((s) => s.kind === 'screen');
  const sheet = surfaces.findLast((s) => s.kind === 'sheet');
  const ground = isLiquidLayout(layout)
    ? isDark ? 'linear-gradient(200deg, #1E5162, #2B3350 45%, #4A3F63)' : 'linear-gradient(200deg, #C9C6FB, #A9C4FA 45%, #B5E3FA)'
    : undefined;
  return (
    <View style={[styles.fill, { backgroundColor: colors.background }, ground ? ({ backgroundImage: ground } as object) : null]}>
      <Chat hidden={pages.length > 0} />
      {pages.map((s) => (
        <Page key={s.key} it={s} ground={ground} />
      ))}
      {sheet ? <Sheet key={sheet.key} it={sheet} /> : null}
      <Asks />
      <ModEffects effect={effect?.it.name === 'shake' ? null : (effect?.it ?? null)} playKey={effect?.key ?? 0} onDone={() => put({ effect: null })} />
      {over ? (
        <View style={[styles.over, { backgroundColor: colors.danger }]}>
          <Text style={[Typography.label, { color: '#FFFFFF' }]} numberOfLines={2}>{t('mods.broke', { name: script?.name ?? '' })}</Text>
        </View>
      ) : null}
      {toast ? (
        <View key={toast.key} style={[styles.toast, { backgroundColor: toast.kind === 'error' ? colors.danger : colors.text }]} accessibilityLiveRegion="polite">
          <Text style={[Typography.callout, { color: toast.kind === 'error' ? '#FFFFFF' : colors.background }]}>{`${script?.name}: ${toast.words}`}</Text>
        </View>
      ) : null}
      <span lang={look.lang} hidden>{place.chat.name}</span>
    </View>
  );
}

/** The effect of a shake is on the chat, and not over it. */
function useShake(): object | null {
  const { effect } = usePhone();
  const { calm } = usePhone().look;
  const on = effect?.it.name === 'shake' ? effect : null;
  useEffect(() => {
    if (!on || on.it.name !== 'shake') return;
    const timer = setTimeout(() => put({ effect: null }), on.it.ms);
    return () => clearTimeout(timer);
  }, [on]);
  return on && on.it.name === 'shake' && !calm ? ({ animationKeyframes: [{ '0%': { transform: 'translateX(0)' }, '20%': { transform: 'translateX(-9px)' }, '40%': { transform: 'translateX(8px)' }, '60%': { transform: 'translateX(-6px)' }, '80%': { transform: 'translateX(4px)' }, '100%': { transform: 'translateX(0)' } }], animationDuration: `${on.it.ms}ms` } as object) : null;
}

function Chat({ hidden }: { hidden: boolean }) {
  const { place, messages, offers, script, draft, look } = usePhone();
  const { colors, chat, isDark, layout } = useTheme();
  const [words, setWords] = useState('');
  const [plus, setPlus] = useState(false);
  const [picked, setPicked] = useState<Message | null>(null);
  const list = useRef<ScrollView>(null);
  const shake = useShake();
  const liquid = isLiquidLayout(layout);
  const lang = look.lang;
  useEffect(() => {
    if (!draft) return;
    setWords((w) => (w && !/\s$/.test(w) ? `${w} ${draft}` : w + draft));
    put({ draft: '' });
  }, [draft]);
  useEffect(() => {
    const timer = setTimeout(() => list.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(timer);
  }, [messages.length]);

  const typed = /^\/([a-z0-9_-]*)$/i.exec(words)?.[1].toLowerCase();
  const commands = typed === undefined ? [] : offers.commands.filter((c) => c.id.startsWith(typed));
  const send = () => {
    void say(words);
    setWords('');
  };
  const tiles = [
    ...offers.buttons.map((b) => ({ key: b.id, icon: glyph(b.icon), label: b.label?.[lang] ?? script?.name ?? '', press: () => pressButton(b.id) })),
    ...offers.screens.map((s) => ({ key: `screen ${s.id}`, icon: glyph(s.icon), label: s.title[lang], press: () => openScreen(s.id, s.title[lang]) })),
  ];
  const others = place.people.filter((p) => p.id !== place.me);
  const bar = liquid ? (isDark ? 'rgba(18,16,30,0.55)' : 'rgba(255,255,255,0.5)') : colors.surface;
  return (
    <View style={[styles.fill, hidden && styles.hidden, shake]}>
      <View style={[styles.head, { backgroundColor: bar, borderBottomColor: colors.border }]}>
        <Avatar uri={others[0]?.avatar} id={others[0]?.id} username={place.chat.kind === 'direct' ? others[0]?.name : place.chat.name} size={Sizes.headerAvatar} />
        <View style={styles.flex}>
          <Text style={[Typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>{place.chat.name}</Text>
          {place.chat.kind === 'group' ? <Text style={[Typography.caption, { color: colors.textSecondary }]} numberOfLines={1}>{place.people.map((p) => p.name).join(', ')}</Text> : null}
        </View>
      </View>
      <ScrollView ref={list} style={styles.flex} contentContainerStyle={styles.thread}>
        {messages.map((m, i) => (
          <Bubble key={m.id} m={m} first={messages[i - 1]?.from !== m.from} onPick={() => (offers.actions.length && m.text ? setPicked(m) : undefined)} />
        ))}
      </ScrollView>
      {commands.length ? (
        <View style={[styles.commands, { backgroundColor: colors.surface, borderTopColor: colors.divider }]}>
          {commands.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => {
                const needs = c.options.some((o) => o.required);
                if (needs) return setWords(`/${c.id} `);
                setWords('');
                runCommand(c.id, '');
              }}
              style={({ pressed }) => [styles.command, pressed && { backgroundColor: colors.surfaceMuted }]}
              accessibilityRole="menuitem"
            >
              <Text style={[Typography.bodyStrong, { color: colors.text }]}>/{c.id}</Text>
              <Text style={[Typography.caption, styles.flex, { color: colors.textSecondary }]} numberOfLines={1}>{c.about?.[lang] ?? c.options.map((o) => (o.required ? `<${o.name}>` : `[${o.name}]`)).join(' ')}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={[styles.composer, { backgroundColor: liquid ? 'transparent' : chat.composerBg }]}>
        <Pressable onPress={() => setPlus(!plus)} style={[styles.round, { backgroundColor: bar }]} accessibilityRole="button" accessibilityLabel={t('chat.attach')}>
          <Ionicons name={plus ? 'close' : 'add'} size={26} color={colors.text} />
        </Pressable>
        <View style={[styles.field, { backgroundColor: bar }]}>
          <TextInput
            value={words}
            onChangeText={setWords}
            onSubmitEditing={send}
            placeholder={t('chat.composer_placeholder')}
            placeholderTextColor={colors.textMuted}
            submitBehavior="submit"
            style={[Typography.body, styles.write, { color: colors.text }]}
          />
        </View>
        <Pressable onPress={send} disabled={!words.trim()} style={[styles.round, { backgroundColor: words.trim() ? colors.primary : bar }]} accessibilityRole="button" accessibilityLabel={t('chat.send')}>
          <Ionicons name={words.trim() ? 'arrow-up' : 'mic-outline'} size={22} color={words.trim() ? colors.onPrimary : colors.text} />
        </Pressable>
      </View>
      {plus ? (
        <View style={[styles.plus, { backgroundColor: colors.surface }]}>
          <Text style={[Typography.label, { color: colors.textSecondary }]}>{t('mods.in_chat')}</Text>
          <View style={styles.tiles}>
            {tiles.map((it) => (
              <Pressable
                key={it.key}
                onPress={() => {
                  setPlus(false);
                  it.press();
                }}
                style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={it.label}
              >
                <View style={[styles.square, { backgroundColor: colors.surfaceMuted }]}>
                  {it.icon ? <Ionicons name={it.icon} size={26} color={colors.text} /> : script?.icon ? <img src={script.icon} alt="" width={56} height={56} /> : <Ionicons name="extension-puzzle-outline" size={26} color={colors.text} />}
                </View>
                <Text style={[Typography.caption, { color: colors.textSecondary }]} numberOfLines={1}>{it.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      {picked ? (
        <Pressable style={styles.scrim} onPress={() => setPicked(null)} accessibilityLabel={t('common.close')}>
          <View style={[styles.menu, { backgroundColor: sheetColor(colors.surface, layout) }]}>
            {offers.actions.map((a) => (
              <Pressable
                key={a.id}
                onPress={() => {
                  setPicked(null);
                  runAction(a.id, picked);
                }}
                style={({ pressed }) => [styles.menuRow, pressed && { backgroundColor: colors.surfaceMuted }]}
                accessibilityRole="menuitem"
              >
                <Text style={[Typography.body, styles.flex, { color: colors.text }]}>{a.label[lang]}</Text>
                <Ionicons name={glyph(a.icon) ?? 'extension-puzzle-outline'} size={18} color={colors.text} />
              </Pressable>
            ))}
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Inside a bubble of the app a picture stops this near to its edge. */
const FRAME = 3;

function Bubble({ m, first, onPick }: { m: Message; first: boolean; onPick: () => void }) {
  const { place, offers, script, look } = usePhone();
  const { colors, chat, metrics } = useTheme();
  const mine = m.from === place.me;
  const from = place.people.find((p) => p.id === m.from);
  const draws = !!m.type && offers.types.includes(m.type);
  const ink = bubbleInk(colors, chat, mine && !draws);
  const what = useMemo<What>(
    () => ({ message: { id: m.id, type: m.type ?? '', data: m.data ?? null, from: { id: m.from, name: from?.name ?? '', isMe: mine }, mine, at: m.at } }),
    [m, from?.name, mine],
  );
  const words = <Text style={{ color: ink.text, fontSize: metrics.fontSize, lineHeight: metrics.lineHeight }}>{m.text}</Text>;
  return (
    <Pressable
      onLongPress={onPick}
      delayLongPress={300}
      style={[
        styles.bubble,
        { alignSelf: mine ? 'flex-end' : 'flex-start', marginTop: first ? 8 : 2, maxWidth: `${metrics.maxWidthPct}%`, paddingHorizontal: metrics.bubblePaddingH, paddingVertical: metrics.bubblePaddingV },
        { backgroundColor: mine && !draws ? chat.bubbleMine : chat.bubbleTheirs },
        mine ? styles.mine : styles.theirs,
      ]}
    >
      {place.chat.kind === 'group' && !mine && first ? <Text style={[Typography.label, { color: ink.accent }]}>{from?.name}</Text> : null}
      {draws ? (
        <View style={{ width: Math.min(300, innerWidth * 0.7) }}>
          <Drawn what={what} coming={words} picture={{ marginHorizontal: FRAME - metrics.bubblePaddingH, marginTop: FRAME - metrics.bubblePaddingV }} />
        </View>
      ) : (
        words
      )}
      <View style={styles.under}>
        {m.type ? (
          <View style={styles.via}>
            <Ionicons name="extension-puzzle-outline" size={12} color={ink.soft} />
            <Text style={[Typography.caption, { color: ink.soft }]} numberOfLines={1}>{t('mods.via', { name: script?.name ?? '' })}</Text>
          </View>
        ) : null}
        <Text style={[Typography.micro, { color: ink.meta }]}>{clock(m.at, look.lang)}</Text>
      </View>
    </Pressable>
  );
}

function Page({ it, ground }: { it: Surface; ground?: string }) {
  const { script } = usePhone();
  const { colors } = useTheme();
  const what = useMemo<What>(() => (it.page !== undefined ? { page: it.page } : { screen: it.screen ?? '' }), [it]);
  const titled = it.title && it.title !== script?.name;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }, ground ? ({ backgroundImage: ground } as object) : null, styles.comes]}>
      <View style={[styles.head, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => closeSurface(it.key)} style={styles.hit} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <View style={styles.titles}>
          <Text style={[Typography.h3, { color: colors.text }]} numberOfLines={1} accessibilityRole="header">{it.title ?? script?.name}</Text>
          {titled ? <Text style={[Typography.caption, { color: colors.textSecondary }]}>{t('mods.via', { name: script?.name })}</Text> : null}
        </View>
        <View style={styles.hit} />
      </View>
      <Drawn what={what} style={styles.fill} />
    </View>
  );
}

function Sheet({ it }: { it: Surface }) {
  const { script } = usePhone();
  const what = useMemo<What>(() => ({ page: it.page ?? 0 }), [it]);
  return (
    <Below title={it.title ?? script?.name ?? ''} note={it.title && it.title !== script?.name ? t('mods.via', { name: script?.name }) : undefined} onClose={() => closeSurface(it.key)}>
      <Drawn what={what} coming={<View style={styles.coming} />} />
    </Below>
  );
}

function Below({ title, note, onClose, children }: { title: string; note?: string; onClose: () => void; children: ReactNode }) {
  const { colors, layout } = useTheme();
  return (
    <View style={styles.over_all}>
      <Pressable style={[StyleSheet.absoluteFill, styles.dim]} onPress={onClose} accessibilityLabel={t('common.close')} />
      <View style={[styles.sheet, styles.rises, { backgroundColor: sheetColor(colors.surface, layout) }]}>
        <View style={[styles.grabber, { backgroundColor: colors.border }]} />
        <Text style={[Typography.h2, { color: colors.text }]} accessibilityRole="header">{title}</Text>
        {note ? <Text style={[Typography.caption, { color: colors.textSecondary }]}>{note}</Text> : null}
        <ScrollView style={styles.inside}>{children}</ScrollView>
      </View>
    </View>
  );
}

/** What the app asks the person, in its own words. */
function Asks() {
  const { questions, script, place } = usePhone();
  const { colors } = useTheme();
  const q = questions[0];
  if (!q) return null;
  const yes = q.what === 'confirm' ? (q.yes ?? t('mods.yes')) : t('creations.allow');
  const no = q.what === 'confirm' ? (q.no ?? t('mods.no')) : t('creations.not_now');
  const title = q.what === 'confirm' ? q.title : t(`creations.may_${q.permission.replace('.', '_')}`);
  const button = (label: string, main: boolean, danger: boolean, press: () => void) => (
    <Pressable onPress={press} style={({ pressed }) => [styles.answer, { backgroundColor: danger ? colors.danger : main ? colors.primary : colors.surfaceMuted }, pressed && styles.pressed]} accessibilityRole="button">
      <Text style={[Typography.bodyStrong, { color: danger ? '#FFFFFF' : main ? colors.onPrimary : colors.text }]}>{label}</Text>
    </Pressable>
  );
  return (
    <Below title={q.what === 'confirm' ? title : (script?.name ?? '')} note={q.what === 'confirm' ? t('mods.asks', { name: script?.name }) : place.chat.name} onClose={() => q.answer(false)}>
      <Text style={[Typography.body, styles.asked, { color: colors.text }]}>{q.what === 'confirm' ? q.text : title}</Text>
      <View style={styles.answers}>
        {button(no, false, false, () => q.answer(false))}
        {button(yes, true, q.what === 'confirm' && q.danger, () => q.answer(true))}
      </View>
    </Below>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  hidden: { visibility: 'hidden' } as object,
  over_all: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', zIndex: 20 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 'calc(56px + var(--top))', paddingTop: 'var(--top)', paddingHorizontal: Spacing.lg, borderBottomWidth: StyleSheet.hairlineWidth } as object,
  hit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginHorizontal: -Spacing.sm },
  titles: { flex: 1, alignItems: 'center' },
  thread: { padding: Spacing.md, flexGrow: 1, justifyContent: 'flex-end' },
  bubble: { borderRadius: 20 },
  mine: { borderBottomRightRadius: 6 },
  theirs: { borderBottomLeftRadius: 6 },
  under: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: Spacing.md, marginTop: 3 },
  via: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  commands: { borderTopWidth: StyleSheet.hairlineWidth },
  command: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  composer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.sm, paddingBottom: 'calc(8px + var(--bottom))' } as object,
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  field: { flex: 1, minHeight: 44, borderRadius: 22, paddingHorizontal: Spacing.lg, justifyContent: 'center' },
  write: { outlineStyle: 'none', paddingVertical: Spacing.sm } as object,
  plus: { padding: Spacing.lg, gap: Spacing.md, borderTopLeftRadius: Radii.xxl, borderTopRightRadius: Radii.xxl, minHeight: 170, paddingBottom: 'calc(16px + var(--bottom))' } as object,
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  tile: { width: 76, alignItems: 'center', gap: Spacing.xs },
  square: { width: 56, height: 56, borderRadius: Radii.xl, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center' },
  menu: { width: 240, borderRadius: Radii.lg, overflow: 'hidden' },
  menuRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: Spacing.lg },
  dim: { backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backdropFilter: 'blur(28px)', maxHeight: '88%', borderTopLeftRadius: Radii.xxl, borderTopRightRadius: Radii.xxl, padding: Spacing.xl, paddingTop: Spacing.md, paddingBottom: 'calc(24px + var(--bottom))' } as object,
  grabber: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Spacing.lg },
  inside: { marginTop: Spacing.lg },
  coming: { height: 120 },
  asked: { marginBottom: Spacing.xl },
  answers: { flexDirection: 'row', gap: Spacing.md },
  answer: { flex: 1, minHeight: Sizes.control, borderRadius: Radii.lg, alignItems: 'center', justifyContent: 'center' },
  toast: { position: 'absolute', bottom: 'calc(84px + var(--bottom))', alignSelf: 'center', maxWidth: '88%', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderRadius: Radii.pill, zIndex: 30 } as object,
  over: { position: 'absolute', top: 'calc(64px + var(--top))', left: Spacing.md, right: Spacing.md, borderRadius: Radii.md, padding: Spacing.md, zIndex: 25 } as object,
  comes: { animationKeyframes: [{ from: { transform: 'translateX(24px)', opacity: 0 }, to: { transform: 'none', opacity: 1 } }], animationDuration: '180ms', animationTimingFunction: 'cubic-bezier(0.2,0,0,1)' } as object,
  rises: { animationKeyframes: [{ from: { transform: 'translateY(100%)' }, to: { transform: 'none' } }], animationDuration: '260ms', animationTimingFunction: 'cubic-bezier(0.2,0,0,1)' } as object,
});
