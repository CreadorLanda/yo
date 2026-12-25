import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useLiveLook } from '@/components/live/live-parts';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { uploadMedia } from '@/data/api/media';
import type { LiveLook } from '@/data/live-look';
import { t } from '@/i18n';

/**
 * An optional cover for the live (#349): a picture from the library, or a
 * still taken right now when there is a camera behind the form. It is shown
 * to people while the live loads. Uploaded as soon as it is chosen, so that
 * going live is not held up by it; if it fails the live simply has none.
 */
export function LiveCoverPicker({
  onChange,
  snapshot,
}: {
  /** The uploaded cover's media id, or null with none. */
  onChange: (mediaId: string | null) => void;
  /** Takes a still from the camera behind the form, when there is one. */
  snapshot?: () => Promise<string | null>;
}) {
  const look = useLiveLook();
  const styles = useMemo(() => make(look), [look]);
  const [uri, setUri] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'uploading' | 'failed'>('idle');

  const accept = async (local: string | null) => {
    if (!local) return;
    setUri(local);
    setState('uploading');
    onChange(null);
    try {
      const up = await uploadMedia({ uri: local, mimeType: 'image/jpeg' });
      setState('idle');
      onChange(up.id);
    } catch {
      setState('failed');
      onChange(null);
    }
  };

  const fromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [9, 16],
      quality: 0.85,
    });
    if (!res.canceled && res.assets?.[0]) await accept(res.assets[0].uri);
  };

  const clear = () => {
    setUri(null);
    setState('idle');
    onChange(null);
  };

  return (
    <View style={styles.row}>
      {uri ? (
        <View style={styles.thumbWrap}>
          <Image source={{ uri }} style={styles.thumb} contentFit="cover" />
          {state === 'uploading' ? (
            <View style={styles.over}>
              <ActivityIndicator color={CameraColors.onStage} />
            </View>
          ) : null}
          <Pressable onPress={clear} hitSlop={8} style={styles.remove} accessibilityRole="button" accessibilityLabel={t('live.cover_remove')}>
            <Ionicons name="close" size={14} color={CameraColors.onStage} />
          </Pressable>
        </View>
      ) : null}
      <View style={styles.actions}>
        <Text style={styles.label}>{t('live.cover')}</Text>
        <View style={styles.buttons}>
          <Pressable onPress={fromLibrary} style={styles.btn} accessibilityRole="button">
            <Ionicons name="image-outline" size={16} color={look.text} />
            <Text style={styles.btnText}>{t('live.cover_pick')}</Text>
          </Pressable>
          {snapshot ? (
            <Pressable onPress={async () => accept(await snapshot())} style={styles.btn} accessibilityRole="button">
              <Ionicons name="camera-outline" size={16} color={look.text} />
              <Text style={styles.btnText}>{t('live.cover_snap')}</Text>
            </Pressable>
          ) : null}
        </View>
        {state === 'failed' ? <Text style={styles.failed}>{t('live.cover_failed')}</Text> : null}
      </View>
    </View>
  );
}

const make = (look: LiveLook) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  thumbWrap: { width: 44, height: 78, borderRadius: Radii.sm, overflow: 'hidden', backgroundColor: look.chip },
  thumb: { width: '100%', height: '100%' },
  over: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.4)' },
  remove: { position: 'absolute', top: 2, right: 2, borderRadius: Radii.pill, backgroundColor: 'rgba(0,0,0,0.55)', padding: 2 },
  actions: { flex: 1, gap: Spacing.xs },
  label: { ...Typography.caption, color: look.soft },
  buttons: { flexDirection: 'row', gap: Spacing.sm },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    backgroundColor: look.chip,
  },
  btnText: { ...Typography.label, color: look.text },
  failed: { ...Typography.caption, color: look.soft },
});
