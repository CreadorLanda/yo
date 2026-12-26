import { useEffect, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { MyFace, openMirror } from '@/components/character/my-character';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { hasMet, meetCharacter } from '@/data/character/store';
import { t } from '@/i18n';

const STAYS = 9000;

/**
 * The first time that a game draws this person: who they are in it, and the way to be somebody else. A line over the game
 * for a while, which goes by itself and never comes again. The game goes on under it.
 */
export function MeetCharacter() {
  const [shown, setShown] = useState(() => !hasMet());
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => {
      meetCharacter();
      setShown(false);
    }, STAYS);
    return () => clearTimeout(timer);
  }, [shown]);
  if (!shown) return null;
  const go = () => {
    meetCharacter();
    setShown(false);
    openMirror();
  };
  return (
    <Animated.View entering={FadeInDown.duration(260)} exiting={FadeOut.duration(160)} style={styles.place} pointerEvents="box-none" accessibilityLiveRegion="polite">
      <Pressable onPress={go} style={({ pressed }) => [styles.pill, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`${t('character.you')}. ${t('character.change')}`}>
        <MyFace size={34} />
        <Text style={[Typography.label, styles.words]} numberOfLines={2} maxFontSizeMultiplier={1.4}>{t('character.you')}</Text>
        <Text style={[Typography.label, styles.change]} maxFontSizeMultiplier={1.4}>{t('character.change')}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Under the person and over the thumbs: what a game writes is up there.
  place: { position: 'absolute', bottom: '22%', left: Spacing.md, right: Spacing.md, alignItems: 'center' },
  pill: { minHeight: Sizes.hitTarget, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingLeft: 6, paddingRight: Spacing.lg, paddingVertical: 5, borderRadius: Radii.pill, backgroundColor: PlayColors.scrim, maxWidth: '100%' },
  words: { color: PlayColors.onScrim, flexShrink: 1 },
  change: { color: PlayColors.gold, marginLeft: Spacing.xs },
  pressed: { opacity: 0.75 },
});
