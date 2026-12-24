import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { patchGroup } from '@/data/api/groups';
import { uploadMedia } from '@/data/api/media';
import { getCurrentUser } from '@/data/auth-store';
import { refreshChats } from '@/data/chat-store';
import { appAlert } from '@/data/dialog-store';
import { canEditGroupInfo, canEditGroupRules } from '@/data/group-policy';
import { refreshGroup, updateGroup, useGroup } from '@/data/group-store';
import { HISTORY_LIMITS } from '@/data/mock';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Everything about a group in one place (#587): its name, photo and
 * description, who may change them, the history new members get, and who may
 * send what. Anyone in the group can open it; a field is editable only when
 * the server would accept the change.
 */
export default function GroupSettingsScreen() {
  const { groupId } = useLocalSearchParams<{ groupId?: string }>();
  const group = useGroup(groupId);
  const { colors } = useTheme();
  const me = getCurrentUser()?.id;

  const myRole = group?.members.find((m) => m.id === me)?.role;
  const canInfo = canEditGroupInfo(myRole, group?.permissions?.edit_info);
  const canRules = canEditGroupRules(myRole);

  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const [busy, setBusy] = useState(false);

  // Someone else changed it while this was open: show theirs.
  const serverName = group?.name ?? '';
  const serverDescription = group?.description ?? '';
  useEffect(() => setName(serverName), [serverName]);
  useEffect(() => setDescription(serverDescription), [serverDescription]);
  useEffect(() => {
    if (groupId) void refreshGroup(groupId);
  }, [groupId]);

  if (!group || !groupId) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <ScreenBackdrop />
        <Text style={[styles.fallback, { color: colors.text }]}>{t('chat.not_found')}</Text>
      </SafeAreaView>
    );
  }

  const trimmedName = name.trim();
  const dirty = trimmedName !== serverName || description.trim() !== serverDescription;
  const canSave = canInfo && dirty && trimmedName.length >= 1 && !busy;

  const save = async (patch: { title?: string; description?: string; avatar_url?: string }) => {
    setBusy(true);
    try {
      await patchGroup(groupId, patch);
      await Promise.all([refreshGroup(groupId), refreshChats().catch(() => {})]);
    } catch {
      appAlert(t('group.save_failed_title'), t('group.save_failed_body'));
      void refreshGroup(groupId);
    } finally {
      setBusy(false);
    }
  };

  const saveText = () =>
    save({
      ...(trimmedName !== serverName ? { title: trimmedName } : {}),
      ...(description.trim() !== serverDescription ? { description: description.trim() } : {}),
    });

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    if (res.canceled || !res.assets?.[0]) return;
    setBusy(true);
    try {
      // Upload first, then point the group at it: a failed upload must not
      // leave the group without a photo.
      const { url } = await uploadMedia({ uri: res.assets[0].uri, mimeType: 'image/jpeg' });
      await patchGroup(groupId, { avatar_url: url });
      await Promise.all([refreshGroup(groupId), refreshChats().catch(() => {})]);
    } catch {
      appAlert(t('group.save_failed_title'), t('group.save_failed_body'));
    } finally {
      setBusy(false);
    }
  };

  const permissions = group.permissions ?? {
    text: 'member',
    stickers: 'member',
    audio: 'member',
    media: 'member',
    posting: 'member',
  };
  const rules = [
    ['text', t('group.permission_text')],
    ['stickers', t('group.permission_stickers')],
    ['audio', t('group.permission_audio')],
    ['media', t('group.permission_media')],
    ['posting', t('group.permission_posting')],
    ['edit_info', t('group.permission_edit_info')],
  ] as const;
  const levels = ['member', 'moderator', 'admin'] as const;
  const levelLabel = (level: (typeof levels)[number]) =>
    level === 'member' ? t('group.role_member') : level === 'moderator' ? t('group.role_moderator') : t('group.role_admin');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <ScreenBackdrop />
      <View style={[styles.header, { borderBottomColor: colors.divider }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('group.done')}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('group.settings_title')}</Text>
        <Pressable onPress={() => void saveText()} disabled={!canSave} hitSlop={10} accessibilityRole="button">
          {busy ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Text style={[styles.done, { color: canSave ? colors.primary : colors.textMuted }]}>{t('group.save')}</Text>
          )}
        </Pressable>
      </View>

      <KeyboardAwareScrollView keyboardDismissMode={DRAG_AWAY} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.identity}>
          <Pressable
            onPress={() => void pickPhoto()}
            disabled={!canInfo || busy}
            accessibilityRole="button"
            accessibilityLabel={t('group.photo_change')}
          >
            <Avatar uri={group.avatarUri} id={group.id} username={group.name} size={96} />
            {canInfo ? (
              <View style={[styles.cameraBadge, { backgroundColor: colors.primary, borderColor: colors.background }]}>
                <Ionicons name="camera" size={14} color={colors.onPrimary} />
              </View>
            ) : null}
          </Pressable>
          {canInfo && group.avatarUri ? (
            <Pressable onPress={() => void save({ avatar_url: '' })} disabled={busy} hitSlop={8} accessibilityRole="button">
              <Text style={[styles.link, { color: colors.danger }]}>{t('group.photo_remove')}</Text>
            </Pressable>
          ) : null}
          <Text style={[styles.meta, { color: colors.textSecondary }]}>
            {t('group.members_count', { count: group.members.length })}
          </Text>
        </View>

        <Section title={t('group.info_section')}>
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TextInput
              value={name}
              onChangeText={setName}
              editable={canInfo}
              maxLength={80}
              placeholder={t('group_create.name_placeholder')}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.text, backgroundColor: colors.surfaceMuted }]}
            />
            <TextInput
              value={description}
              onChangeText={setDescription}
              editable={canInfo}
              multiline
              maxLength={500}
              placeholder={t('group_create.description_placeholder')}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, styles.multiline, { color: colors.text, backgroundColor: colors.surfaceMuted }]}
            />
            {!canInfo ? <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('group.info_read_only')}</Text> : null}
          </View>
        </Section>

        <View pointerEvents={canRules ? 'auto' : 'none'} style={!canRules && styles.locked}>
          <Section title={t('group.history_section')}>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.toggleRow}>
                <Text style={[styles.toggleLabel, { color: colors.text }]}>{t('group.history_toggle')}</Text>
                <Switch
                  value={group.historyEnabled}
                  onValueChange={(v) => updateGroup(group.id, { historyEnabled: v })}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor={colors.surface}
                />
              </View>
              <Text style={[styles.hint, { color: colors.textSecondary }]}>
                {group.historyEnabled ? t('group.history_hint_on') : t('group.history_hint_off')}
              </Text>

              {group.historyEnabled ? (
                <>
                  <View style={[styles.segment, { backgroundColor: colors.surfaceMuted }]}>
                    {(['view-only', 'full'] as const).map((mode) => {
                      const active = group.historyMode === mode;
                      return (
                        <Pressable
                          key={mode}
                          onPress={() => updateGroup(group.id, { historyMode: mode })}
                          style={[styles.segmentItem, active && { backgroundColor: colors.surface }]}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                        >
                          <Text style={[styles.segmentText, { color: active ? colors.text : colors.textSecondary }]}>
                            {mode === 'view-only' ? t('group.mode_view_only') : t('group.mode_full')}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={[styles.hint, { color: colors.textSecondary }]}>
                    {group.historyMode === 'view-only' ? t('group.mode_hint_view_only') : t('group.mode_hint_full')}
                  </Text>
                  <View style={styles.chips}>
                    {HISTORY_LIMITS.map((limit) => {
                      const active = group.historyLimit === limit;
                      return (
                        <Pressable
                          key={String(limit)}
                          onPress={() => updateGroup(group.id, { historyLimit: limit })}
                          style={[
                            styles.chip,
                            { borderColor: colors.border },
                            active && { backgroundColor: colors.primary, borderColor: colors.primary },
                          ]}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                        >
                          <Text style={[styles.chipText, { color: active ? colors.onPrimary : colors.text }]}>
                            {limit === Infinity ? t('group.limit_all') : limit}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('group.limit_hint')}</Text>
                </>
              ) : null}
            </View>
          </Section>

          <Section title={t('group.permissions_section')}>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {rules.map(([field, label]) => {
                const current = permissions[field] ?? 'admin';
                return (
                  <View key={field} style={styles.permissionRow}>
                    <Text style={[styles.toggleLabel, { color: colors.text }]}>{label}</Text>
                    <View style={styles.permissionChoices}>
                      {levels.map((level) => {
                        const active = current === level;
                        return (
                          <Pressable
                            key={level}
                            onPress={() => updateGroup(group.id, { permissions: { ...permissions, [field]: level } })}
                            style={[
                              styles.permissionChoice,
                              { borderColor: colors.border },
                              active && { backgroundColor: colors.primary, borderColor: colors.primary },
                            ]}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                          >
                            <Text style={[styles.permissionChoiceText, { color: active ? colors.onPrimary : colors.textSecondary }]}>
                              {levelLabel(level)}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
              <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('group.permissions_hint')}</Text>
            </View>
          </Section>
          {!canRules ? <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('group.rules_read_only')}</Text> : null}
        </View>

        <Pressable
          onPress={() => router.push(`/chat-info/${group.id}`)}
          style={[styles.linkRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
          accessibilityRole="button"
        >
          <Ionicons name="people-outline" size={20} color={colors.primary} />
          <Text style={[styles.toggleLabel, { color: colors.text }]}>{t('group.members_and_invites')}</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  fallback: { ...Typography.body, padding: Spacing.xl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
  },
  headerTitle: { ...Typography.h3 },
  done: { ...Typography.bodyStrong },
  body: { padding: Spacing.lg, paddingBottom: Spacing.xxxl, gap: Spacing.xl },
  identity: { alignItems: 'center', gap: Spacing.sm },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: Radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: { ...Typography.label },
  meta: { ...Typography.caption },
  section: { gap: Spacing.sm, marginBottom: Spacing.sm },
  sectionTitle: {
    ...Typography.micro,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginLeft: Spacing.xs,
  },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: Spacing.md, gap: Spacing.sm },
  input: { ...Typography.body, borderRadius: Radii.md, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  locked: { opacity: 0.55 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  toggleLabel: { ...Typography.bodyStrong, flex: 1 },
  hint: { ...Typography.caption },
  segment: { flexDirection: 'row', borderRadius: Radii.md, padding: 3, gap: 3 },
  segmentItem: { flex: 1, paddingVertical: Spacing.sm, borderRadius: Radii.sm, alignItems: 'center' },
  segmentText: { ...Typography.caption, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    minWidth: 56,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  chipText: { ...Typography.label },
  permissionRow: { gap: Spacing.sm, paddingVertical: Spacing.sm },
  permissionChoices: { flexDirection: 'row', gap: Spacing.xs },
  permissionChoice: { borderWidth: 1, borderRadius: Radii.pill, paddingHorizontal: Spacing.sm, paddingVertical: 5 },
  permissionChoiceText: { ...Typography.micro, fontWeight: '700' },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.md,
  },
});
