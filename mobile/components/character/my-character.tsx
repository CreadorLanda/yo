import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, ListRow } from '@/components/gallery/list-row';
import { useTable } from '@/components/play/table-theme';
import { Spacing } from '@/constants/theme';
import { freshenLook, useMyFace } from '@/data/character/store';
import { useHousePage } from '@/data/web-games/store';
import { t } from '@/i18n';

export const openMirror = () => router.push('/character' as Href);

/** The face of their character, or a round place for one that was not drawn yet. */
export function MyFace({ size }: { size: number }) {
  const c = useTable();
  const face = useMyFace();
  const round = { width: size, height: size, borderRadius: size / 2, backgroundColor: c.quiet };
  if (face) return <Image source={face} style={round} contentFit="cover" accessible={false} />;
  return (
    <View style={[round, styles.middle]}>
      <Ionicons name="happy-outline" size={size * 0.56} color={c.soft} />
    </View>
  );
}

/** The way to the mirror, from the profile and from what one has. A server without a mirror has no way to it. */
export function MyCharacter({ where }: { where: 'mine' | 'profile' }) {
  const page = useHousePage('espelho');
  useEffect(() => void freshenLook(), []);
  if (!page) return null;
  const card = (
    <Card>
      <ListRow lead={<MyFace size={46} />} title={t('character.title')} line={t('character.line')} onPress={openMirror} />
    </Card>
  );
  return where === 'profile' ? <View style={styles.apart}>{card}</View> : card;
}

const styles = StyleSheet.create({ middle: { alignItems: 'center', justifyContent: 'center' }, apart: { marginTop: Spacing.lg, marginHorizontal: Spacing.lg } });
