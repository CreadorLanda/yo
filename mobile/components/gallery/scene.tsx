import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ChatScene } from '@/components/gallery/chat-scene';
import { CreationIcon } from '@/components/gallery/creation-icon';
import { Wear } from '@/components/gallery/wear';
import { SCENE } from '@/components/gallery/scene-shape';
import { useTable } from '@/components/play/table-theme';
import { Thread } from '@/components/web-games/thread';
import { Radii } from '@/constants/theme';
import { useDesign } from '@/data/creations/designs';
import type { Item } from '@/data/creations/model';
import { COVER_CUT, COVER_SHAPE, coverIn } from '@/data/web-games/model';
import { useTheme } from '@/hooks/use-theme';

export { SCENE } from '@/components/gallery/scene-shape';

/**
 * A creation showing itself, `w` wide and as tall as `SCENE` says: a game by its
 * cover, a theme as a chat that wears it, a filter on a picture, and a mod by
 * what it puts in a chat. It is the same picture at any size, since the page of
 * a creation grows out of its tile. `large`: it is on its page, and may move.
 */
export function Scene({ item, w, h = w * SCENE, large = false }: { item: Item; w: number; h?: number; large?: boolean }) {
  switch (item.kind) {
    case 'game':
      return <GameScene item={item} w={w} h={h} large={large} />;
    case 'theme':
      return <ThemeScene item={item} w={w} h={h} large={large} />;
    case 'filter':
      return <PictureScene item={item} w={w} h={h} large={large} />;
    default:
      return <ModScene item={item} w={w} h={h} large={large} />;
  }
}

type Size = { item: Item; w: number; h: number; large: boolean };

/**
 * A picture fades in where nothing was. On its page it lies over the very same
 * one on the tile, which is seen until it is there, so it only has to appear.
 */
const comes = (large: boolean) => (large ? 0 : 160);

function GameScene({ item, w, h, large }: Size) {
  const c = useTable();
  const { colors, isDark } = useTheme();
  const tall = w / COVER_SHAPE;
  const top = tall * COVER_CUT;
  return (
    <View style={[styles.scene, { width: w, height: h, backgroundColor: large ? undefined : c.quiet }]}>
      {item.cover ? (
        <Image source={coverIn(item.cover, colors.primary, isDark)} style={[styles.cover, { top: -top, width: w, height: tall }]} contentFit="cover" cachePolicy="memory-disk" transition={comes(large)} accessible={false} />
      ) : (
        <Middle item={item} w={w} />
      )}
      {item.line && item.cover ? <Thread line={item.line} w={w} h={tall} top={top} /> : null}
    </View>
  );
}

function ThemeScene({ item, w, h, large }: Size) {
  const c = useTable();
  const pack = useDesign(item);
  if (!pack) return <View style={[styles.scene, { width: w, height: h, backgroundColor: large ? undefined : c.quiet }]}>{pack === null ? <Middle item={item} w={w} /> : null}</View>;
  return (
    <Wear pack={pack}>
      <ChatScene w={w} h={h} flows={large} />
    </Wear>
  );
}

function PictureScene({ item, w, h, large }: Size) {
  const c = useTable();
  return (
    <View style={[styles.scene, { width: w, height: h, backgroundColor: large ? undefined : c.quiet }]}>
      {item.cover ? <Image source={item.cover} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={comes(large)} accessible={false} /> : <Middle item={item} w={w} />}
    </View>
  );
}

/** What it puts in a chat, coming up from below, and its icon over the corner of it. */
function ModScene({ item, w, h, large }: Size) {
  const c = useTable();
  const { colors } = useTheme();
  if (!item.cover) {
    return (
      <View style={[styles.scene, styles.middle, { width: w, height: h, backgroundColor: c.quiet }]}>
        <Middle item={item} w={w} />
      </View>
    );
  }
  const shown = w * 0.75;
  const from = w * 0.25;
  const mark = w * 0.21;
  return (
    <View style={[styles.scene, { width: w, height: h, backgroundColor: c.quiet }]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.primary, opacity: 0.1 }]} />
      <View style={[styles.sheet, { left: (w - shown) / 2, top: from, width: shown, height: h - from, borderTopLeftRadius: shown * 0.1, borderTopRightRadius: shown * 0.1, backgroundColor: c.tile }]}>
        <Image source={item.cover} style={{ width: shown, height: shown * (16 / 9) }} contentFit="cover" contentPosition="top" cachePolicy="memory-disk" transition={comes(large)} accessible={false} />
      </View>
      <View style={{ position: 'absolute', left: (w - shown) / 2 - mark * 0.24, top: from - mark * 0.5 }}>
        <CreationIcon uri={item.icon} name={item.name} size={mark} ring={c.tile} />
      </View>
    </View>
  );
}

function Middle({ item, w }: { item: Item; w: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.middle]}>
      <CreationIcon uri={item.icon} name={item.name} size={w * 0.44} />
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { overflow: 'hidden' },
  cover: { position: 'absolute', left: 0 },
  middle: { alignItems: 'center', justifyContent: 'center' },
  sheet: { position: 'absolute', overflow: 'hidden', borderTopLeftRadius: Radii.lg, borderTopRightRadius: Radii.lg },
});
