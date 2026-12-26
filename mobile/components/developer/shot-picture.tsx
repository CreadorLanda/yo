import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Radii } from '@/constants/theme';
import { api, getBaseUrl } from '@/data/api/client';
import { dataAddress, pictureKind } from '@/data/picture-bytes';
import { t } from '@/i18n';

const SHOWN = 190;
const BYTES_MOST = 4 * 2 ** 20;

/** Read with the session of whoever is looking, since it is only theirs to see, and only from our own server. */
async function bring(uri: string): Promise<string> {
  const base = getBaseUrl().replace(/\/+$/, '');
  const path = uri.startsWith('/') && !uri.startsWith('//') ? uri : uri.startsWith(`${base}/`) ? uri.slice(base.length) : null;
  if (!path) throw new Error('not ours');
  const res = await api.raw(path);
  if (!res.ok) throw new Error(String(res.status));
  const bytes = new Uint8Array(await res.arrayBuffer());
  const kind = bytes.length <= BYTES_MOST ? pictureKind(bytes) : null;
  if (!kind) throw new Error('no picture');
  return dataAddress(bytes, kind);
}

/** The screen of somebody who tests, as they sent it. A piece of it at first, and all of it at a touch. */
export function ShotPicture({ uri, label }: { uri: string; label: string }) {
  const c = useTable();
  const [shown, setShown] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [whole, setWhole] = useState(false);
  const [shape, setShape] = useState(0);
  useEffect(() => {
    let here = true;
    bring(uri).then((it) => here && setShown(it), () => here && setFailed(true));
    return () => {
      here = false;
    };
  }, [uri, attempt]);
  if (failed) return <View style={styles.again}><TableButton small label={t('gallery.again')} onPress={() => { setFailed(false); setAttempt((n) => n + 1); }} /></View>;
  return (
    <Pressable onPress={() => setWhole(!whole)} disabled={!shown} style={[styles.frame, { backgroundColor: c.quiet }, whole && shape ? { aspectRatio: shape } : { height: SHOWN }]} accessibilityRole="imagebutton" accessibilityLabel={label} aria-expanded={whole}>
      {shown ? (
        <Image source={shown} style={StyleSheet.absoluteFill} contentFit={whole ? 'contain' : 'cover'} contentPosition="top" transition={140} onLoad={({ source }) => setShape(source.width / Math.max(1, source.height))} />
      ) : (
        <ActivityIndicator color={c.soft} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', borderRadius: Radii.lg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  again: { alignSelf: 'flex-start' },
});
