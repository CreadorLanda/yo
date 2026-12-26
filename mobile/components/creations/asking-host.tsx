import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { CharacterFace } from '@/components/character/my-character';
import { CreationIcon } from '@/components/gallery/creation-icon';
import { NeverSees, PermissionRow, permissionHint, permissionWords, PointRow, Points, Toggle } from '@/components/creations/permission-row';
import { TestMark } from '@/components/creations/test-mark';
import { PlaySheet, TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { isYear, WAITS } from '@/data/creations/age';
import { sayYear, useDeclaredAge } from '@/data/creations/age-store';
import { answered, nextQuestion, useQuestion, type Consent } from '@/data/creations/asking';
import { shownTo } from '@/data/creations/grants';
import { installed, type Installed, type Shown } from '@/data/creations/installed';
import { said, type Creation } from '@/data/creations/model';
import { newlyAsked, PERMISSIONS, sorted, type Permission } from '@/data/creations/permissions';
import { hourOf } from '@/data/creations/say';
import { useProfile } from '@/data/profile-store';
import { useMyLook } from '@/data/character/store';
import { lookTo } from '@/data/web-games/shown';
import { withAlpha } from '@/data/theme-model';
import { getLocale, t } from '@/i18n';

/**
 * Where creations ask things of the person (data/creations/asking.ts), at the
 * root of the app: whatever is open, the question is the app's and never the
 * creation's.
 */
export function AskingHost() {
  const waiting = useQuestion();
  // The one that was answered stays as it was while it leaves.
  const [done, setDone] = useState<number | null>(null);
  if (!waiting) return null;
  const { key, question } = waiting;
  const sheet: Sheet = {
    visible: done !== key,
    answer: (it) => {
      if (done === key) return;
      setDone(key);
      answered(key, it);
    },
    gone: () => nextQuestion(key),
  };
  switch (question.what) {
    case 'first':
      return <FirstTime key={key} creation={question.creation} test={question.test} sheet={sheet} />;
    case 'more':
      return <WantsMore key={key} it={question.it} sheet={sheet} />;
    case 'permission':
      return <OneThing key={key} {...question} sheet={sheet} />;
    case 'age':
      return <YourAge key={key} sheet={sheet} />;
  }
}

type Sheet = { visible: boolean; answer: (it: unknown) => void; gone: () => void };

function AskSheet({ sheet, foot, children }: { sheet: Sheet; foot: ReactNode; children: ReactNode }) {
  return (
    <PlaySheet visible={sheet.visible} onClose={() => sheet.answer(null)} onGone={sheet.gone} foot={foot}>
      <View style={styles.body}>{children}</View>
    </PlaySheet>
  );
}

function Head({ icon, name, line, test }: { icon?: string; name: string; line: string; /** Nobody of the team has looked at it. */ test?: boolean }) {
  const c = useTable();
  return (
    <View style={styles.head}>
      <CreationIcon uri={icon} name={name} size={60} />
      <View style={styles.headWords}>
        <Text style={[Typography.h2, { color: c.text }]} accessibilityRole="header">{name}</Text>
        <Text style={[Typography.callout, { color: c.soft }]}>{line}</Text>
        {test ? <View style={styles.mark}><TestMark /></View> : null}
      </View>
    </View>
  );
}

const NAME_MOST = 24;

/** How somebody will be seen by it: another name if they want, and the picture or not. `game`: its id, for one that may draw them. */
export function SeenAs({ shown, own, game, onChange }: { shown: Shown; own: string; game?: string; onChange: (shown: Shown) => void }) {
  const c = useTable();
  const me = useProfile();
  useMyLook();
  // Under another name their character is not shown either: it is the same in every game, and leads to who they are.
  const sees = shown.look ?? shown.picture;
  const theirs = sees && !shown.name;
  const change = (to: Partial<Shown>) => onChange({ ...shown, ...(game ? { look: sees } : {}), ...to });
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState(shown.name ?? own);
  const keep = () => {
    setWriting(false);
    const name = text.replace(/\s+/g, ' ').trim();
    if (!name) setText(own);
    change({ name: name && name !== own ? name : undefined });
  };
  return (
    <Points title={t('creations.seen_as')}>
      <View style={[styles.seen, { backgroundColor: c.quiet }]}>
        <View style={styles.seenRow}>
          {shown.picture ? (
            <Avatar uri={me.avatarUri} username={me.username} size={46} />
          ) : (
            <View style={[styles.nobody, { backgroundColor: c.quiet }]}><Ionicons name="person" size={24} color={c.soft} /></View>
          )}
          {game ? <View style={[styles.beside, { borderColor: c.quiet }]}><CharacterFace look={lookTo(game, theirs)} size={46} /></View> : null}
          {writing ? (
            <TextInput
              autoFocus
              value={text}
              onChangeText={setText}
              onBlur={keep}
              onSubmitEditing={keep}
              maxLength={NAME_MOST}
              returnKeyType="done"
              accessibilityLabel={t('creations.seen_name')}
              style={[Typography.h3, styles.seenName, styles.input, { color: c.text }]}
            />
          ) : (
            <Text style={[Typography.h3, styles.seenName, { color: c.text }]} numberOfLines={1}>{text}</Text>
          )}
          <Pressable onPress={() => (writing ? keep() : setWriting(true))} hitSlop={12} accessibilityRole="button" accessibilityLabel={t(writing ? 'creations.seen_keep' : 'creations.seen_change')} style={({ pressed }) => [styles.pencil, pressed && styles.pressed]}>
            <Ionicons name={writing ? 'checkmark' : 'pencil'} size={19} color={c.text} />
          </Pressable>
        </View>
        <View style={[styles.photo, { borderTopColor: c.line }]}>
          <Text style={[Typography.callout, styles.photoWords, { color: c.text }]}>{t('creations.seen_photo')}</Text>
          <Toggle on={shown.picture} onChange={(picture) => change({ picture })} label={t('creations.seen_photo')} />
        </View>
        {game ? (
          <View style={[styles.photo, { borderTopColor: c.line }]}>
            <View style={styles.photoWords}>
              <Text style={[Typography.callout, { color: c.text }]}>{t('creations.seen_look')}</Text>
              {theirs ? null : <Text style={[Typography.caption, { color: c.soft }]} accessibilityLiveRegion="polite">{t(shown.name ? 'creations.seen_look_name' : 'creations.seen_look_other')}</Text>}
            </View>
            <Toggle on={theirs} disabled={!!shown.name} onChange={(look) => change({ look })} label={t('creations.seen_look')} />
          </View>
        ) : null}
      </View>
    </Points>
  );
}

/** The first time: what it will know and do, before any of it. What is risky is apart, and off. */
function FirstTime({ creation, test, sheet }: { creation: Creation; test: boolean; sheet: Sheet }) {
  const c = useTable();
  const own = shownTo('').name;
  const game = creation.kind === 'game' ? creation.id : undefined;
  const [shown, setShown] = useState<Shown>({ picture: true, ...(game ? { look: true } : {}) });
  const [risks, setRisks] = useState<readonly Permission[]>([]);
  const { has, risky, later } = sorted(creation.permissions);
  const known = has.filter((p) => p !== 'profile.basic');
  const consent: Consent = { allowed: [...has, ...risks], shown };
  return (
    <AskSheet
      sheet={sheet}
      foot={
        <>
          <TableButton tone="main" label={t(creation.kind === 'game' ? 'gallery.do_play' : 'gallery.do_install')} onPress={() => sheet.answer(consent)} />
          <TableButton label={t('creations.not_now')} onPress={() => sheet.answer(null)} />
        </>
      }
    >
      <Head icon={creation.icon} name={creation.name} line={t('gallery.by', { name: creation.by.name })} test={test} />
      {creation.permissions.includes('profile.basic') ? <SeenAs shown={shown} own={own} game={game} onChange={setShown} /> : null}
      {known.length ? <Points title={t('creations.will')}>{known.map((p) => <PermissionRow key={p} permission={p} />)}</Points> : null}
      {risky.length ? (
        <View style={[styles.apart, { borderColor: c.line }]}>
          <Risky all={risky} hosts={creation.network} on={risks} onChange={setRisks} title={t('creations.only_if')} />
        </View>
      ) : null}
      {later.length ? <Points title={t('creations.asks_later')}>{later.map((p) => <PermissionRow key={p} permission={p} short />)}</Points> : null}
      <NeverSees line kind={creation.kind} network={creation.permissions.includes('network')} />
      <Text style={[Typography.caption, { color: c.soft }]}>{t('creations.change_later')}</Text>
    </AskSheet>
  );
}

/** Each with a switch, and all of them off until the person says otherwise. */
function Risky({ all, hosts, on, onChange, title }: { all: readonly Permission[]; hosts: readonly string[]; on: readonly Permission[]; onChange: (on: readonly Permission[]) => void; title: string }) {
  return (
    <Points title={title}>
      {all.map((p) => <PermissionRow key={p} permission={p} hosts={hosts} on={on.includes(p)} onChange={(yes) => onChange(yes ? [...on, p] : on.filter((r) => r !== p))} />)}
    </Points>
  );
}

/** A new version that wants more than was allowed. Until it is answered the old one goes on. */
function WantsMore({ it, sheet }: { /** As it was when it was asked: a yes is for what is shown here. */ it: Installed; sheet: Sheet }) {
  const c = useTable();
  const [risks, setRisks] = useState<readonly Permission[]>([]);
  const [more] = useState(() => (it.next ? newlyAsked(it, it.next) : null));
  if (!it.next || !more) return null;
  // A new host is the network asked for again.
  const asks = [...new Set<Permission>([...more.permissions, ...(more.hosts.length ? (['network'] as const) : [])])];
  const plain = asks.filter((p) => !PERMISSIONS[p].risky);
  const risky = asks.filter((p) => PERMISSIONS[p].risky);
  const { news } = it.next;
  return (
    <AskSheet
      sheet={sheet}
      foot={
        <>
          <TableButton tone="main" label={t('gallery.do_update')} onPress={() => sheet.answer([...plain, ...risks])} />
          <TableButton label={t('creations.more_keep')} onPress={() => sheet.answer(null)} />
        </>
      }
    >
      <Head icon={it.icon} name={it.name} line={t('creations.more_line', { release: it.next.release })} test={it.channel !== 'public'} />
      {news ? <Text style={[Typography.body, { color: c.text }]}>{said(news, getLocale())}</Text> : null}
      {plain.length ? <Points title={t('creations.more_asks')}>{plain.map((p) => <PermissionRow key={p} permission={p} />)}</Points> : null}
      {risky.length ? (
        <View style={[styles.apart, { borderColor: c.line }]}>
          <Risky all={risky} hosts={more.hosts.length ? more.hosts : it.next.network} on={risks} onChange={setRisks} title={t('creations.only_if')} />
        </View>
      ) : null}
    </AskSheet>
  );
}

/** Something it asks for as it runs, in this chat or this once. */
function OneThing({ id, permission, chatName, sheet }: { id: string; permission: Permission; chatName?: string; sheet: Sheet }) {
  const c = useTable();
  const [it] = useState(() => installed(id));
  const { when, icon } = PERMISSIONS[permission];
  const where = when === 'chat' ? (chatName ? t('creations.asks_in', { chat: chatName }) : t('creations.asks_here')) : when === 'each' ? t('creations.asks_once') : t('creations.asks_line');
  return (
    <AskSheet
      sheet={sheet}
      foot={
        <>
          <TableButton tone="main" label={t('creations.allow')} onPress={() => sheet.answer(true)} />
          <TableButton label={t('creations.refuse')} onPress={() => sheet.answer(false)} />
        </>
      }
    >
      <Head icon={it?.icon} name={it?.name ?? id} line={where} test={!!it && it.channel !== 'public'} />
      <PointRow icon={icon} title={permissionWords(permission)} hint={permissionHint(permission, it?.network)} />
      {when === 'chat' ? <Text style={[Typography.caption, { color: c.soft }]}>{t('creations.change_later')}</Text> : null}
    </AskSheet>
  );
}

/** The year somebody was born in. It stays on the phone, and an older one waits a day. */
function YourAge({ sheet }: { sheet: Sheet }) {
  const c = useTable();
  const had = useDeclaredAge();
  const [first] = useState(!had);
  const [text, setText] = useState('');
  const [wrong, setWrong] = useState(false);
  const say = () => {
    const year = Number(text);
    if (!isYear(year, Date.now())) {
      setWrong(true);
      return;
    }
    const now = sayYear(year);
    // One that waits is said here, and closing it is the person's.
    if (!now.next) sheet.answer(true);
    else setText('');
  };
  const waits = had?.next;
  return (
    <AskSheet
      sheet={sheet}
      foot={
        <>
          <TableButton tone="main" label={t('creations.age_keep')} disabled={text.length < 4} onPress={say} />
          <TableButton label={t(waits ? 'common.close' : 'creations.not_now')} onPress={() => sheet.answer(null)} />
        </>
      }
    >
      <View style={styles.ageWords}>
        <Text style={[Typography.h1, { color: c.text }]} accessibilityRole="header">{t('creations.age_title')}</Text>
        <Text style={[Typography.body, { color: c.soft }]}>{t('creations.age_body')}</Text>
      </View>
      <TextInput
        autoFocus={Platform.OS !== 'web'}
        value={text}
        onChangeText={(v) => {
          setWrong(false);
          setText(v.replace(/\D/g, '').slice(0, 4));
        }}
        onSubmitEditing={say}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={4}
        placeholder={t('creations.age_year')}
        // Fainter than any words here: it shows the shape of an answer, and is not one.
        placeholderTextColor={withAlpha(c.text, 0.26)}
        accessibilityLabel={t('creations.age_title')}
        style={[styles.year, styles.input, { color: c.text, backgroundColor: c.quiet }]}
      />
      {wrong ? (
        <Text style={[Typography.callout, styles.middle, { color: c.error }]} accessibilityLiveRegion="assertive">{t('creations.age_wrong')}</Text>
      ) : waits ? (
        <Text style={[Typography.callout, styles.middle, { color: c.text }]} accessibilityLiveRegion="polite">{t('creations.age_waits', { year: waits.year, when: hourOf(waits.from, getLocale()) })}</Text>
      ) : first ? null : (
        <Text style={[Typography.caption, styles.middle, { color: c.soft }]}>{t('creations.age_older', { hours: WAITS / 3_600_000 })}</Text>
      )}
    </AskSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: Spacing.lg + 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  mark: { flexDirection: 'row', marginTop: Spacing.xs },
  headWords: { flex: 1, gap: 2 },
  seen: { borderRadius: Radii.xl, paddingHorizontal: Spacing.md },
  seenRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm + 2 },
  nobody: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  beside: { marginLeft: -Spacing.xl, borderWidth: 2, borderRadius: Radii.pill },
  seenName: { flex: 1, padding: 0 },
  input: Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {},
  pencil: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  photo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 46, paddingVertical: Spacing.xs, borderTopWidth: StyleSheet.hairlineWidth },
  apart: { borderWidth: 1, borderRadius: Radii.xl, padding: Spacing.md },
  photoWords: { flex: 1 },
  middle: { textAlign: 'center' },
  ageWords: { gap: Spacing.sm },
  year: { fontSize: 40, fontWeight: '700', letterSpacing: 6, textAlign: 'center', borderRadius: Radii.xl, paddingVertical: Spacing.lg, fontVariant: ['tabular-nums'] },
});
