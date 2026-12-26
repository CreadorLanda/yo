import { EffectColors } from '@/constants/theme';
import type { CapturedItem } from '@/data/camera-modes';
import { effectFrom, planEffect } from '@/data/effect-motion';
import { effectSheets } from '@/data/effect-sheets';
import type { Wear } from '@/data/lens/look';
import { cellCrop, type StoryRender } from '@/data/story-layout';

/** The size of the finished video, the shape the effect was made for. */
const WIDTH = 720;
const HEIGHT = 1280;

/**
 * A clip and its effect, for the server to make into one video.
 *
 * `fromMs` is how much of the start was cut. `silent` when a song plays over it.
 * `wear`: the filter that is not in the clip yet. The phone puts it on as the
 * clip is sent, and so the effect is over it, as it was while it was filmed.
 */
export async function effectRender(
  clip: Pick<CapturedItem, 'uri' | 'durationMs' | 'width' | 'height'>,
  take: NonNullable<CapturedItem['effect']>,
  { fromMs = 0, silent = false, wear }: { fromMs?: number; silent?: boolean; wear?: Wear } = {},
): Promise<StoryRender> {
  const [line, parts] = await effectSheets(take);
  const { durationMs: left, ...effect } = effectFrom(planEffect(take.rows.length), fromMs);
  const frame = { width: WIDTH, height: HEIGHT };
  const shape = clip.width && clip.height ? { width: clip.width, height: clip.height } : frame;
  return {
    ...frame,
    duration_ms: Math.max(1000, Math.round(Math.min(clip.durationMs ?? left, left))),
    color: EffectColors.shade,
    audio: silent ? undefined : 0,
    items: [
      { cx: WIDTH / 2, cy: HEIGHT / 2, w: WIDTH, h: HEIGHT, rotation: 0, radius: 0, crop: cellCrop(shape, { w: WIDTH, h: HEIGHT }) },
    ],
    effect,
    sources: [
      { uri: clip.uri, kind: 'video', durationMs: clip.durationMs, wear },
      { uri: line, kind: 'sheet' },
      { uri: parts, kind: 'sheet' },
    ],
  };
}
