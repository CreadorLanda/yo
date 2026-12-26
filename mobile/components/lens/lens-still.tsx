import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { isBare, type Wear } from '@/data/lens/look';
import { drawn, openPhoto, type OpenPhoto } from '@/data/lens/painter';
import { useMade } from '@/hooks/use-lens';
import { useFirstPicture } from '@/hooks/use-tiles';

/** A finger that moves a slider asks for more pictures than can be drawn. */
const WAIT_MS = 40;
/** Of the longer side of what is drawn: no more than a phone shows. */
const MOST = 1440;

/**
 * A photo, or the first moment of a video, with its filter on, that does not
 * move: a slide that is not being looked at, a thumbnail, and the photo itself on
 * a phone where our module does not run.
 */
export function LensStill({ uri, kind = 'image', wear, whole = false, style }: { uri: string; kind?: 'image' | 'video'; wear: Wear; /** Nothing of it cut, instead of all of the room covered. */ whole?: boolean; style?: StyleProp<ViewStyle> }) {
  const made = useMade(wear);
  const [room, setRoom] = useState<{ width: number; height: number } | null>(null);
  const [picture, setPicture] = useState<{ of: string; uri: string } | null>(null);
  const [photo, setPhoto] = useState<{ of: string; photo: OpenPhoto } | null>(null);
  const wanted = !isBare(wear);
  const first = useFirstPicture(uri, kind);

  useEffect(() => {
    if (!wanted || !first) return;
    let on = true;
    let open: OpenPhoto | null = null;
    void (async () => {
      open = await openPhoto(first, MOST);
      if (on && open) setPhoto({ of: uri, photo: open });
      else open?.drop();
    })().catch(() => {});
    return () => {
      on = false;
      setPhoto(null);
      open?.drop();
    };
  }, [uri, first, wanted]);

  useEffect(() => {
    if (!made || !room || photo?.of !== uri) return;
    let on = true;
    const by = whole ? Math.min(room.width / photo.photo.width, room.height / photo.photo.height) : 0;
    const size = by ? { width: Math.max(1, Math.round(photo.photo.width * by)), height: Math.max(1, Math.round(photo.photo.height * by)) } : room;
    const timer = setTimeout(() => {
      drawn(photo.photo, made, wear, size).then(
        (it) => on && setPicture({ of: uri, uri: it }),
        () => {},
      );
    }, WAIT_MS);
    return () => {
      on = false;
      clearTimeout(timer);
    };
  }, [made, photo, room, whole, uri, wear]);

  const dense = PixelRatio.get();
  const fit = whole ? 'contain' : 'cover';
  return (
    <View
      style={style}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        const fits = Math.min(dense, MOST / Math.max(1, width, height));
        const next = { width: Math.max(1, Math.round(width * fits)), height: Math.max(1, Math.round(height * fits)) };
        setRoom((was) => (was?.width === next.width && was.height === next.height ? was : next));
      }}
    >
      {first ? <Image source={{ uri: first }} style={StyleSheet.absoluteFill} contentFit={fit} /> : null}
      {/* Until it is drawn there is the photo as it is, and not a hole. */}
      {wanted && picture?.of === uri ? <Image source={picture.uri} style={StyleSheet.absoluteFill} contentFit={fit} transition={0} /> : null}
    </View>
  );
}
