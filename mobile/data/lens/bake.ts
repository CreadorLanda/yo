import { askEngine } from '@/data/lens/engine';
import { isBare, placed, type Wear } from '@/data/lens/look';
import { painted } from '@/data/lens/painter';
import { tryOn } from '@/data/lens/trying';
import { CannotWear, nameOf, ready, type Made } from '@/data/lens/wardrobe';
import { asJpeg, needsJpeg, type PhotoFile } from '@/data/photo-file';
import { t } from '@/i18n';
import type { Dress, Filmed } from '@/modules/zwo-lens';

/**
 * Writes a filter into a file, once, on the way out. Until then the photo and the
 * video are as they were, and whatever was chosen can still be changed.
 *
 * It throws when it cannot: what was seen is what is sent, or nothing is. What it
 * throws is for the person: whoever sends shows it beside what did not go.
 */

export const dressOf = (made: Made, wear: Wear): Dress => ({ program: made.text, pictures: [...made.files], controls: placed(made.controls, wear.controls), seed: wear.seed });

const worn = (wear: Wear): Promise<Made> =>
  ready(wear.id).catch((e: unknown) => {
    throw new Error(e instanceof CannotWear && e.why === 'closed' ? t('lens.closed_app') : t('lens.gone'));
  });

/** One of somebody else is written down for as long as it takes: a card that a filter brings down takes the app with it. */
async function trying<T>({ look }: Made, work: () => Promise<T>): Promise<T> {
  const trial = look.by ? tryOn(nameOf(look)) : null;
  try {
    return await work();
  } finally {
    trial?.over();
  }
}

/** The photo with its filter, or null when there is none to put on. */
export async function bakeWear(uri: string, wear: Wear | undefined, mimeType?: string): Promise<PhotoFile | null> {
  if (!wear || isBare(wear)) return null;
  const made = await worn(wear);
  // What only Apple opens is opened by the system first.
  const from = needsJpeg(uri, mimeType) ? (await asJpeg(uri)).uri : uri;
  const engine = await askEngine();
  if (engine) {
    try {
      return await trying(made, () => engine.bakePhoto(from, dressOf(made, wear), 92));
    } catch (e) {
      // It has another way, slower and just as good.
      console.warn('[lens] a photo was written by JavaScript:', e);
    }
  }
  return painted(from, made, wear);
}

type Cut = { startMs: number; endMs: number };

/** The video with its filter, cut and made smaller in the same go. */
export async function exportWear(uri: string, wear: Wear, { cut, bitRate, progress }: { cut?: Cut; bitRate: number; progress?: (at: number) => void }): Promise<Filmed> {
  const [made, engine] = await Promise.all([worn(wear), askEngine()]);
  if (!engine) throw new Error(t('lens.no_video'));
  const asked = { uri, dress: dressOf(made, wear), startMs: cut?.startMs ?? 0, endMs: cut?.endMs ?? 0, short: SHORT, bitRate, muted: false };
  return trying(made, () => engine.exportVideo(asked, progress).done);
}

/** Of the shorter side of a video that is sent: a story, a reel and a chat are seen on a phone. */
const SHORT = 720;
