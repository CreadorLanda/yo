import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { openMirror } from '@/components/character/my-character';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { hasMet, meetCharacter, myFace } from '@/data/character/store';
import { seesLookUntold, setShown as putShown, shownTo } from '@/data/creations/grants';
import { installed } from '@/data/creations/installed';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { t } from '@/i18n';

const STAYS = 9000;

/**
 * A line over a game that draws this person, for a while. It goes by itself and never comes again, and the game goes on
 * under it. In a game of a creator that they said yes to before anybody told them of their character: that it sees it, and
 * the way not to show it. Otherwise, the first time of all: who they are, and the way to be somebody else.
 */
export function MeetCharacter({ game, name }: { game: string; name: string }) {
  const [untold] = useState(() => seesLookUntold(game));
  // Whoever does not show it to this game is not in it as themselves.
  const [shown, setShown] = useState(() => untold || (!hasMet() && shownTo(game).look));
  const say = (look: boolean) => {
    const it = installed(game);
    if (it) putShown(game, { ...it.shown, look });
  };
  const done = useStableCallback((look: boolean) => {
    meetCharacter();
    if (untold) say(look);
    setShown(false);
  });
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => {
      done(true);
    }, STAYS);
    return () => clearTimeout(timer);
  }, [shown, done]);
  if (!shown) return null;
  const go = () => {
    done(!untold);
    if (!untold) openMirror();
  };
  const face = myFace();
  const [words, way] = untold ? [t('character.sees', { name }), t('character.hide')] : [t('character.you'), t('character.change')];
  return (
    <Animated.View entering={FadeInDown.duration(260)} exiting={FadeOut.duration(160)} style={styles.place} pointerEvents="box-none" accessibilityLiveRegion="polite">
      <Pressable onPress={go} style={({ pressed }) => [styles.pill, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`${words}. ${way}`}>
        {face ? <Image source={face} style={styles.face} contentFit="cover" accessible={false} /> : null}
        <Text style={[Typography.label, styles.words]} numberOfLines={2} maxFontSizeMultiplier={1.4}>{words}</Text>
        <Text style={[Typography.label, styles.change]} maxFontSizeMultiplier={1.4}>{way}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Under the person and over the thumbs: what a game writes is up there.
  place: { position: 'absolute', bottom: '22%', left: Spacing.md, right: Spacing.md, alignItems: 'center' },
  pill: { minHeight: Sizes.hitTarget, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingLeft: Spacing.md, paddingRight: Spacing.lg, paddingVertical: 5, borderRadius: Radii.pill, backgroundColor: PlayColors.scrim, maxWidth: '100%' },
  // Only one that is there already: this is no moment to draw anything more.
  face: { width: 34, height: 34, borderRadius: 17, marginLeft: -6 },
  words: { color: PlayColors.onScrim, flexShrink: 1 },
  change: { color: PlayColors.gold, marginLeft: Spacing.xs },
  pressed: { opacity: 0.75 },
});
