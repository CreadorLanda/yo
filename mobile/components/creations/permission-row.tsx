import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, Switch, View } from 'react-native';

import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { PERMISSIONS, type Permission } from '@/data/creations/permissions';
import { t } from '@/i18n';

type Icon = keyof typeof Ionicons.glyphMap;

const keyOf = (p: Permission) => p.replace(/\./g, '_');
/** A permission in the words of whoever gives it. */
export const permissionWords = (p: Permission): string => t(`creations.may_${keyOf(p)}`);
export const permissionHint = (p: Permission, hosts: readonly string[] = []): string => t(`creations.may_${keyOf(p)}_hint`, { hosts: listed(hosts) });

const listed = (all: readonly string[]) => (all.length < 2 ? (all[0] ?? '') : `${all.slice(0, -1).join(', ')} ${t('creations.and')} ${all[all.length - 1]}`);

/** One line of what something knows, does, or never sees. */
export function PointRow({ icon, title, hint, off, children }: { icon: Icon; title: string; hint?: string; /** It is out of its reach. */ off?: boolean; children?: ReactNode }) {
  const c = useTable();
  return (
    <View style={styles.row}>
      <View style={[styles.mark, { backgroundColor: c.quiet }]}>
        <Ionicons name={icon} size={19} color={off ? c.soft : c.text} />
        {off ? <View style={[styles.slash, { backgroundColor: c.soft }]} /> : null}
      </View>
      <View style={styles.words}>
        <Text style={[hint ? Typography.body : Typography.callout, { color: c.text }]}>{title}</Text>
        {hint ? <Text style={[Typography.caption, { color: c.soft }]}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export function PermissionRow({ permission, hosts, on, onChange, short }: { permission: Permission; hosts?: readonly string[]; /** With a switch, when it can be changed. */ on?: boolean; onChange?: (on: boolean) => void; /** Only what it is, where there is a better moment to say the rest. */ short?: boolean }) {
  const title = permissionWords(permission);
  return (
    <PointRow icon={PERMISSIONS[permission].icon} title={title} hint={short ? undefined : permissionHint(permission, hosts)}>
      {onChange ? <Toggle on={!!on} onChange={onChange} label={title} /> : null}
    </PointRow>
  );
}

/** A browser gives the thumb a colour of its own while it is on. */
const ON_WEB = Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : null;

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (on: boolean) => void; label: string; disabled?: boolean }) {
  const c = useTable();
  return <Switch value={on} onValueChange={onChange} disabled={disabled} trackColor={{ true: c.main, false: c.line }} thumbColor="#FFFFFF" {...ON_WEB} accessibilityLabel={label} />;
}

export function Points({ title, children }: { title: string; children: ReactNode }) {
  const c = useTable();
  return (
    <View style={styles.list}>
      <Text style={[Typography.label, { color: c.soft }]} accessibilityRole="header">{title}</Text>
      {children}
    </View>
  );
}

/** What nothing that a creator made ever sees. `line`: said in one breath, where there is little room. */
export function NeverSees({ network, kind, line }: { network: boolean; kind: 'game' | 'mod' | 'theme' | 'filter'; line?: boolean }) {
  if (line) return <PointRow off icon="eye-outline" title={t(network ? 'creations.never_line_net' : 'creations.never_line')} />;
  return (
    <Points title={t('creations.never')}>
      <PointRow off icon="chatbubble-outline" title={t(kind === 'mod' ? 'creations.never_chats_mod' : 'creations.never_chats')} />
      <PointRow off icon="people-outline" title={t('creations.never_people')} />
      {network ? null : <PointRow off icon="globe-outline" title={t('creations.never_net')} />}
    </Points>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: Sizes.iconButton },
  mark: { width: 38, height: 38, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  slash: { position: 'absolute', width: 25, height: 1.6, borderRadius: 1, transform: [{ rotate: '-45deg' }] },
  words: { flex: 1, gap: 1 },
});
