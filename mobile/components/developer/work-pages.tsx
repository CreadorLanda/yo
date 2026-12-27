import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { TestMark } from '@/components/creations/test-mark';
import { Findings } from '@/components/developer/findings';
import { ChatScene } from '@/components/gallery/chat-scene';
import { CreationIcon } from '@/components/gallery/creation-icon';
import { Card, ListRow } from '@/components/gallery/list-row';
import { PlainScreen } from '@/components/gallery/plain-screen';
import { Wear } from '@/components/gallery/wear';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { createSelfChat } from '@/data/api/messages';
import { useChats } from '@/data/chat-store';
import { said, type Words } from '@/data/creations/model';
import type { OpenWork, Work } from '@/data/creations/work';
import { useMods, type Offering } from '@/data/mods/crew';
import { endThemeTrial, tryTheme, useThemeTrial } from '@/data/theme-store';
import { showToast } from '@/data/toast-store';
import { getLocale, t } from '@/i18n';

type Props = { open: OpenWork; work: Pick<Work, 'findings'> };

const CHATS_SHOWN = 5;

/** What it is and which save of it this is, over whatever there is to do with it. */
function Page({ open, work, children }: Props & { children: ReactNode }) {
  const c = useTable();
  const { it } = open;
  return (
    <PlainScreen title={it.name}>
      <View style={styles.head}>
        <CreationIcon uri={it.icon} name={it.name} size={72} />
        <View style={styles.names}>
          <Text style={[Typography.h1, { color: c.text }]} accessibilityRole="header">{it.name}</Text>
          <Text style={[Typography.callout, { color: c.soft }]}>{it.channel === 'dev' ? `${it.release} · ${t(open.turn === 1 ? 'developer.session_turn_one' : 'developer.session_turn', { turn: open.turn })}` : it.release}</Text>
          <View style={styles.mark}><TestMark work={it.channel === 'dev'} /></View>
        </View>
      </View>
      {children}
      {work.findings.length ? <Findings all={work.findings} /> : null}
    </PlainScreen>
  );
}

/** A mod is tried where it lives: in a chat, a real one, with nothing special about it. */
export function ModWork(props: Props) {
  const c = useTable();
  const { chats } = useChats();
  const [busy, setBusy] = useState(false);
  const offers = useMods().find((o) => o.id === props.open.it.id);
  const own = async () => {
    setBusy(true);
    try {
      const { chat_id } = await createSelfChat();
      router.push({ pathname: '/chat/[id]', params: { id: chat_id } } as Href);
    } catch {
      showToast(t('gallery.failed'), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Page {...props}>
      <View style={[styles.panel, { backgroundColor: c.tile }]}>
        <Text style={[Typography.h2, { color: c.text }]}>{t('developer.mod_try')}</Text>
        <Text style={[Typography.body, { color: c.soft }]}>{t('developer.mod_try_body')}</Text>
        <TableButton tone="main" label={t('developer.mod_own')} busy={busy} onPress={() => void own()} />
      </View>
      {chats.length ? (
        <Card title={t('developer.mod_chats')}>
          {chats.slice(0, CHATS_SHOWN).map((chat) => (
            <ListRow key={chat.id} lead={<Avatar uri={chat.avatar_url} id={chat.peer_user_id ?? chat.id} username={chat.title ?? ''} size={38} />} title={chat.title || t('gallery.a_chat')} onPress={() => router.push({ pathname: '/chat/[id]', params: { id: chat.id } } as Href)} />
          ))}
        </Card>
      ) : null}
      {offers ? <Offers it={offers} /> : null}
    </Page>
  );
}

/** What the mod said it has, for whoever makes it to see that it was heard. */
function Offers({ it }: { it: Offering }) {
  const lang = getLocale();
  const words = (w: Words | null, id: string) => (w ? said(w, lang) : id);
  const { commands, buttons, actions, screens, types, transforms } = it.offers;
  const rows = [
    ...commands.map((o) => ({ key: `/${o.id}`, icon: 'terminal-outline', title: `/${o.id}`, line: o.about ? said(o.about, lang) : undefined })),
    ...buttons.map((o) => ({ key: `b ${o.id}`, icon: 'add-circle-outline', title: words(o.label, o.id), line: t('developer.offers_button') })),
    ...actions.map((o) => ({ key: `a ${o.id}`, icon: 'hand-left-outline', title: words(o.label, o.id), line: t('developer.offers_action') })),
    ...screens.map((o) => ({ key: `s ${o.id}`, icon: 'tablet-portrait-outline', title: words(o.title, o.id), line: t('developer.offers_screen') })),
    ...types.map((id) => ({ key: `t ${id}`, icon: 'chatbox-outline', title: id, line: t('developer.offers_type') })),
    ...(transforms ? [{ key: 'transforms', icon: 'create-outline', title: t('developer.offers_words'), line: undefined }] : []),
  ] as { key: string; icon: keyof typeof Ionicons.glyphMap; title: string; line?: string }[];
  if (!rows.length) return null;
  return <Card title={t('developer.offers')}>{rows.map(({ key, ...row }) => <ListRow key={key} {...row} />)}</Card>;
}

/** A theme by day and by night, side by side, and on the whole app at a touch. */
export function ThemeWork(props: Props) {
  const c = useTable();
  const { width } = useWindowDimensions();
  const { design } = props.open;
  const trial = useThemeTrial();
  const on = !!design && trial?.id === design.id;
  // Saved again while it is worn: the app changes with it.
  useEffect(() => {
    if (on && design && trial !== design) tryTheme(design);
  }, [on, design, trial]);
  const w = (Math.min(width, 640) - Spacing.lg * 2 - Spacing.md) / 2;
  if (!design) return null;
  return (
    <Page {...props}>
      <Wear pack={design}>
        <View style={styles.pair}>
          {(['light', 'dark'] as const).map((scheme) => <View key={scheme} style={styles.scene}><ChatScene w={w} h={w * 1.72} scheme={scheme} /></View>)}
        </View>
      </Wear>
      <View style={[styles.panel, { backgroundColor: c.tile }]}>
        <Text style={[Typography.body, { color: c.soft }]}>{t(on ? 'developer.theme_on_body' : 'developer.theme_body')}</Text>
        <TableButton tone={on ? 'quiet' : 'main'} label={t(on ? 'developer.theme_off' : 'developer.theme_on')} onPress={() => (on ? endThemeTrial() : tryTheme(design))} />
      </View>
    </Page>
  );
}

/** A filter is tried in the camera, after the ones that are always there. */
export function FilterWork(props: Props) {
  const c = useTable();
  return (
    <Page {...props}>
      <View style={[styles.panel, { backgroundColor: c.tile }]}>
        <Text style={[Typography.h2, { color: c.text }]}>{t('developer.filter_try')}</Text>
        <Text style={[Typography.body, { color: c.soft }]}>{t('developer.filter_try_body')}</Text>
        <TableButton tone="main" label={t('developer.filter_open')} onPress={() => router.push({ pathname: '/camera', params: { filter: props.open.it.id } } as unknown as Href)} />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  names: { flex: 1, gap: 4 },
  mark: { flexDirection: 'row' },
  panel: { borderRadius: Radii.xxl, padding: Spacing.lg, gap: Spacing.md },
  pair: { flexDirection: 'row', gap: Spacing.md },
  scene: { borderRadius: Radii.xl, overflow: 'hidden' },
});
