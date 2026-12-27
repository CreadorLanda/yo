import { Asset } from 'expo-asset';

/** Pictures of ours to try a filter on (`scripts/lens-samples.ts`): faces dark and light, a sky, and strong colours. */
export const SAMPLES = ['friends', 'bay', 'table'] as const;
export type Sample = (typeof SAMPLES)[number];

const FILES: Readonly<Record<Sample, number>> = {
  friends: require('@/assets/lens-samples/friends.jpg'),
  bay: require('@/assets/lens-samples/bay.jpg'),
  table: require('@/assets/lens-samples/table.jpg'),
};

/** Its address, as that of any other photo. */
export async function sampleUri(name: Sample): Promise<string> {
  const asset = Asset.fromModule(FILES[name]);
  await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}
