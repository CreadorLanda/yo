import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { Avatar } from '@/components/ui/avatar';
import { DRAG_AWAY, Modal } from '@/components/ui/keyboard-away';
import { PeoplePicker, type PickablePerson } from '@/components/ui/people-picker';
import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import { Text, TextInput } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import {
  refreshCloseFriends,
  saveCloseFriends,
  saveCloseLook,
  useCloseFriends,
} from '@/data/close-friends-store';
import { getCurrentUser } from '@/data/auth-store';
import { showToast } from '@/data/toast-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * The ring colours on offer. The first eight are the ones the server starts a
 * list with, at random; the rest are there to pick.
 */
export const CLOSE_RING_COLORS = [
  '#22C55E', '#A855F7', '#F43F5E', '#F59E0B',
  '#06B6D4', '#3B82F6', '#EC4899', '#14B8A6',
  '#EF4444', '#84CC16', '#8B5CF6', '#FACC15',
] as const;

/**
 * Who is on your close-friends list, and how its stories look to them: the
 * ring colour, and an optional name and emoji, after WhatsApp's "Amigos
 * chegados". Changes to the list save as they happen; the look saves on Done.
 */
export function CloseFriendsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const list = useCloseFriends();
  const me = getCurrentUser();

  const [color, setColor] = useState('');
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    void refreshCloseFriends().then((cur) => {
      if (!cur) return;
      setColor(cur.color);
      setName(cur.name);
      setEmoji(cur.emoji);
    });
  }, [visible]);

  const friends = list?.friends ?? [];
  const ring = color || list?.color || CLOSE_RING_COLORS[0];
  const label = name.trim() || t('stories.privacy_close');

  const saveList = async (people: PickablePerson[]) => {
    try {
      await saveCloseFriends(people);
    } catch {
      showToast(t('stories.close_save_failed'), 'error');
    }
  };

  const done = async () => {
    if (!list) {
      onClose();
      return;
    }
    const changed = color !== list.color || name.trim() !== list.name || emoji.trim() !== list.emoji;
    if (changed) {
      setSaving(true);
      try {
        await saveCloseLook({ color, name: name.trim(), emoji: emoji.trim() });
      } catch {
        showToast(t('stories.close_save_failed'), 'error');
        setSaving(false);
        return;
      }
      setSaving(false);
    }
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenSafeArea style={styles.root} edges={['top', 'bottom']} extraTop={Spacing.sm}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={12} style={styles.headerSide} accessibilityRole="button">
            <Ionicons name="close" size={26} color={CameraColors.onStage} />
          </Pressable>
          <Text style={styles.title} numberOfLines={1}>
            {t('stories.privacy_close')}
          </Text>
          <Pressable
            onPress={done}
            disabled={saving}
            hitSlop={12}
            style={[styles.headerSide, styles.headerRight]}
            accessibilityRole="button"
          >
            {saving ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Text style={[styles.done, { color: colors.primary }]}>{t('common.done')}</Text>
            )}
          </Pressable>
        </View>

        {!list ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <KeyboardAwareScrollView keyboardDismissMode={DRAG_AWAY} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            {/* How the ring and the label look on your stories. */}
            <View style={styles.preview}>
              <View style={[styles.previewRing, { borderColor: ring }]}>
                <Avatar uri={me?.avatar_uri} id={me?.id} username={me?.username} size={76} />
              </View>
              <View style={[styles.previewChip, { borderColor: ring }]}>
                {emoji.trim() ? <Text style={styles.previewEmoji}>{emoji.trim()}</Text> : (
                  <Ionicons name="star" size={13} color={ring} />
                )}
                <Text style={styles.previewLabel} numberOfLines={1}>
                  {label}
                </Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>{t('stories.close_ring_color')}</Text>
            <View style={styles.swatches}>
              {CLOSE_RING_COLORS.map((c) => {
                const on = ring.toUpperCase() === c;
                return (
                  <Pressable
                    key={c}
                    onPress={() => setColor(c)}
                    hitSlop={4}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={t('stories.close_ring_color')}
                    style={[styles.swatch, { backgroundColor: c }, on && styles.swatchOn]}
                  >
                    {on ? <Ionicons name="checkmark" size={16} color="#FFF" /> : null}
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.fields}>
              <View style={[styles.field, styles.emojiField]}>
                <Text style={styles.fieldLabel}>{t('stories.close_emoji')}</Text>
                <TextInput
                  value={emoji}
                  onChangeText={setEmoji}
                  maxLength={8}
                  placeholder="⭐"
                  placeholderTextColor={CameraColors.onStageFaint}
                  style={[styles.input, styles.emojiInput]}
                />
              </View>
              <View style={[styles.field, styles.nameField]}>
                <Text style={styles.fieldLabel}>{t('stories.close_name')}</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  maxLength={40}
                  placeholder={t('stories.privacy_close')}
                  placeholderTextColor={CameraColors.onStageFaint}
                  style={styles.input}
                />
              </View>
            </View>
            <Text style={styles.hint}>{t('stories.close_look_hint')}</Text>

            <View style={styles.listHead}>
              <Text style={styles.sectionTitle}>{t('stories.close_included', { count: friends.length })}</Text>
              <Pressable
                onPress={() => setPicking(true)}
                style={[styles.editBtn, { backgroundColor: CameraColors.controlActive }]}
                accessibilityRole="button"
              >
                <Ionicons name={friends.length ? 'create-outline' : 'person-add-outline'} size={15} color={CameraColors.onStage} />
                <Text style={styles.editText}>
                  {friends.length ? t('stories.close_edit') : t('stories.close_add')}
                </Text>
              </Pressable>
            </View>

            {friends.length === 0 ? (
              <Text style={styles.hint}>{t('stories.close_empty')}</Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.people}>
                {friends.map((p) => (
                  <View key={p.id} style={styles.person}>
                    <View>
                      <View style={[styles.personRing, { borderColor: ring }]}>
                        <Avatar uri={p.avatarUri} id={p.id} username={p.username || p.name} size={54} />
                      </View>
                      <Pressable
                        onPress={() => void saveList(friends.filter((x) => x.id !== p.id))}
                        hitSlop={8}
                        style={styles.remove}
                        accessibilityRole="button"
                        accessibilityLabel={`${t('common.remove')} ${p.name}`}
                      >
                        <Ionicons name="close" size={12} color="#FFF" />
                      </Pressable>
                    </View>
                    <Text style={styles.personName} numberOfLines={1}>
                      {p.name || p.username}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </KeyboardAwareScrollView>
        )}
      </ScreenSafeArea>

      <PeoplePicker
        visible={picking}
        title={t('stories.privacy_close')}
        confirmLabel={t('common.done')}
        initialPicked={friends}
        allowEmpty
        selectAll
        onClose={() => setPicking(false)}
        onConfirm={(people) => void saveList(people)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CameraColors.stage },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  headerSide: { width: 72 },
  headerRight: { alignItems: 'flex-end' },
  title: { ...Typography.h3, flex: 1, textAlign: 'center', color: CameraColors.onStage },
  done: { ...Typography.body, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl },
  preview: { alignItems: 'center', paddingVertical: Spacing.lg },
  previewRing: { padding: 4, borderRadius: 999, borderWidth: 3 },
  previewChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: -12,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    backgroundColor: CameraColors.surface,
    maxWidth: 240,
  },
  previewEmoji: { fontSize: 14 },
  previewLabel: { ...Typography.caption, fontWeight: '700', color: CameraColors.onStage },
  sectionTitle: {
    ...Typography.caption,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    color: CameraColors.onStageMuted,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  swatch: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  swatchOn: { borderWidth: 3, borderColor: '#FFF' },
  fields: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.lg },
  field: { gap: Spacing.xs },
  emojiField: { width: 80 },
  nameField: { flex: 1 },
  fieldLabel: { ...Typography.caption, color: CameraColors.onStageMuted },
  input: {
    ...Typography.body,
    color: CameraColors.onStage,
    backgroundColor: CameraColors.surface,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  emojiInput: { textAlign: 'center' },
  hint: { ...Typography.caption, color: CameraColors.onStageFaint, marginTop: Spacing.sm },
  listHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: Spacing.md },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    marginBottom: Spacing.sm,
  },
  editText: { ...Typography.caption, fontWeight: '700', color: CameraColors.onStage },
  people: { gap: Spacing.md, paddingVertical: Spacing.sm },
  person: { width: 66, alignItems: 'center', gap: 4 },
  personRing: { padding: 2, borderRadius: 999, borderWidth: 2 },
  remove: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(60,60,67,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  personName: { ...Typography.caption, color: CameraColors.onStage },
});
