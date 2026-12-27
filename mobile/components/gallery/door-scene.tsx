import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Scene, SCENE } from '@/components/gallery/scene';
import { useTable } from '@/components/play/table-theme';
import { Thread } from '@/components/web-games/thread';
import { Radii } from '@/constants/theme';
import { useDeclaredAge } from '@/data/creations/age-store';
import { shownTo, useGalleryHome } from '@/data/creations/gallery';
import type { Item, Kind } from '@/data/creations/model';
import type { Line } from '@/data/web-games/model';

/** Where three pictures lie, behind and in front, in parts of the door's height. */
const FAN = [
  { x: -0.3, y: 0.05, turn: -9, size: 0.62 },
  { x: 0.3, y: 0.05, turn: 9, size: 0.62 },
  { x: 0, y: 0, turn: 0, size: 0.74 },
] as const;
const LOOP: Line = [[40, 720], [200, 620], [330, 380], [450, 260], [540, 360], [490, 540], [380, 520], [410, 320], [590, 230], [790, 330], [950, 220]];

/** The three that a door shows: of this kind if there are enough, or of any, and never more than one by the same hand if it can be helped. */
export function pickFan(all: readonly Item[], kind: Kind | undefined): Item[] {
  const once = [...new Map(all.filter((it) => !it.house && (!kind || it.kind === kind)).map((it) => [it.id, it])).values()];
  const hands = new Set<string>();
  const first = once.filter((it) => (hands.has(it.by.handle) ? false : (hands.add(it.by.handle), true)));
  return [...first, ...once.filter((it) => !first.includes(it))].slice(0, FAN.length);
}

/** What stands for the gallery wherever there is a way into it: a few of the things that are in it, held like cards. `bare`: on what is already there. */
export function GalleryDoorScene({ kind, w, h, bare }: { kind?: Kind; w: number; h: number; bare?: boolean }) {
  const c = useTable();
  const { home } = useGalleryHome();
  const age = useDeclaredAge();
  const fan = useMemo(() => pickFan(shownTo((home?.sections ?? []).flatMap((s) => s.items), age), kind), [home, age, kind]);
  const ground = { width: w, height: h, backgroundColor: bare ? undefined : c.quiet };
  if (fan.length < FAN.length) {
    return <View aria-hidden style={[styles.door, ground]}><Thread line={LOOP} w={w} h={h} /></View>;
  }
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[styles.door, ground]}>
      {FAN.map(({ x, y, turn, size }, i) => {
        // The one in front is the first of them.
        const item = fan[(i + 1) % FAN.length];
        const tall = h * size;
        const across = tall / SCENE;
        const spread = Math.min(w, h * 1.5);
        return (
          <View key={item.id} style={[styles.card, { width: across, height: tall, left: w / 2 - across / 2 + spread * x, top: h * 0.5 - tall / 2 + h * y, borderColor: c.tile, transform: [{ rotate: `${turn}deg` }] }]}>
            <Scene item={item} w={across} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  door: { overflow: 'hidden' },
  card: { position: 'absolute', borderRadius: Radii.md, borderWidth: 2, overflow: 'hidden' },
});
