import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Drawing, useDrawingId } from '@/components/play/drawing';
import { CARD_RATIO, makaCard } from '@/components/play/drawings/cards';
import { bottleCap, button4, chessPiece } from '@/components/play/drawings/pieces';
import { Text } from '@/components/ui/text';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { IntroHues, IntroPictures } from '@/constants/theme';
import type { IntroCard, IntroDeck } from '@/data/intro-cards';
import { useTheme } from '@/hooks/use-theme';
import { withAlpha } from '@/data/theme-model';

import { bubble, key, padlock, picture, pinRow, podium, shield, storyTop, writing } from './drawings';

/** What the scenes are laid out on. The card scales it to the room there is. */
export const STAGE_W = 320;
export const STAGE_H = 216;

const MARK = require('@/assets/images/splash-icon.png');

/** One thing in a scene: where its middle is, how large it is, and how near. What is nearer moves more. */
export type Prop = {
  x: number;
  y: number;
  w: number;
  h: number;
  turn?: number;
  /** 0 is the far wall, 1 is in the hand. */
  near: number;
  /** A card or a picture: it lies flat and throws a shadow. */
  flat?: number;
  what: ReactNode;
};

/** The things on the card with this id, back to front. */
export function useScene(deck: IntroDeck, card: IntroCard, s: number): Prop[] {
  const id = useDrawingId();
  const { colors, isDark } = useTheme();
  const which = `${deck}.${card.id}`;
  return useMemo(() => {
    const hue = IntroHues[card.hue];
    const paper = { sheet: colors.surfaceElevated, edge: colors.border, line: isDark ? colors.textMuted : colors.border };
    const draw = (svg: string, x: number, y: number, w: number, h: number, near: number, rest: Partial<Prop> = {}): Prop => ({ x, y, w, h, near, ...rest, what: <Drawing svg={svg} w={w * s} h={h * s} /> });
    /** A small round thing with an icon on it. */
    const token = (icon: keyof typeof Ionicons.glyphMap, x: number, y: number, size: number, near: number, on: { from: string; ink: string } = hue): Prop => ({
      x, y, w: size, h: size, near,
      what: (
        <View style={[styles.token, { width: size * s, height: size * s, backgroundColor: on.from, borderColor: paper.sheet, borderWidth: 3 * s }]}>
          <Ionicons name={icon} size={size * 0.46 * s} color={on.ink} />
        </View>
      ),
    });
    const { dusk, sea, field, person } = IntroPictures;

    switch (which) {
      case 'welcome.hello':
        return [
          draw(bubble(`${id}1`, paper.sheet, paper.line, { lines: [70, 92] }), 70, 60, 112, 60, 0.35, { turn: -7 }),
          { x: 160, y: 108, w: 164, h: 164, near: 0.55, what: <Image source={MARK} style={{ width: 164 * s, height: 164 * s }} contentFit="contain" accessible={false} /> },
          draw(writing(paper.sheet, hue.from), 252, 66, 82, 55, 0.8, { turn: 6 }),
          token('heart', 262, 152, 48, 1, IntroHues.stories),
          token('videocam', 62, 150, 44, 0.9, IntroHues.private),
        ];
      case 'welcome.private':
        return [
          draw(bubble(`${id}1`, paper.sheet, paper.line, { lines: [88, 60] }), 84, 62, 142, 76, 0.3, { turn: -4 }),
          draw(bubble(`${id}2`, hue, withAlpha(hue.ink, 0.85), { mine: true, lines: [92, 64] }), 236, 146, 142, 76, 0.45, { turn: 3 }),
          draw(padlock(id, hue), 160, 106, 102, 122, 0.95),
          token('call', 256, 58, 42, 0.75),
          token('checkmark', 66, 158, 38, 0.8),
        ];
      case 'welcome.stories':
        return [
          draw(picture(`${id}1`, 92, 136, sea, paper.sheet), 82, 112, 92, 136, 0.3, { turn: -13, flat: 14 }),
          draw(picture(`${id}2`, 92, 136, field, paper.sheet), 238, 112, 92, 136, 0.35, { turn: 13, flat: 14 }),
          draw(picture(`${id}3`, 108, 160, dusk, paper.sheet), 160, 106, 108, 160, 0.7, { flat: 16 }),
          draw(storyTop(id, hue, hue.ink), 160, 48, 108, 44, 0.7),
          token('star', 220, 172, 50, 1, { from: IntroHues.private.from, ink: IntroHues.private.ink }),
          token('people', 100, 40, 40, 0.85),
        ];
      // Only the games that are there for everybody, whatever the server has turned on.
      case 'welcome.play':
        return [
          draw(makaCard('b', '2', `${id}1`), 92, 102, 82, 82 * CARD_RATIO, 0.35, { turn: -16, flat: 8 }),
          draw(makaCard('r', '7', `${id}2`), 228, 102, 82, 82 * CARD_RATIO, 0.4, { turn: 15, flat: 8 }),
          draw(chessPiece('n', !isDark, `${id}3`), 160, 104, 152, 152, 0.8),
          draw(bottleCap(true, true), 70, 166, 58, 58, 0.95),
          draw(button4(true), 252, 168, 56, 56, 1),
        ];
      case 'welcome.safe':
        return [
          draw(key(`${id}1`, IntroHues.play), 250, 74, 104, 49, 0.5, { turn: -24 }),
          draw(shield(id, hue), 150, 92, 132, 154, 0.6),
          draw(pinRow(paper, hue.from), 160, 176, 172, 47, 1),
          token('notifications', 70, 72, 42, 0.8),
        ];
      case 'news.ranking':
        return [
          draw(podium(id, hue), 160, 164, 236, 88, 0.3),
          draw(bottleCap(true, true), 84, 100, 66, 66, 0.7),
          draw(chessPiece('k', !isDark, `${id}2`), 160, 74, 122, 122, 0.8),
          draw(button4(true), 236, 112, 62, 62, 0.75),
          token('trophy', 258, 48, 46, 1),
          token('flame', 62, 50, 38, 0.9, IntroHues.stories),
        ];
      case 'news.layout':
        return [
          { x: 160, y: 108, w: 190, h: 194, near: 0.2, what: <View style={{ flex: 1, borderRadius: 22 * s, backgroundColor: paper.sheet, borderWidth: s, borderColor: paper.edge }} /> },
          draw(picture(`${id}1`, 84, 86, dusk, paper.sheet), 114, 60, 84, 86, 0.35),
          draw(picture(`${id}2`, 84, 86, person, paper.sheet), 206, 60, 84, 86, 0.5),
          draw(picture(`${id}3`, 84, 86, sea, paper.sheet), 114, 156, 84, 86, 0.5),
          draw(picture(`${id}4`, 90, 92, field, paper.sheet), 220, 162, 90, 92, 1, { turn: 9, flat: 14 }),
          token('play', 114, 156, 38, 0.6),
          token('add', 268, 116, 40, 1),
        ];
      case 'news.gif':
        return [
          draw(picture(`${id}1`, 128, 112, person, paper.sheet), 128, 100, 128, 112, 0.35, { turn: -9, flat: 16 }),
          draw(picture(`${id}2`, 128, 112, person, paper.sheet), 178, 108, 128, 112, 0.55, { turn: 5, flat: 16 }),
          {
            x: 178, y: 168, w: 92, h: 46, near: 0.95,
            what: (
              <View style={[styles.tag, { backgroundColor: hue.from, borderColor: paper.sheet, borderWidth: 3 * s }]}>
                <Text style={{ color: hue.ink, fontSize: 21 * s, lineHeight: 27 * s, fontWeight: '800', letterSpacing: s }} allowFontScaling={false}>GIF</Text>
              </View>
            ),
          },
          token('happy', 72, 54, 44, 0.8),
          token('lock-closed', 268, 62, 40, 0.9),
        ];
      case 'news.seals': {
        const seal = (kind: 'verified' | 'brand' | 'institution' | 'official', x: number, y: number, size: number, near: number): Prop => ({
          x, y, w: size, h: size, near, what: <VerificationBadge kind={kind} size={size * s} animated={kind === 'verified'} interactive={false} />,
        });
        return [seal('institution', 78, 74, 72, 0.4), seal('brand', 244, 70, 74, 0.5), seal('official', 246, 162, 56, 0.9), seal('verified', 160, 112, 132, 0.7)];
      }
      case 'news.keys':
        return [
          draw(bubble(`${id}1`, paper.sheet, paper.line, { lines: [86, 58] }), 82, 62, 130, 70, 0.3, { turn: -5 }),
          draw(padlock(id, hue), 166, 96, 104, 125, 0.65),
          draw(key(`${id}2`, IntroHues.play), 256, 88, 104, 49, 0.9, { turn: -28 }),
          draw(pinRow(paper, hue.from, 6), 160, 182, 172, 47, 1),
        ];
      default:
        return [{ x: 160, y: 108, w: 164, h: 164, near: 0.55, what: <Image source={MARK} style={{ width: 164 * s, height: 164 * s }} contentFit="contain" accessible={false} /> }];
    }
  }, [which, card.hue, s, id, colors, isDark]);
}

const styles = StyleSheet.create({
  token: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  tag: { flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
});
