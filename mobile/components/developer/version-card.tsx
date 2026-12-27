import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { stateOf } from '@/components/developer/made-card';
import { VersionWay } from '@/components/developer/version-way';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { publishVersion, withdrawVersion } from '@/data/api/creators';
import { sinceOf } from '@/data/creations/say';
import { canPublish, canWithdraw, wayOf } from '@/data/creations/steps';
import type { MyVersion } from '@/data/creations/studio-model';
import { appAlert } from '@/data/dialog-store';
import { showToast } from '@/data/toast-store';
import { getLocale, t } from '@/i18n';

/** A version from before the team said no, that nobody of the team saw, and one whose files are gone. */
const WRONG: Record<string, string> = { wrong_state: 'developer.publish_not_seen', files_gone: 'developer.publish_no_files' };

/** Publishing and taking back, wherever the version is seen. */
export function useVersionActs(v: MyVersion, name: string, onChanged: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const run = (does: () => Promise<void>, said: string) => {
    setBusy(true);
    void does()
      .then(onChanged)
      .then(() => showToast(said, 'success'), (e: unknown) => showToast(t(WRONG[e instanceof ApiError ? e.code : ''] ?? 'gallery.failed'), 'error', 5000))
      .finally(() => setBusy(false));
  };
  const ask = (title: string, body: string, yes: string, go: () => void, destructive?: boolean) =>
    appAlert(title, body, [{ text: t('common.cancel'), style: 'cancel' }, { text: yes, onPress: go, ...(destructive ? { style: 'destructive' as const } : {}) }]);
  const older = v.state === 'replaced';
  return {
    busy,
    publish: canPublish(v)
      ? {
          label: t(older ? 'developer.publish_again' : 'developer.publish'),
          go: () => ask(t(older ? 'developer.publish_again_title' : 'developer.publish_title', { name, release: v.release }), t(older ? 'developer.publish_again_body' : 'developer.publish_body'), t(older ? 'developer.publish_again' : 'developer.publish'), () => run(() => publishVersion(v.build), t('developer.published', { release: v.release }))),
        }
      : null,
    withdraw: canWithdraw(v)
      ? {
          label: t('developer.withdraw'),
          go: () => ask(t('developer.withdraw_title', { release: v.release }), t('developer.withdraw_body'), t('developer.withdraw'), () => run(() => withdrawVersion(v.build), t('developer.withdrawn', { release: v.release })), true),
        }
      : null,
  };
}

/** The newest version on one of the two roads, how far it is, and what there is to do about it. */
export function VersionCard({ v, id, name, onChanged }: { v: MyVersion; id: string; name: string; onChanged: () => Promise<void> }) {
  const c = useTable();
  const acts = useVersionActs(v, name, onChanged);
  const state = stateOf(v);
  const wrong = v.findings.filter((f) => f.level === 'error').length;
  const when = v.published || v.decided || v.sent;
  const see = () => router.push({ pathname: '/developer/made/[id]/version', params: { id, build: v.build } } as Href);
  return (
    <View style={[styles.card, { backgroundColor: c.tile }]}>
      <Pressable onPress={see} style={({ pressed }) => [styles.head, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`${t('gallery.release', { release: v.release })}. ${state}`}>
        <View style={styles.line}>
          <Text style={[Typography.h3, styles.grow, { color: c.text }]}>{v.release}</Text>
          <Text style={[Typography.caption, { color: c.soft }]}>{sinceOf(when, getLocale())}</Text>
        </View>
        <Text style={[Typography.callout, { color: c.soft }]}>{state}</Text>
        <VersionWay way={wayOf(v)} label={state} />
      </Pressable>
      {v.reason ? (
        <View style={[styles.reason, { backgroundColor: c.quiet }]}>
          <Text style={[Typography.caption, { color: c.soft }]}>{t('developer.reason')}</Text>
          <Text style={[Typography.body, { color: c.text }]}>{v.reason}</Text>
        </View>
      ) : null}
      {wrong && v.state === 'refused' ? <TableButton small label={t(wrong === 1 ? 'developer.wrong_one' : 'developer.wrong', { count: wrong })} onPress={see} /> : null}
      {acts.publish && v.state === 'approved' ? <TableButton tone="main" label={acts.publish.label} busy={acts.busy} onPress={acts.publish.go} /> : null}
      {acts.withdraw ? <TableButton label={acts.withdraw.label} busy={acts.busy} onPress={acts.withdraw.go} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radii.xxl, padding: Spacing.lg, gap: Spacing.lg },
  head: { gap: Spacing.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  grow: { flex: 1 },
  reason: { borderRadius: Radii.lg, padding: Spacing.md, gap: 2 },
  pressed: { opacity: 0.7 },
});
