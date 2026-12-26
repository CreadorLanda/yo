import { File } from 'expo-file-system';

import { exportWear } from '@/data/lens/bake';
import { isBare, type Wear } from '@/data/lens/look';
import { untag, untagged } from '@/data/untag-media';
import { filmBps, needsCompression, targetSizeMB } from '@/data/video-compress';

/**
 * Get a video ready to send (#535): encoded down to a size that is quick to
 * upload and to fetch, and cut to a stretch in the same pass when one is
 * given. The native module is loaded on use, so an over-the-air update on a
 * build made before it existed degrades to sending the file as it is.
 *
 * What goes out does not say where it was filmed: phones write the place in the
 * file, and whoever sees the video can download it.
 *
 * Without a filter it never throws: any failure returns the original, and the
 * upload then succeeds or fails on its own terms. When cutting, the same `uri`
 * coming back is how the caller knows that nothing was cut.
 *
 * With one it does: the filter, the cut and the size are all done in one
 * encoding, and a video that went out without the filter somebody saw on it
 * would be another video.
 */
export type PreparedVideo = { uri: string; durationMs?: number };

function sizeOf(uri: string): number | null {
  try {
    if (uri.startsWith('content://')) return null;
    return new File(uri).size;
  } catch {
    return null;
  }
}

export async function prepareVideo(
  uri: string,
  opts: {
    startMs?: number;
    endMs?: number;
    spanMs: number;
    /** For a chat: a file up to this many bytes goes as it is, and a larger one comes out below it. */
    onlyAbove?: number;
    /** The filter that it goes with, put on it here. */
    wear?: Wear;
    progress?: (at: number) => void;
  },
): Promise<PreparedVideo> {
  const cutting = opts.startMs != null && opts.endMs != null;
  const size = sizeOf(uri);
  if (opts.wear && !isBare(opts.wear)) {
    const cut = cutting ? { startMs: Math.round(opts.startMs as number), endMs: Math.round(opts.endMs as number) } : undefined;
    const out = await exportWear(uri, opts.wear, { cut, bitRate: filmBps(cutting ? null : size, opts.spanMs), progress: opts.progress });
    return { uri: out.uri, durationMs: out.durationMs };
  }
  const asItIs = opts.onlyAbove != null ? size != null && size <= opts.onlyAbove : !needsCompression(size, opts.spanMs);
  if (!cutting && asItIs) return { uri: untagged(uri) };
  const uncut = () => ({ uri: cutting ? uri : untagged(uri) });
  try {
    const { MediaToolkit } = await import('react-native-media-toolkit');
    const out = await MediaToolkit.compressVideo(uri, {
      ...(cutting ? { startTime: Math.round(opts.startMs as number), endTime: Math.round(opts.endMs as number) } : {}),
      targetSizeInMB: targetSizeMB(opts.spanMs, opts.onlyAbove),
      minResolution: 540,
    });
    if (!out?.uri) return uncut();
    untag(out.uri);
    return { uri: out.uri, durationMs: out.duration > 0 ? out.duration : undefined };
  } catch {
    return uncut();
  }
}
