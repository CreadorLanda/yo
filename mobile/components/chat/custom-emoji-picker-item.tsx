import { Pressable, StyleSheet } from 'react-native';

import { CachedImage } from '@/components/ui/cached-image';
import { Spacing } from '@/constants/theme';
import type { StickerDTO } from '@/data/api/stickers';

export function CustomEmojiPickerItem({
  sticker,
  size,
  onPick,
}: {
  sticker: StickerDTO;
  size: number;
  onPick: (sticker: StickerDTO) => void;
}) {
  const label = sticker.name || sticker.emojis || 'Custom emoji';

  return (
    <Pressable
      onPress={() => onPick(sticker)}
      style={[styles.item, { width: size, height: size, padding: Spacing.xs }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <CachedImage url={sticker.url} style={styles.image} contentFit="contain" transition={100} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: { alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
});
